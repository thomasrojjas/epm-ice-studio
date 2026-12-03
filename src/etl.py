"""
Fase 1: ETL, Auditoría de Calidad de Datos e Ingeniería de Características Base.
Resuelve anomalías clave del dataset real de EPM:
  1. Deduplicación de la lista `concepts` en `facturas.csv` (viene triplicada por factura).
  2. Normalización temporal justa (hogares con 11-12 meses vs 18 meses de historia).
  3. Detección de topología eléctrica (bifásico ~120V vs monofásico ~220V) y cortes de tensión.
  4. Cruce exacto `dias_mora.csv` <-> `fecha_pago.csv` <-> `facturas.csv`.
"""

from __future__ import annotations

import ast
import json
from typing import Any

import numpy as np
import pandas as pd

from src.config import (
    CUTOFF_DATE,
    DATA_DIR,
    DAY_HOURS,
    NIGHT_BASE_HOURS,
    OUTPUT_DIR,
    PEAK_HOURS,
    SOLAR_HOURS,
)


def _deduplicate_concepts(concepts_raw: Any, payment_value: float) -> tuple[list[dict], int]:
    """
    Parsea y deduplica la lista `concepts` de una factura.
    En los datos originales, la secuencia completa de conceptos aparece repetida 3 veces.
    Retorna (lista_deduplicada, factor_repeticion_detectado).
    """
    if pd.isna(concepts_raw) or not str(concepts_raw).strip():
        return [], 1
    try:
        items = ast.literal_eval(str(concepts_raw))
    except Exception:
        return [], 1
    if not isinstance(items, list) or len(items) == 0:
        return [], 1

    # Verificar si la lista es una repetición exacta de un bloque de longitud L
    n = len(items)
    for k in (3, 2, 4):
        if n % k == 0:
            block_len = n // k
            block = items[:block_len]
            if block * k == items:
                block_sum = sum(float(x.get("total", 0.0)) for x in block)
                full_sum = sum(float(x.get("total", 0.0)) for x in items)
                if abs(block_sum - payment_value) < abs(full_sum - payment_value):
                    return block, k

    return items, 1


def _parse_platform_payments(raw: Any) -> dict[str, Any]:
    if pd.isna(raw) or str(raw).strip() in ("", "[]"):
        return {"pago_digital": False, "n_pagos_digitales": 0, "monto_digital": 0.0, "metodo_digital": None}
    try:
        items = ast.literal_eval(str(raw))
    except Exception:
        return {"pago_digital": False, "n_pagos_digitales": 0, "monto_digital": 0.0, "metodo_digital": None}
    if not isinstance(items, list) or len(items) == 0:
        return {"pago_digital": False, "n_pagos_digitales": 0, "monto_digital": 0.0, "metodo_digital": None}
    monto = sum(float(x.get("payment_Value", x.get("payment_value", 0.0)) or 0.0) for x in items)
    metodos = sorted({str(x.get("method", "")).lower() for x in items if x.get("method")})
    return {
        "pago_digital": True,
        "n_pagos_digitales": len(items),
        "monto_digital": round(monto, 2),
        "metodo_digital": ",".join(metodos) if metodos else None,
    }


