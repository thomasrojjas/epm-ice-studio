"""
Fase 4B: Motor de Recomendación de Portafolio EPM + Estrategia ante El Niño.
- Recomienda hasta 3 productos priorizados del portafolio oficial (portafolio.csv) por hogar,
  justificados con señales exactas de consumo, NILM, calidad eléctrica y salud de pago.
- Propone 2 nuevos productos EPM respaldados por los datos (estratos 1-3 + reactiva + pico).
- Calcula el plan cuantitativo ante El Niño por hogar, agregado (22 hogares) y escalable EPM.
"""

from __future__ import annotations

import json
from typing import Any

import numpy as np
import pandas as pd

from src.config import (
    CO2_KG_PER_KWH_EL_NINO,
    DATA_DIR,
    EPM_RESIDENTIAL_SCALE_CLIENTS,
    OUTPUT_DIR,
    WATER_M3_PER_KWH,
)


def _score_official_portfolio(row: pd.Series, catalog: dict[str, dict]) -> list[dict[str, Any]]:
    cons_m = float(row["cons_mensual_norm_kwh"])
    base_sh = float(row["base_load_share"])
    peak_sh = float(row["peak_share"])
    react_r = float(row["react_ex_ratio"])
    react_cop = float(row["reactiva_cobro_prom_cop"])
    pf = float(row["pf_mean"])
    prob_mora = float(row["prob_mora"])
    mora_corte = int(row["facturas_mora_corte"])
    pct_dig = float(row["pct_pago_digital"])
    has_solar = bool(row["has_solar"])
    solar_day_sh = float(row["solar_hours_cons_share"])
    tarifa = float(row["tarifa_prom_kwh"]) if pd.notna(row["tarifa_prom_kwh"]) else 850.0
    nilm_base_pct = float(row["nilm_base_pct"])
    nilm_mot_pct = float(row["nilm_motores_pct"])
    nilm_pic_pct = float(row["nilm_picos_pct"])

    scored = []

    # 1. EFICIENCIA (Diagnóstico energético profundo)
    s_efi = 40.0
    signals_efi = []
    if cons_m >= 165:
        s_efi += 28.0
        signals_efi.append(f"consumo mensual alto ({cons_m:.0f} kWh/mes)")
    elif cons_m >= 130:
        s_efi += 14.0
        signals_efi.append(f"consumo sobre línea base ({cons_m:.0f} kWh/mes)")
    if base_sh >= 0.40:
        s_efi += 20.0
        signals_efi.append(f"carga permanente alta ({nilm_base_pct:.0f}% en nevera/standby)")
    if react_r >= 0.14:
        s_efi += 15.0
        signals_efi.append(f"reactiva en exceso elevada ({react_r*100:.1f}% del consumo)")
    if not signals_efi:
        signals_efi.append(f"consumo de {cons_m:.0f} kWh/mes con {nilm_base_pct:.0f}% en carga base")
    ahorro_efi_kwh = round(cons_m * (0.14 if cons_m >= 165 else 0.10), 1)
    scored.append(
        {
            "codigo": "EFICIENCIA",
            "producto": catalog["EFICIENCIA"]["producto"],
            "score": round(min(99.0, s_efi), 1),
            "senales": signals_efi,
            "justificacion": (
                f"Se detecta {', '.join(signals_efi)}. Un diagnóstico energético profundo permite atacar "
                f"pérdidas en carga base y motores, ahorrando ~{ahorro_efi_kwh:.0f} kWh/mes."
            ),
            "ahorro_kwh_mes": ahorro_efi_kwh,
            "ahorro_cop_mes": round(ahorro_efi_kwh * tarifa + react_cop * 0.6, 0),
        }
    )

    # 2. EPM_A_TU_PUERTA (Servicios técnicos hogar: electrodomésticos, redes internas)
    s_pue = 30.0
    signals_pue = []
    if react_r >= 0.15 or pf < 0.88:
        s_pue += 35.0
        signals_pue.append(f"factor de potencia bajo ({pf:.2f}) y {react_r*100:.1f}% de reactiva en exceso")
    if react_cop >= 2500:
        s_pue += 15.0
        signals_pue.append(f"sobrecosto mensual por reactiva (~${react_cop:,.0f} COP/mes)")
    if nilm_mot_pct >= 18:
        s_pue += 15.0
        signals_pue.append(f"fuerte huella de motores/electrodomésticos ({nilm_mot_pct:.0f}% NILM)")
    if has_solar and react_r > 0.40:
        s_pue += 20.0
        signals_pue.append("posible desajuste técnico en inversor solar/red interna")
    if not signals_pue:
        signals_pue.append(f"mantenimiento preventivo de electrodomésticos ({nilm_mot_pct:.0f}% motores NILM)")
    ahorro_pue_kwh = round(cons_m * 0.07, 1)
    scored.append(
        {
            "codigo": "EPM_A_TU_PUERTA",
            "producto": catalog["EPM_A_TU_PUERTA"]["producto"],
            "score": round(min(99.0, s_pue), 1),
            "senales": signals_pue,
            "justificacion": (
                f"Los datos muestran {', '.join(signals_pue)}. Revisar redes internas y hacer mantenimiento "
                f"a nevera/lavadora reduce penalizaciones por reactiva y evita fallas."
            ),
            "ahorro_kwh_mes": ahorro_pue_kwh,
            "ahorro_cop_mes": round(ahorro_pue_kwh * tarifa + react_cop * 0.8, 0),
        }
    )

    # 3. PREPAGO (Energía prepago - control del gasto y solución de mora)
    s_pre = 15.0
    signals_pre = []
    if prob_mora >= 0.60 or mora_corte >= 2:
        s_pre += 50.0
        signals_pre.append(f"probabilidad de mora alta ({prob_mora*100:.0f}%) y {mora_corte} factura(s) vencidas")
    elif prob_mora >= 0.45 or mora_corte == 1:
        s_pre += 30.0
        signals_pre.append(f"riesgo moderado de mora ({prob_mora*100:.0f}%)")
    if pct_dig < 0.35:
        s_pre += 18.0
        signals_pre.append(f"baja adopción de pago digital ({pct_dig*100:.0f}% PSE)")
    if not signals_pre:
        signals_pre.append(f"control presupuestal preventivo (riesgo mora {prob_mora*100:.0f}%)")
    ahorro_pre_kwh = round(cons_m * 0.08, 1)
    scored.append(
        {
            "codigo": "PREPAGO",
            "producto": catalog["PREPAGO"]["producto"],
            "score": round(min(99.0, s_pre), 1),
            "senales": signals_pre,
            "justificacion": (
                f"Se observa {', '.join(signals_pre)}. Energía prepago elimina intereses de mora, "
                f"empodera el control diario del gasto y suele inducir ~8% de ahorro conductual."
            ),
            "ahorro_kwh_mes": ahorro_pre_kwh,
            "ahorro_cop_mes": round(ahorro_pre_kwh * tarifa, 0),
        }
    )

    # 4. SOLAR_COMUNITARIA (VPP / Respuesta de la demanda sin inversión en techo)
    s_vpp = 35.0
    signals_vpp = []
    if not has_solar:
        s_vpp += 18.0
        signals_vpp.append("hogar subsidiado (E1-E3) sin inversión inicial en paneles")
    if peak_sh >= 0.21:
        s_vpp += 26.0
        signals_vpp.append(f"alta concentración en hora pico 6–9 p.m. ({peak_sh*100:.1f}%)")
    if cons_m >= 120 and prob_mora < 0.70:
        s_vpp += 12.0
        signals_vpp.append(f"consumo estable ({cons_m:.0f} kWh/mes) apto para planta virtual/respuesta de demanda")
    if not signals_vpp:
        signals_vpp.append(f"participación en respuesta de demanda (pico {peak_sh*100:.1f}%)")
    ahorro_vpp_kwh = round(cons_m * 0.09, 1)
    scored.append(
        {
            "codigo": "SOLAR_COMUNITARIA",
            "producto": catalog["SOLAR_COMUNITARIA"]["producto"],
            "score": round(min(99.0, s_vpp), 1),
            "senales": signals_vpp,
            "justificacion": (
                f"Ideal por {', '.join(signals_vpp)}. Permite beneficiarse de generación solar y programas de "
                f"respuesta de demanda ante El Niño sin costo de instalación en techo."
            ),
            "ahorro_kwh_mes": ahorro_vpp_kwh,
            "ahorro_cop_mes": round(ahorro_vpp_kwh * tarifa, 0),
        }
    )

    # 5. SOLAR (Paneles en techo)
    s_sol = 10.0
    signals_sol = []
    if not has_solar:
        if cons_m >= 185:
            s_sol += 45.0
            signals_sol.append(f"consumo mensual alto ({cons_m:.0f} kWh/mes)")
        elif cons_m >= 150:
            s_sol += 25.0
            signals_sol.append(f"consumo medio-alto ({cons_m:.0f} kWh/mes)")
        if solar_day_sh >= 0.30:
            s_sol += 18.0
            signals_sol.append(f"{solar_day_sh*100:.0f}% del consumo ocurre en horas solares (9 a.m.–3 p.m.)")
        if prob_mora < 0.45 and mora_corte == 0:
            s_sol += 15.0
            signals_sol.append("buen historial financiero para financiación")
    else:
        s_sol = 5.0
        signals_sol.append("ya cuenta con paneles solares instalados")
    ahorro_sol_kwh = round(cons_m * 0.45, 1) if not has_solar else 0.0
    scored.append(
        {
            "codigo": "SOLAR",
            "producto": catalog["SOLAR"]["producto"],
            "score": round(min(99.0, s_sol), 1),
            "senales": signals_sol,
            "justificacion": (
                f"Candidato por {', '.join(signals_sol)}. Autogenerar en horas solares cubre hasta ~45% "
                f"de la demanda diurna y protege al hogar frente a alzas tarifarias."
            ),
            "ahorro_kwh_mes": ahorro_sol_kwh,
            "ahorro_cop_mes": round(ahorro_sol_kwh * tarifa, 0),
        }
    )

    # 6. SOLAR_BATERIAS (Paneles + almacenamiento)
    s_bat = 8.0
    signals_bat = []
    if has_solar:
        s_bat += 55.0
        signals_bat.append(f"ya inyecta {float(row['nilm_solar_injec_kwh_mes']):.0f} kWh/mes pero consume {peak_sh*100:.0f}% en pico nocturno")
    elif cons_m >= 190 and peak_sh >= 0.21 and prob_mora < 0.45:
        s_bat += 45.0
        signals_bat.append(f"alto consumo ({cons_m:.0f} kWh/mes) con pico nocturno ({peak_sh*100:.1f}%) y bajo riesgo de mora")
    if int(row["zero_voltage_hours"]) >= 3:
        s_bat += 15.0
        signals_bat.append(f"{int(row['zero_voltage_hours'])} horas con caída de tensión a 0V (respaldo)")
    if not signals_bat:
        signals_bat.append("almacenamiento para arbitraje solar hacia hora pico")
    ahorro_bat_kwh = round(cons_m * (0.35 if has_solar else 0.50), 1)
    scored.append(
        {
            "codigo": "SOLAR_BATERIAS",
            "producto": catalog["SOLAR_BATERIAS"]["producto"],
            "score": round(min(99.0, s_bat), 1),
            "senales": signals_bat,
            "justificacion": (
                f"Justificado por {', '.join(signals_bat)}. Almacenar energía solar para descargarla entre "
                f"6 p.m. y 9 p.m. maximiza el autoconsumo y alivia el pico del sistema."
            ),
            "ahorro_kwh_mes": ahorro_bat_kwh,
            "ahorro_cop_mes": round(ahorro_bat_kwh * tarifa, 0),
        }
    )

    scored.sort(key=lambda x: -x["score"])
    top3 = scored[:3]
    for rank, item in enumerate(top3, start=1):
        item["prioridad"] = rank
    return top3


