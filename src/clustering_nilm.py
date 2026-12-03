"""
Fase 2: Desagregación No Intrusiva de Cargas (NILM) y Clustering No Supervisado.
- Estima las huellas de consumo coherentes (la suma de los 5 usos = 100% del consumo activo).
- Compara algoritmos no supervisados (K-Means, Jerárquico, GMM) y genera arquetipos + PCA 2D.
"""

from __future__ import annotations

import json
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import calinski_harabasz_score, davies_bouldin_score, silhouette_score
from sklearn.mixture import GaussianMixture
from sklearn.preprocessing import StandardScaler

from src.config import DATA_DIR, NIGHT_BASE_HOURS, OUTPUT_DIR


def compute_nilm(consumos: pd.DataFrame) -> pd.DataFrame:
    """
    Desagregación NILM coherente por hogar a partir de lecturas horarias AMI.
    Para cada hora se asigna el consumo activo `cons` en componentes mutuamente excluyentes:
      1. base_nevera_standby: carga permanente (percentil 10 nocturno 1-5 a.m.).
      2. picos_ducha_potentes: saltos cortos de alta potencia sobre la carga base.
      3. motores_lavadora_reactiva: porción variable en horas de alta reactiva inductiva.
      4. iluminacion_tv_noche: consumo variable en horario 18:00-22:59 restante.
      5. otros_diurnos_cocina: remanente variable del resto del día.
    Garantiza: suma(5 categorías) == 100% del consumo activo medido.
    """
    df = consumos.copy()
    df["date"] = pd.to_datetime(df["date"])
    df["hour"] = df["date"].dt.hour

    rows = []
    for hid, g in df.groupby("id_service"):
        g = g.sort_values("date").copy()
        cons = g["cons"].to_numpy(dtype=float)
        react_in = g["reactive_in"].to_numpy(dtype=float)
        react_ex = g["reactive_ex"].to_numpy(dtype=float)
        hours = g["hour"].to_numpy(dtype=int)

        total_kwh = float(cons.sum())
        n_hours = len(cons)
        scale_month = 720.0 / max(n_hours, 1)

        # 1. Carga base (nevera y standby)
        night_vals = cons[np.isin(hours, NIGHT_BASE_HOURS)]
        base_kw = float(np.quantile(night_vals, 0.10)) if len(night_vals) else float(np.quantile(cons, 0.05))
        base_kw = min(base_kw, float(cons.mean()))
        c_base = np.minimum(cons, base_kw)
        rem = np.maximum(0.0, cons - c_base)

        # 2. Ducha eléctrica y aparatos potentes (picos cortos altos)
        std_c = float(np.std(cons))
        prev_c = np.roll(cons, 1)
        prev_c[0] = cons[0]
        jump = cons - prev_c
        spike_thr = max(0.55, base_kw + 2.2 * std_c)
        is_spike = (cons >= spike_thr) & (jump > 0.15)
        # Del remanente en horas de pico, atribuimos el exceso sobre la mediana diurna
        med_rem = float(np.median(rem))
        c_peaks = np.where(is_spike, np.maximum(0.0, rem - med_rem), 0.0)
        rem = np.maximum(0.0, rem - c_peaks)

        # 3. Lavadora y otros motores (energía reactiva inductiva alta / exceso reactivo)
        r_thr = float(np.quantile(react_in, 0.70)) if len(react_in) else 0.05
        is_motor = (react_in > max(r_thr, 0.04)) | (react_ex > 0.02)
        # Ponderar la atribución a motores según intensidad reactiva relativa
        r_weight = np.clip(react_in / (cons + 1e-6), 0.15, 0.75)
        c_motors = np.where(is_motor, rem * r_weight, 0.0)
        rem = np.maximum(0.0, rem - c_motors)

        # 4. Iluminación y TV (aumento moderado en horario nocturno 18:00-22:59)
        is_evening = (hours >= 18) & (hours <= 22)
        c_evening = np.where(is_evening, rem, 0.0)
        rem = np.maximum(0.0, rem - c_evening)

        # 5. Otros usos diurnos / cocina / electrodomésticos menores
        c_other = rem

        # Totales y porcentajes
        s_base = float(c_base.sum())
        s_peaks = float(c_peaks.sum())
        s_motors = float(c_motors.sum())
        s_evening = float(c_evening.sum())
        s_other = float(c_other.sum())
        denom = max(total_kwh, 1e-9)

        rows.append(
            {
                "id_service": hid,
                "nilm_base_pct": round(s_base / denom * 100, 2),
                "nilm_picos_pct": round(s_peaks / denom * 100, 2),
                "nilm_motores_pct": round(s_motors / denom * 100, 2),
                "nilm_noche_pct": round(s_evening / denom * 100, 2),
                "nilm_otros_pct": round(s_other / denom * 100, 2),
                "nilm_base_kwh_mes": round(s_base * scale_month, 2),
                "nilm_picos_kwh_mes": round(s_peaks * scale_month, 2),
                "nilm_motores_kwh_mes": round(s_motors * scale_month, 2),
                "nilm_noche_kwh_mes": round(s_evening * scale_month, 2),
                "nilm_otros_kwh_mes": round(s_other * scale_month, 2),
                "nilm_solar_injec_kwh_mes": round(float(g["injec"].sum()) * scale_month, 2),
                "nilm_coherence_check_pct": round((s_base + s_peaks + s_motors + s_evening + s_other) / denom * 100, 2),
            }
        )

    return pd.DataFrame(rows).sort_values("id_service").reset_index(drop=True)