def process_facturas(facturas: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    cutoff = pd.Timestamp(CUTOFF_DATE)
    df = facturas.copy()
    df["date"] = pd.to_datetime(df["date"])
    df["date_expiration"] = pd.to_datetime(df["date_expiration"])
    df["date_payment"] = pd.to_datetime(df["date_payment"], errors="coerce")
    df["year_month"] = df["date"].dt.to_period("M").astype(str)

    parsed_rows = []
    rep_factors = []
    for _, row in df.iterrows():
        pv = float(row["payment_value"])
        c_list, rep_k = _deduplicate_concepts(row["concepts"], pv)
        rep_factors.append(rep_k)

        kwh_fact = 0.0
        tarifa_kwh = np.nan
        val_activa = 0.0
        val_subsidio = 0.0
        val_contrib = 0.0
        val_reactiva = 0.0
        val_mora = 0.0
        val_excedentes = 0.0
        val_alumbrado = 0.0
        val_ajustes = 0.0

        for item in c_list:
            cname = str(item.get("concept", "")).strip()
            tot = float(item.get("total", 0.0) or 0.0)
            qty = float(item.get("quantity", 0.0) or 0.0)
            uval = float(item.get("unit_value", 0.0) or 0.0)

            if cname == "Energía activa":
                kwh_fact += qty
                val_activa += tot
                if uval > 0:
                    tarifa_kwh = uval
            elif cname == "Subsidios":
                val_subsidio += tot
            elif cname == "Contribución":
                val_contrib += tot
            elif cname == "Energía reactiva en exceso":
                val_reactiva += tot
            elif cname == "Intereses mora":
                val_mora += tot
            elif "Excedentes autogeneración" in cname or "Comercialización excedentes" in cname:
                val_excedentes += tot
            elif cname == "Alumbrado público":
                val_alumbrado += tot
            elif cname.startswith("Ajuste"):
                val_ajustes += tot

        plat = _parse_platform_payments(row["platform_payments"])
        days_late = (
            (row["date_payment"] - row["date_expiration"]).days
            if pd.notna(row["date_payment"])
            else np.nan
        )
        days_overdue_cutoff = (
            max(0, (cutoff - row["date_expiration"]).days)
            if row["state"] == "Pendiente" and row["date_expiration"] < cutoff
            else 0
        )

        # Definición clara de evento de mora por factura (objetivo supervisado)
        # 1 si se pagó después del vencimiento (> 0 días) o está pendiente y vencida al corte
        is_mora = int(
            (pd.notna(days_late) and days_late > 0)
            or (row["state"] == "Pendiente" and row["date_expiration"] < cutoff)
        )
        # Mora severa (> 15 días de atraso o pendiente vencida)
        is_mora_severa = int(
            (pd.notna(days_late) and days_late > 15)
            or (row["state"] == "Pendiente" and days_overdue_cutoff > 15)
        )

        parsed_rows.append(
            {
                "rep_factor_concepts": rep_k,
                "kwh_facturado": round(kwh_fact, 3),
                "tarifa_kwh": round(tarifa_kwh, 2) if pd.notna(tarifa_kwh) else np.nan,
                "val_energia_activa": round(val_activa, 2),
                "val_subsidio": round(val_subsidio, 2),
                "val_contribucion": round(val_contrib, 2),
                "val_reactiva_exceso": round(val_reactiva, 2),
                "val_intereses_mora": round(val_mora, 2),
                "val_excedentes_solar": round(val_excedentes, 2),
                "val_alumbrado": round(val_alumbrado, 2),
                "val_ajustes": round(val_ajustes, 2),
                "days_late": days_late,
                "days_overdue_cutoff": days_overdue_cutoff,
                "is_mora": is_mora,
                "is_mora_severa": is_mora_severa,
                **plat,
            }
        )

    parsed_df = pd.DataFrame(parsed_rows, index=df.index)
    clean = pd.concat(
        [
            df[["id_service", "id_account", "date", "year_month", "date_expiration", "date_payment", "state", "payment_value"]],
            parsed_df,
        ],
        axis=1,
    )
    clean = clean.sort_values(["id_service", "date"]).reset_index(drop=True)

    audit = {
        "total_facturas": int(len(clean)),
        "facturas_con_concepts_triplicados": int(sum(1 for k in rep_factors if k == 3)),
        "facturas_por_estado": clean["state"].value_counts().to_dict(),
        "tasa_mora_global_facturas": round(float(clean[clean["state"] != "Cancelada"]["is_mora"].mean()), 4),
    }
    return clean, audit


def process_consumos(consumos: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    df = consumos.copy()
    df["date"] = pd.to_datetime(df["date"])
    df["hour"] = df["date"].dt.hour
    df["dow"] = df["date"].dt.dayofweek
    df["is_weekend"] = df["dow"] >= 5
    df["year_month"] = df["date"].dt.to_period("M").astype(str)

    # Factor de potencia horario aparente (evitando división por cero)
    q_total = df["reactive_in"] + df["reactive_cap"]
    s_app = np.sqrt(df["cons"] ** 2 + q_total ** 2)
    df["pf"] = np.where(s_app > 0.01, df["cons"] / s_app, 1.0)
    df["i_total"] = df["ia"] + df["ib"] + df["ic"]

    # 1. Perfil horario promedio (24h) por hogar: total, laboral y fin de semana
    hourly_all = (
        df.groupby(["id_service", "hour"])
        .agg(
            cons_mean=("cons", "mean"),
            injec_mean=("injec", "mean"),
            reactive_in_mean=("reactive_in", "mean"),
            reactive_ex_mean=("reactive_ex", "mean"),
            i_total_mean=("i_total", "mean"),
        )
        .reset_index()
    )
    hourly_wk = (
        df[~df["is_weekend"]]
        .groupby(["id_service", "hour"])["cons"]
        .mean()
        .rename("cons_weekday")
        .reset_index()
    )
    hourly_we = (
        df[df["is_weekend"]]
        .groupby(["id_service", "hour"])["cons"]
        .mean()
        .rename("cons_weekend")
        .reset_index()
    )
    hourly_profiles = hourly_all.merge(hourly_wk, on=["id_service", "hour"], how="left").merge(
        hourly_we, on=["id_service", "hour"], how="left"
    )

    # 2. Panel mensual por hogar (para cruzar con facturas en el modelo de mora)
    monthly = (
        df.groupby(["id_service", "year_month"])
        .agg(
            horas_medidas=("cons", "size"),
            cons_mes_kwh=("cons", "sum"),
            cons_hora_mean=("cons", "mean"),
            cons_hora_max=("cons", "max"),
            injec_mes_kwh=("injec", "sum"),
            react_ex_mes=("reactive_ex", "sum"),
            pf_mean=("pf", "mean"),
            peak_share_mes=("cons", lambda s: 0.0),  # se rellena abajo
        )
        .reset_index()
    )
    peak_mes = (
        df[df["hour"].isin(PEAK_HOURS)]
        .groupby(["id_service", "year_month"])["cons"]
        .sum()
        .rename("cons_peak_mes")
        .reset_index()
    )
    monthly = monthly.merge(peak_mes, on=["id_service", "year_month"], how="left")
    monthly["cons_peak_mes"] = monthly["cons_peak_mes"].fillna(0.0)
    monthly["peak_share_mes"] = np.where(
        monthly["cons_mes_kwh"] > 0, monthly["cons_peak_mes"] / monthly["cons_mes_kwh"], 0.0
    )
    # Normalizar consumo mensual a 30 días (720 horas) para meses parciales
    monthly["cons_mes_norm_kwh"] = np.where(
        monthly["horas_medidas"] > 0, monthly["cons_mes_kwh"] * (720.0 / monthly["horas_medidas"]), 0.0
    )

    # 3. Resumen por hogar
    hh_rows = []
    for hid, g in df.groupby("id_service"):
        n_hours = len(g)
        days_span = max(1.0, n_hours / 24.0)
        cons_mean = float(g["cons"].mean())
        cons_std = float(g["cons"].std())
        cons_daily = cons_mean * 24.0
        cons_monthly_norm = cons_mean * 720.0

        # Carga base: percentil 5 nocturno (1-5 a.m.) y percentil 5 global
        night_g = g[g["hour"].isin(NIGHT_BASE_HOURS)]
        base_load_kw = float(night_g["cons"].quantile(0.10)) if len(night_g) else float(g["cons"].quantile(0.05))
        base_load_kw = min(base_load_kw, cons_mean)
        base_load_share = (base_load_kw / cons_mean) if cons_mean > 0 else 0.0

        # Franjas horarias
        peak_cons = float(g[g["hour"].isin(PEAK_HOURS)]["cons"].sum())
        total_cons = float(g["cons"].sum())
        peak_share = (peak_cons / total_cons) if total_cons > 0 else 0.0
        peak_mean = float(g[g["hour"].isin(PEAK_HOURS)]["cons"].mean())
        valley_mean = float(night_g["cons"].mean()) if len(night_g) else cons_mean
        peak_to_valley = peak_mean / max(valley_mean, 0.01)

        # Fin de semana vs laboral
        wk_mean = float(g[~g["is_weekend"]]["cons"].mean())
        we_mean = float(g[g["is_weekend"]]["cons"].mean())
        weekend_ratio = we_mean / max(wk_mean, 0.01)

        # Picos cortos de alta demanda (ducha / cocción / aparatos potentes)
        p95_cons = float(g["cons"].quantile(0.95))
        max_cons = float(g["cons"].max())
        spike_threshold = max(0.50, base_load_kw + 2.5 * cons_std)
        spike_hours_pct = float((g["cons"] > spike_threshold).mean())

        # Energía reactiva y calidad eléctrica
        react_in_mean = float(g["reactive_in"].mean())
        react_cap_mean = float(g["reactive_cap"].mean())
        react_ex_mean = float(g["reactive_ex"].mean())
        react_ex_monthly = react_ex_mean * 720.0
        react_ex_ratio = (float(g["reactive_ex"].sum()) / total_cons) if total_cons > 0 else 0.0
        pf_mean = float(g["pf"].mean())

        # Topología eléctrica y anomalías de tensión/corriente
        va_mean = float(g["va"].mean())
        vb_mean = float(g["vb"].mean())
        topology = "Monofásico 220V" if (va_mean > 180 and vb_mean < 10) else "Bifásico 120V"
        zero_voltage_hours = int((g["va"] == 0).sum())
        max_current_a = float(g[["ia", "ib"]].max().max())

        # Solar / autogeneración
        injec_total = float(g["injec"].sum())
        injec_monthly = float(g["injec"].mean() * 720.0)
        has_solar = injec_total > 1.0
        solar_hours_cons_share = (
            float(g[g["hour"].isin(SOLAR_HOURS)]["cons"].sum() / total_cons) if total_cons > 0 else 0.0
        )

        # Tendencia de consumo (últimos 3 meses vs primeros 3 meses disponibles)
        m_hh = monthly[monthly["id_service"] == hid].sort_values("year_month")
        if len(m_hh) >= 6:
            first_3 = float(m_hh["cons_mes_norm_kwh"].iloc[:3].mean())
            last_3 = float(m_hh["cons_mes_norm_kwh"].iloc[-3:].mean())
            cons_trend_pct = (last_3 - first_3) / max(first_3, 1.0)
        else:
            cons_trend_pct = 0.0

        hh_rows.append(
            {
                "id_service": hid,
                "horas_medidas": n_hours,
                "dias_medidos": round(days_span, 1),
                "fecha_inicio_ami": g["date"].min().strftime("%Y-%m-%d"),
                "fecha_fin_ami": g["date"].max().strftime("%Y-%m-%d"),
                "cons_hora_mean_kwh": round(cons_mean, 4),
                "cons_hora_std_kwh": round(cons_std, 4),
                "cons_diario_kwh": round(cons_daily, 3),
                "cons_mensual_norm_kwh": round(cons_monthly_norm, 2),
                "base_load_kw": round(base_load_kw, 4),
                "base_load_share": round(base_load_share, 4),
                "peak_share": round(peak_share, 4),
                "peak_mean_kw": round(peak_mean, 4),
                "valley_mean_kw": round(valley_mean, 4),
                "peak_to_valley": round(peak_to_valley, 3),
                "weekend_ratio": round(weekend_ratio, 3),
                "p95_cons_kw": round(p95_cons, 4),
                "max_cons_kw": round(max_cons, 3),
                "spike_hours_pct": round(spike_hours_pct, 4),
                "react_in_mean": round(react_in_mean, 4),
                "react_cap_mean": round(react_cap_mean, 4),
                "react_ex_mean": round(react_ex_mean, 4),
                "react_ex_mensual_kvarh": round(react_ex_monthly, 2),
                "react_ex_ratio": round(react_ex_ratio, 4),
                "pf_mean": round(pf_mean, 4),
                "topology": topology,
                "va_mean": round(va_mean, 2),
                "vb_mean": round(vb_mean, 2),
                "zero_voltage_hours": zero_voltage_hours,
                "max_current_a": round(max_current_a, 2),
                "has_solar": has_solar,
                "injec_total_kwh": round(injec_total, 2),
                "injec_mensual_kwh": round(injec_monthly, 2),
                "solar_hours_cons_share": round(solar_hours_cons_share, 4),
                "cons_trend_pct": round(cons_trend_pct, 4),
            }
        )

    hh_cons = pd.DataFrame(hh_rows).sort_values("id_service").reset_index(drop=True)
    audit = {
        "total_lecturas_horarias": int(len(df)),
        "hogares_unicos": int(hh_cons["id_service"].nunique()),
        "rango_fechas_ami": [df["date"].min().strftime("%Y-%m-%d %H:%M"), df["date"].max().strftime("%Y-%m-%d %H:%M")],
        "topologias": hh_cons["topology"].value_counts().to_dict(),
        "hogares_con_solar": hh_cons[hh_cons["has_solar"]]["id_service"].tolist(),
        "hogares_historia_corta_lt_10000h": hh_cons[hh_cons["horas_medidas"] < 10000]["id_service"].tolist(),
    }
    return hh_cons, hourly_profiles, monthly, audit


def run_etl() -> dict[str, Any]:
    consumos = pd.read_csv(DATA_DIR / "consumos.csv")
    facturas = pd.read_csv(DATA_DIR / "facturas.csv")
    dias_mora = pd.read_csv(DATA_DIR / "dias_mora.csv")
    fecha_pago = pd.read_csv(DATA_DIR / "fecha_pago.csv")
    cuentas = pd.read_csv(DATA_DIR / "cuentas.csv")

    facturas_clean, audit_fact = process_facturas(facturas)
    hh_cons, hourly_profiles, monthly_ami, audit_cons = process_consumos(consumos)

    # Cruce de mora vigente al corte (14 sep 2026)
    mora_joined = dias_mora.merge(fecha_pago, on="id_bill", how="left")
    mora_hh = (
        mora_joined.groupby("id_service")
        .agg(
            facturas_mora_corte=("id_bill", "count"),
            max_dias_mora_corte=("days", "max"),
            prom_dias_mora_corte=("days", "mean"),
        )
        .reset_index()
    )

    # Resumen financiero por hogar (excluyendo facturas Canceladas para tasas de pago)
    f_valid = facturas_clean[facturas_clean["state"] != "Cancelada"].copy()
    fin_hh = (
        f_valid.groupby("id_service")
        .agg(
            n_facturas_validas=("state", "size"),
            n_pagadas=("state", lambda s: int((s == "Pagada").sum())),
            n_pendientes=("state", lambda s: int((s == "Pendiente").sum())),
            n_mora_hist=("is_mora", "sum"),
            tasa_mora_hist=("is_mora", "mean"),
            tasa_mora_severa=("is_mora_severa", "mean"),
            prom_dias_atraso=("days_late", lambda s: float(s.dropna().clip(lower=0).mean()) if s.notna().any() else 0.0),
            max_dias_atraso=("days_late", lambda s: float(s.dropna().max()) if s.notna().any() else 0.0),
            factura_prom_cop=("payment_value", "mean"),
            tarifa_prom_kwh=("tarifa_kwh", "mean"),
            subsidio_prom_cop=("val_subsidio", "mean"),
            reactiva_cobro_prom_cop=("val_reactiva_exceso", "mean"),
            reactiva_cobro_total_cop=("val_reactiva_exceso", "sum"),
            intereses_mora_total_cop=("val_intereses_mora", "sum"),
            pct_pago_digital=("pago_digital", "mean"),
            tiene_subsidio=("val_subsidio", lambda s: bool((s < 0).any())),
            tiene_contribucion=("val_contribucion", lambda s: bool((s > 0).any())),
        )
        .reset_index()
    )

    households = (
        cuentas.merge(hh_cons, on="id_service", how="left")
        .merge(fin_hh, on="id_service", how="left")
        .merge(mora_hh, on="id_service", how="left")
    )
    households["facturas_mora_corte"] = households["facturas_mora_corte"].fillna(0).astype(int)
    households["max_dias_mora_corte"] = households["max_dias_mora_corte"].fillna(0).astype(int)
    households["prom_dias_mora_corte"] = households["prom_dias_mora_corte"].fillna(0.0).round(1)
    households["estrato_proxy"] = np.where(
        households["tiene_subsidio"], "Subsidiado (E1-E3)", np.where(households["tiene_contribucion"], "Contribuyente (E5-E6)", "Neutro (E4)")
    )

    # Panel mensual combinado (facturas válidas + AMI del mes correspondiente)
    monthly_panel = f_valid.merge(monthly_ami, on=["id_service", "year_month"], how="left")
    monthly_panel = monthly_panel.sort_values(["id_service", "date"]).reset_index(drop=True)

    # Guardar artefactos procesados
    households.to_csv(OUTPUT_DIR / "households_etl.csv", index=False)
    facturas_clean.to_csv(OUTPUT_DIR / "facturas_clean.csv", index=False)
    hourly_profiles.to_csv(OUTPUT_DIR / "hourly_profiles.csv", index=False)
    monthly_panel.to_csv(OUTPUT_DIR / "monthly_panel.csv", index=False)

    audit_full = {
        "cutoff_date": CUTOFF_DATE,
        "consumos": audit_cons,
        "facturas": audit_fact,
        "mora_corte": {
            "total_facturas_en_mora": int(len(dias_mora)),
            "hogares_en_mora_corte": int(mora_hh["id_service"].nunique()),
            "peor_hogar_mora": mora_hh.sort_values("max_dias_mora_corte", ascending=False).iloc[0].to_dict(),
        },
    }
    (OUTPUT_DIR / "data_audit.json").write_text(json.dumps(audit_full, indent=2, ensure_ascii=False), encoding="utf-8")
    return audit_full


if __name__ == "__main__":
    audit = run_etl()
    print(json.dumps(audit, indent=2, ensure_ascii=False))