def _propose_new_product(row: pd.Series) -> dict[str, Any]:
    """Propuesta de nuevo negocio EPM respaldada por los datos reales."""
    react_r = float(row["react_ex_ratio"])
    base_sh = float(row["base_load_share"])
    peak_sh = float(row["peak_share"])
    cons_m = float(row["cons_mensual_norm_kwh"])

    if react_r >= 0.13 or base_sh >= 0.42:
        return {
            "codigo": "RENUEVA_EPM",
            "producto": "Renueva EPM (Recambio de Nevera/Motores financiado en factura)",
            "motivo": (
                f"Hogar subsidiado (E1-E3) con {base_sh*100:.0f}% de carga base y {react_r*100:.1f}% de reactiva en exceso. "
                f"Financiar recambio de nevera eficiente en la factura se paga parcialmente con el ahorro mensual."
            ),
            "ahorro_potencial_kwh_mes": round(cons_m * 0.16, 1),
        }
    return {
        "codigo": "RETO_PICO_AMI",
        "producto": "Reto Ahorra en Pico (Incentivo AMI 6 p.m.–9 p.m.)",
        "motivo": (
            f"Concentra {peak_sh*100:.1f}% de su consumo en hora pico nocturna. Con medidor AMI ya instalado, "
            f"EPM puede bonificar en factura cada kWh desplazado fuera de 6–9 p.m. durante El Niño."
        ),
        "ahorro_potencial_kwh_mes": round(cons_m * peak_sh * 0.25, 1),
    }