def run_clustering(hh: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    features = [
        "cons_mensual_norm_kwh",
        "base_load_share",
        "peak_share",
        "peak_to_valley",
        "weekend_ratio",
        "spike_hours_pct",
        "react_ex_ratio",
        "pf_mean",
    ]
    X = hh[features].fillna(0.0).to_numpy(dtype=float)
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # Evaluar modelos candidatos
    evals = []
    for k in (3, 4, 5):
        km = KMeans(n_clusters=k, n_init=30, random_state=42)
        labels_km = km.fit_predict(X_scaled)
        evals.append(
            {
                "modelo": f"KMeans (k={k})",
                "k": k,
                "silhouette": round(float(silhouette_score(X_scaled, labels_km)), 4),
                "calinski_harabasz": round(float(calinski_harabasz_score(X_scaled, labels_km)), 2),
                "davies_bouldin": round(float(davies_bouldin_score(X_scaled, labels_km)), 4),
            }
        )
        agg = AgglomerativeClustering(n_clusters=k, linkage="ward")
        labels_agg = agg.fit_predict(X_scaled)
        evals.append(
            {
                "modelo": f"Jerárquico Ward (k={k})",
                "k": k,
                "silhouette": round(float(silhouette_score(X_scaled, labels_agg)), 4),
                "calinski_harabasz": round(float(calinski_harabasz_score(X_scaled, labels_agg)), 2),
                "davies_bouldin": round(float(davies_bouldin_score(X_scaled, labels_agg)), 4),
            }
        )
        gmm = GaussianMixture(n_components=k, n_init=10, random_state=42)
        labels_gmm = gmm.fit_predict(X_scaled)
        if len(set(labels_gmm)) > 1:
            evals.append(
                {
                    "modelo": f"GMM (k={k})",
                    "k": k,
                    "silhouette": round(float(silhouette_score(X_scaled, labels_gmm)), 4),
                    "calinski_harabasz": round(float(calinski_harabasz_score(X_scaled, labels_gmm)), 2),
                    "davies_bouldin": round(float(davies_bouldin_score(X_scaled, labels_gmm)), 4),
                }
            )

    # Seleccionar KMeans k=4 para una segmentación accionable de 22 hogares (y reportar la comparativa)
    best_k = 4
    km_final = KMeans(n_clusters=best_k, n_init=50, random_state=42)
    labels = km_final.fit_predict(X_scaled)

    # PCA 2D para visualización en el MVP
    pca = PCA(n_components=2, random_state=42)
    coords = pca.fit_transform(X_scaled)

    res = hh[["id_service"]].copy()
    res["cluster_id"] = labels
    res["pca_x"] = np.round(coords[:, 0], 4)
    res["pca_y"] = np.round(coords[:, 1], 4)

    # Etiquetado semántico automático de cada cluster según sus centroides reales
    tmp = hh.copy()
    tmp["cluster_id"] = labels
    cluster_summary = []
    label_map = {}

    for cid, g in tmp.groupby("cluster_id"):
        mean_cons = float(g["cons_mensual_norm_kwh"].mean())
        mean_react = float(g["react_ex_ratio"].mean())
        mean_peak = float(g["peak_share"].mean())
        mean_base = float(g["base_load_share"].mean())
        has_sol = bool(g["has_solar"].any())

        if has_sol and len(g) <= 2:
            name = "Prosumidor con Desbalance Reactivo"
            desc = "Hogar con autogeneración solar pero con alta energía reactiva en exceso y bajo factor de potencia."
        elif mean_cons >= tmp["cons_mensual_norm_kwh"].quantile(0.65) and mean_base >= tmp["base_load_share"].median():
            name = "Alto Consumo y Carga Permanente"
            desc = "Consumo mensual elevado con alta carga base (neveras/equipos 24/7) y fuerte potencial de ahorro."
        elif mean_react >= tmp["react_ex_ratio"].quantile(0.65):
            name = "Intensivo en Motores y Reactiva"
            desc = "Fuerte señal inductiva/reactiva en exceso que genera cobros adicionales y delata motores ineficientes."
        elif mean_peak >= tmp["peak_share"].median():
            name = "Pico Nocturno Concentrado"
            desc = "Consumo moderado a alto concentrado en la franja crítica 6 p.m.–9 p.m., ideal para desplazamiento de carga."
        else:
            name = "Eficiente y Moderado"
            desc = "Perfil balanceado con menor consumo base y baja penalización reactiva."

        # Evitar nombres duplicados si dos clusters caen en la misma rama
        if name in label_map.values():
            name = f"{name} (Perfil {cid + 1})"

        label_map[cid] = name
        cluster_summary.append(
            {
                "cluster_id": int(cid),
                "nombre": name,
                "descripcion": desc,
                "n_hogares": int(len(g)),
                "hogares": sorted(g["id_service"].tolist()),
                "cons_mensual_prom_kwh": round(mean_cons, 1),
                "base_load_share_prom": round(mean_base * 100, 1),
                "peak_share_prom": round(mean_peak * 100, 1),
                "react_ex_ratio_prom": round(mean_react * 100, 1),
                "pf_prom": round(float(g["pf_mean"].mean()), 3),
            }
        )

    res["cluster_name"] = res["cluster_id"].map(label_map)

    meta = {
        "algoritmo_seleccionado": f"KMeans (k={best_k})",
        "features": features,
        "pca_explained_variance": [round(float(v), 4) for v in pca.explained_variance_ratio_],
        "evaluacion_modelos": evals,
        "clusters": cluster_summary,
    }
    return res, meta


def run_phase2() -> dict[str, Any]:
    consumos = pd.read_csv(DATA_DIR / "consumos.csv")
    hh = pd.read_csv(OUTPUT_DIR / "households_etl.csv")

    nilm_df = compute_nilm(consumos)
    clust_df, meta = run_clustering(hh)

    merged = nilm_df.merge(clust_df, on="id_service", how="left")
    merged.to_csv(OUTPUT_DIR / "households_nilm_clusters.csv", index=False)
    (OUTPUT_DIR / "clustering_report.json").write_text(
        json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return meta


if __name__ == "__main__":
    report = run_phase2()
    print(json.dumps(report, indent=2, ensure_ascii=False))
