"""
Orquestador completo del pipeline analítico (Fases 1 a 4).
Ejecuta ETL -> NILM & Clustering -> Modelo de Mora -> ICE -> Portafolio & El Niño
y genera el archivo consolidado `outputs/processed/mvp_bundle.json` para el backend y el agente IA.
"""

from __future__ import annotations

import json
import pandas as pd

from src.clustering_nilm import run_phase2
from src.config import OUTPUT_DIR
from src.etl import run_etl
from src.ice_engine import compute_ice
from src.mora_model import run_mora_model
from src.recommender_elnino import run_recommender_and_elnino


def build_mvp_bundle(audit, clustering, mora_rep, ice_rep, elnino_rep) -> dict:
    master = pd.read_csv(OUTPUT_DIR / "households_master.csv")
    hourly = pd.read_csv(OUTPUT_DIR / "hourly_profiles.csv")
    monthly = pd.read_csv(OUTPUT_DIR / "monthly_panel.csv")

    # Curva horaria promedio global (los 22 hogares)
    global_hourly = (
        hourly.groupby("hour")
        .agg(
            cons_mean=("cons_mean", "mean"),
            cons_weekday=("cons_weekday", "mean"),
            cons_weekend=("cons_weekend", "mean"),
            reactive_ex_mean=("reactive_ex_mean", "mean"),
        )
        .reset_index()
        .round(4)
        .to_dict(orient="records")
    )

    households_list = []
    for _, r in master.sort_values("id_service").iterrows():
        hid = r["id_service"]
        rec = r.to_dict()
        # Parsear campos JSON anidados
        for k in ("mora_drivers_json", "portafolio_top3_json", "nuevo_negocio_json", "elnino_acciones_json"):
            new_k = k.replace("_json", "")
            rec[new_k] = json.loads(rec.pop(k)) if isinstance(rec.get(k), str) else []
        # Limpiar NaNs para JSON estricto
        for k, v in list(rec.items()):
            if isinstance(v, float) and pd.isna(v):
                rec[k] = None

        h_prof = (
            hourly[hourly["id_service"] == hid][
                ["hour", "cons_mean", "cons_weekday", "cons_weekend", "injec_mean", "reactive_in_mean", "reactive_ex_mean"]
            ]
            .round(4)
            .to_dict(orient="records")
        )
        m_hist = (
            monthly[monthly["id_service"] == hid][
                ["year_month", "payment_value", "state", "is_mora", "val_reactiva_exceso", "cons_mes_norm_kwh", "pago_digital"]
            ]
            .sort_values("year_month")
            .copy()
        )
        m_hist["cons_mes_norm_kwh"] = m_hist["cons_mes_norm_kwh"].round(1)
        m_hist["payment_value"] = m_hist["payment_value"].round(0)
        m_hist["val_reactiva_exceso"] = m_hist["val_reactiva_exceso"].round(0)
        m_records = json.loads(m_hist.to_json(orient="records"))

        rec["hourly_profile"] = h_prof
        rec["monthly_history"] = m_records
        households_list.append(rec)

    bundle = {
        "audit": audit,
        "clustering": clustering,
        "mora_model": mora_rep,
        "ice": ice_rep,
        "elnino": elnino_rep,
        "global_hourly_profile": global_hourly,
        "households": households_list,
    }
    (OUTPUT_DIR / "mvp_bundle.json").write_text(
        json.dumps(bundle, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return bundle


def main():
    print("[1/5] Ejecutando ETL y auditoría de datos...")
    audit = run_etl()
    print("[2/5] Ejecutando NILM y Clustering no supervisado...")
    clustering = run_phase2()
    print("[3/5] Entrenando y validando modelo supervisado de mora...")
    mora_rep = run_mora_model()
    print("[4/5] Calculando Índice de Comportamiento Energético (ICE)...")
    ice_rep = compute_ice()
    print("[5/5] Generando Portafolio sugerido y Estrategia El Niño...")
    elnino_rep = run_recommender_and_elnino()

    bundle = build_mvp_bundle(audit, clustering, mora_rep, ice_rep, elnino_rep)
    print(f"Pipeline completado. Hogares procesados: {len(bundle['households'])}")
    print("ICE resumen:", json.dumps(ice_rep["resumen_global"], ensure_ascii=False))
    print("Sensibilidad ICE:", json.dumps(ice_rep["sensibilidad_ranking"], ensure_ascii=False))
    print("El Niño (22 hogares):", json.dumps(elnino_rep["muestra_22_hogares"], ensure_ascii=False))


if __name__ == "__main__":
    main()