def _compute_elnino_plan(row: pd.Series) -> dict[str, Any]:
    cons_m = float(row["cons_mensual_norm_kwh"])
    base_kwh = float(row["nilm_base_kwh_mes"])
    mot_kwh = float(row["nilm_motores_kwh_mes"])
    pic_kwh = float(row["nilm_picos_kwh_mes"])
    noche_kwh = float(row["nilm_noche_kwh_mes"])
    peak_sh = float(row["peak_share"])
    react_cop = float(row["reactiva_cobro_prom_cop"])
    tarifa = float(row["tarifa_prom_kwh"]) if pd.notna(row["tarifa_prom_kwh"]) else 850.0

    # Palanca 1: Eficiencia en carga base (nevera/standby) -> 12% a 20% según peso de carga base
    pct_base = 0.18 if float(row["base_load_share"]) >= 0.40 else 0.12
    sav_base = base_kwh * pct_base

    # Palanca 2: Recorte/gestión de picos y uso nocturno (6-9 p.m.) -> 15% a 22%
    pct_peak = 0.22 if peak_sh >= 0.22 else 0.15
    sav_peak = (pic_kwh + noche_kwh * 0.5) * pct_peak

    # Palanca 3: Optimización de motores / lavadora / reactiva -> 12% a 18%
    pct_mot = 0.18 if float(row["react_ex_ratio"]) >= 0.15 else 0.10
    sav_mot = mot_kwh * pct_mot

    total_sav_kwh_mes = round(sav_base + sav_peak + sav_mot, 2)
    # Tope realista máximo 25% de ahorro total sin afectar bienestar básico
    total_sav_kwh_mes = min(total_sav_kwh_mes, round(cons_m * 0.25, 2))
    sav_pct = round((total_sav_kwh_mes / max(cons_m, 1.0)) * 100, 1)

    # Ahorro económico: kWh ahorrados * tarifa + 70% de cobro evitado de reactiva
    sav_cop_mes = round(total_sav_kwh_mes * tarifa + react_cop * 0.70, 0)
    sav_kwh_anual = round(total_sav_kwh_mes * 12.0, 1)
    sav_cop_anual = round(sav_cop_mes * 12.0, 0)
    water_m3_anual = round(sav_kwh_anual * WATER_M3_PER_KWH, 1)
    co2_kg_anual = round(sav_kwh_anual * CO2_KG_PER_KWH_EL_NINO, 1)

    acciones = [
        f"Reducir carga base/standby (revisión sello nevera y regletas): -{sav_base:.1f} kWh/mes.",
        f"Desplazar/acortar picos en franja 6–9 p.m. (ducha/lavado fuera de pico): -{sav_peak:.1f} kWh/mes.",
        f"Mantenimiento de motores y control de energía reactiva: -{sav_mot:.1f} kWh/mes y ~${react_cop*0.7:,.0f} COP/mes menos en penalización.",
    ]

    return {
        "ahorro_kwh_mes": total_sav_kwh_mes,
        "ahorro_pct": sav_pct,
        "ahorro_cop_mes": sav_cop_mes,
        "ahorro_kwh_anual": sav_kwh_anual,
        "ahorro_cop_anual": sav_cop_anual,
        "reduccion_pico_kwh_mes": round(sav_peak, 2),
        "agua_preservada_m3_anual": water_m3_anual,
        "co2_evitado_kg_anual": co2_kg_anual,
        "acciones": acciones,
    }


