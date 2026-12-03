"""
Fase 4A: Motor del Índice de Comportamiento Energético (ICE 0 - 100).
- Construye 4 subíndices interpretables (0-100) con pesos justificados.
- Incluye análisis de robustez/sensibilidad del ranking (Spearman vs pesos iguales y entropía).
"""

from __future__ import annotations

import json
from typing import Any

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

from src.config import OUTPUT_DIR

ICE_WEIGHTS = {
    "sub_eficiencia": 0.30,
    "sub_pico": 0.25,
    "sub_calidad": 0.20,
    "sub_pago": 0.25,
}


def _minmax_score(series: pd.Series, higher_is_better: bool = True, floor: float = 10.0, ceil: float = 98.0) -> pd.Series:
    s = series.astype(float)
    lo, hi = float(s.min()), float(s.max())
    if hi - lo < 1e-9:
        return pd.Series(np.full(len(s), 75.0), index=s.index)
    norm = (s - lo) / (hi - lo)
    if not higher_is_better:
        norm = 1.0 - norm
    return floor + norm * (ceil - floor)


def compute_ice() -> dict[str, Any]:
    hh = pd.read_csv(OUTPUT_DIR / "households_etl.csv")
    nilm = pd.read_csv(OUTPUT_DIR / "households_nilm_clusters.csv")
    mora = pd.read_csv(OUTPUT_DIR / "households_mora_pred.csv")

    df = hh.merge(nilm, on="id_service", how="left").merge(mora, on="id_service", how="left")

    # 1. Subíndice Eficiencia y Carga Base (30%)
    s_cons = _minmax_score(df["cons_mensual_norm_kwh"], higher_is_better=False)
    s_base = _minmax_score(df["base_load_share"], higher_is_better=False)
    s_trend = _minmax_score(df["cons_trend_pct"].clip(-0.4, 0.6), higher_is_better=False)
    # Bonus moderado si tiene autogeneración solar neta
    solar_bonus = np.where(df["has_solar"], 8.0, 0.0)
    df["sub_eficiencia"] = np.clip(0.50 * s_cons + 0.35 * s_base + 0.15 * s_trend + solar_bonus, 0, 100).round(1)

    # 2. Subíndice Gestión de Horas Pico (25%)
    s_peak_share = _minmax_score(df["peak_share"], higher_is_better=False)
    s_p2v = _minmax_score(df["peak_to_valley"], higher_is_better=False)
    s_spikes = _minmax_score(df["spike_hours_pct"], higher_is_better=False)
    df["sub_pico"] = np.clip(0.50 * s_peak_share + 0.25 * s_p2v + 0.25 * s_spikes, 0, 100).round(1)

    # 3. Subíndice Calidad Eléctrica y Reactiva (20%)
    # Usamos log1p en react_ex_ratio para que el extremo de H15 no comprima a todos los demás
    s_react = _minmax_score(np.log1p(df["react_ex_ratio"] * 10.0), higher_is_better=False)
    s_pf = _minmax_score(df["pf_mean"], higher_is_better=True)
    df["sub_calidad"] = np.clip(0.60 * s_react + 0.40 * s_pf, 0, 100).round(1)

    # 4. Subíndice Salud Financiera y Pago (25%)
    s_prob = (1.0 - df["prob_mora"].clip(0.0, 1.0)) * 100.0
    s_mora_corte = np.clip(100.0 - df["facturas_mora_corte"] * 12.0, 5.0, 100.0)
    s_digital = df["pct_pago_digital"].clip(0.0, 1.0) * 100.0
    df["sub_pago"] = np.clip(0.55 * s_prob + 0.30 * s_mora_corte + 0.15 * s_digital, 0, 100).round(1)

    # Puntaje compuesto ICE (0-100)
    df["ice_score"] = (
        ICE_WEIGHTS["sub_eficiencia"] * df["sub_eficiencia"]
        + ICE_WEIGHTS["sub_pico"] * df["sub_pico"]
        + ICE_WEIGHTS["sub_calidad"] * df["sub_calidad"]
        + ICE_WEIGHTS["sub_pago"] * df["sub_pago"]
    ).round(1)

    def _band(score: float) -> str:
        if score >= 75:
            return "Excelente"
        if score >= 62:
            return "Bueno"
        if score >= 48:
            return "En observación"
        return "Crítico"

    df["ice_band"] = df["ice_score"].apply(_band)
    df["ice_rank"] = df["ice_score"].rank(ascending=False, method="min").astype(int)

    # Análisis de sensibilidad de pesos (robustez metodológica)
    sub_cols = ["sub_eficiencia", "sub_pico", "sub_calidad", "sub_pago"]
    ice_equal = df[sub_cols].mean(axis=1)

    # Pesos por método de entropía de Shannon sobre los subíndices normalizados
    P = df[sub_cols].div(df[sub_cols].sum(axis=0), axis=1).clip(lower=1e-12)
    k_ent = 1.0 / np.log(len(df))
    E = -k_ent * (P * np.log(P)).sum(axis=0)
    d_ent = 1.0 - E
    w_ent = (d_ent / d_ent.sum()).to_dict()
    ice_entropy = sum(w_ent[c] * df[c] for c in sub_cols)

    rho_eq = float(spearmanr(df["ice_score"], ice_equal).statistic)
    rho_ent = float(spearmanr(df["ice_score"], ice_entropy).statistic)

    df.to_csv(OUTPUT_DIR / "households_ice.csv", index=False)

    meta = {
        "weights": ICE_WEIGHTS,
        "justificacion_pesos": {
            "sub_eficiencia": "30% — Mayor peso por ser la palanca directa de ahorro de kWh y protección hídrica ante El Niño.",
            "sub_pico": "25% — Clave para reducir despacho térmico costoso en la franja crítica 6 p.m.–9 p.m.",
            "sub_calidad": "20% — Penaliza excesos de energía reactiva que generan sobrecostos en factura y estrés en red.",
            "sub_pago": "25% — Integra la probabilidad de mora del modelo supervisado y la sostenibilidad comercial de EPM.",
        },
        "sensibilidad_ranking": {
            "spearman_vs_pesos_iguales": round(rho_eq, 4),
            "spearman_vs_pesos_entropia": round(rho_ent, 4),
            "pesos_entropia_referencia": {k: round(float(v), 4) for k, v in w_ent.items()},
        },
        "resumen_global": {
            "ice_promedio": round(float(df["ice_score"].mean()), 1),
            "ice_mediana": round(float(df["ice_score"].median()), 1),
            "ice_min": round(float(df["ice_score"].min()), 1),
            "ice_max": round(float(df["ice_score"].max()), 1),
            "distribucion_bandas": df["ice_band"].value_counts().to_dict(),
        },
    }
    (OUTPUT_DIR / "ice_report.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    return meta


if __name__ == "__main__":
    print(json.dumps(compute_ice(), indent=2, ensure_ascii=False))