def run_recommender_and_elnino() -> dict[str, Any]:
    df = pd.read_csv(OUTPUT_DIR / "households_ice.csv")
    port_df = pd.read_csv(DATA_DIR / "portafolio.csv")
    catalog = port_df.set_index("codigo").to_dict(orient="index")

    rec_rows = []
    elnino_rows = []
    portfolio_counts: dict[str, int] = {}

    for _, row in df.iterrows():
        hid = row["id_service"]
        top3 = _score_official_portfolio(row, catalog)
        new_prod = _propose_new_product(row)
        plan = _compute_elnino_plan(row)

        for item in top3:
            portfolio_counts[item["codigo"]] = portfolio_counts.get(item["codigo"], 0) + 1

        rec_rows.append(
            {
                "id_service": hid,
                "rec_1_codigo": top3[0]["codigo"],
                "rec_2_codigo": top3[1]["codigo"],
                "rec_3_codigo": top3[2]["codigo"],
                "portafolio_top3_json": json.dumps(top3, ensure_ascii=False),
                "nuevo_negocio_json": json.dumps(new_prod, ensure_ascii=False),
            }
        )
        elnino_rows.append(
            {
                "id_service": hid,
                "elnino_ahorro_kwh_mes": plan["ahorro_kwh_mes"],
                "elnino_ahorro_pct": plan["ahorro_pct"],
                "elnino_ahorro_cop_mes": plan["ahorro_cop_mes"],
                "elnino_ahorro_kwh_anual": plan["ahorro_kwh_anual"],
                "elnino_ahorro_cop_anual": plan["ahorro_cop_anual"],
                "elnino_reduccion_pico_kwh_mes": plan["reduccion_pico_kwh_mes"],
                "elnino_agua_m3_anual": plan["agua_preservada_m3_anual"],
                "elnino_co2_kg_anual": plan["co2_evitado_kg_anual"],
                "elnino_acciones_json": json.dumps(plan["acciones"], ensure_ascii=False),
            }
        )

    rec_df = pd.DataFrame(rec_rows)
    elnino_df = pd.DataFrame(elnino_rows)
    master = df.merge(rec_df, on="id_service", how="left").merge(elnino_df, on="id_service", how="left")
    master.to_csv(OUTPUT_DIR / "households_master.csv", index=False)

    # Agregado 22 hogares y proyección escalable EPM
    total_cons_mes = float(master["cons_mensual_norm_kwh"].sum())
    total_sav_mes = float(master["elnino_ahorro_kwh_mes"].sum())
    total_sav_anual = float(master["elnino_ahorro_kwh_anual"].sum())
    total_cop_anual = float(master["elnino_ahorro_cop_anual"].sum())
    total_water_anual = float(master["elnino_agua_m3_anual"].sum())
    total_co2_anual = float(master["elnino_co2_kg_anual"].sum())
    avg_sav_per_home_anual = total_sav_anual / len(master)
    avg_cop_per_home_anual = total_cop_anual / len(master)

    scenarios = []
    for adoption in (0.10, 0.25, 0.50):
        n_homes = int(EPM_RESIDENTIAL_SCALE_CLIENTS * adoption)
        gwh_anual = (n_homes * avg_sav_per_home_anual) / 1e6
        agua_mm3 = (n_homes * avg_sav_per_home_anual * WATER_M3_PER_KWH) / 1e6
        cop_mm = (n_homes * avg_cop_per_home_anual) / 1e9
        scenarios.append(
            {
                "adopcion_pct": int(adoption * 100),
                "hogares_epm": n_homes,
                "ahorro_gwh_anual": round(gwh_anual, 2),
                "agua_preservada_millones_m3_anual": round(agua_mm3, 2),
                "ahorro_clientes_miles_millones_cop_anual": round(cop_mm, 1),
            }
        )

    summary = {
        "muestra_22_hogares": {
            "consumo_mensual_total_kwh": round(total_cons_mes, 1),
            "ahorro_mensual_total_kwh": round(total_sav_mes, 1),
            "ahorro_porcentual_promedio": round((total_sav_mes / max(total_cons_mes, 1.0)) * 100, 1),
            "ahorro_anual_total_kwh": round(total_sav_anual, 1),
            "ahorro_anual_clientes_cop": round(total_cop_anual, 0),
            "agua_preservada_m3_anual": round(total_water_anual, 1),
            "co2_evitado_kg_anual": round(total_co2_anual, 1),
        },
        "frecuencia_recomendaciones_portafolio": portfolio_counts,
        "proyeccion_escalable_epm": {
            "base_residencial_referencia": EPM_RESIDENTIAL_SCALE_CLIENTS,
            "factor_hidrico_m3_por_kwh": WATER_M3_PER_KWH,
            "escenarios": scenarios,
        },
    }
    (OUTPUT_DIR / "elnino_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return summary


if __name__ == "__main__":
    print(json.dumps(run_recommender_and_elnino(), indent=2, ensure_ascii=False))
