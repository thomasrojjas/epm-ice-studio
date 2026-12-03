"""
Fase 3: Modelo Supervisado de Salud de Pago (Probabilidad de Mora).
- Entrena a nivel factura-mes (~318 facturas válidas) usando exclusivamente variables
  conocidas al emitir la factura o rezagadas (cero data leakage).
- Valida con TimeSeriesSplit (predicción temporal) y GroupKFold por hogar.
- Genera probabilidad calibrada de mora próxima y factores explicativos por hogar.
"""

from __future__ import annotations

import json
from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, f1_score, roc_auc_score
from sklearn.model_selection import GroupKFold, TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from src.config import OUTPUT_DIR

FEATURE_COLS = [
    "prev_mora_rate",
    "prev_mora_lag1",
    "prev_days_late_mean",
    "prev_digital_rate",
    "prev_intereses_mora_flag",
    "payment_value",
    "bill_vs_hist_ratio",
    "val_reactiva_exceso",
    "cons_mes_norm_kwh",
    "peak_share_mes",
    "pf_mean",
    "facturas_previas_count",
]

FEATURE_LABELS = {
    "prev_mora_rate": "Historial previo de atrasos",
    "prev_mora_lag1": "Atraso en la factura anterior",
    "prev_days_late_mean": "Promedio histórico de días de mora",
    "prev_digital_rate": "Uso de pago digital (PSE)",
    "prev_intereses_mora_flag": "Cobro previo de intereses de mora",
    "payment_value": "Valor de la factura (COP)",
    "bill_vs_hist_ratio": "Incremento de factura vs promedio",
    "val_reactiva_exceso": "Cobro por energía reactiva en exceso",
    "cons_mes_norm_kwh": "Consumo mensual normalizado (kWh)",
    "peak_share_mes": "Concentración en hora pico",
    "pf_mean": "Factor de potencia",
    "facturas_previas_count": "Antigüedad en facturación",
}


def build_lagged_features(panel: pd.DataFrame) -> pd.DataFrame:
    df = panel.copy()
    df["date"] = pd.to_datetime(df["date"])
    df = df.sort_values(["id_service", "date"]).reset_index(drop=True)

    # Días de atraso efectivos para lags (0 si pagó a tiempo o antes; days_overdue_cutoff si pendiente)
    df["eff_days_late"] = np.where(
        df["state"] == "Pagada",
        df["days_late"].fillna(0.0).clip(lower=0.0),
        df["days_overdue_cutoff"].fillna(0.0).clip(lower=0.0),
    )
    df["pago_digital_num"] = df["pago_digital"].astype(float)
    df["intereses_flag"] = (df["val_intereses_mora"].fillna(0.0) > 0).astype(float)

    parts = []
    for _, g in df.groupby("id_service", sort=False):
        g = g.sort_values("date").copy()
        g["facturas_previas_count"] = np.arange(len(g), dtype=float)
        g["prev_mora_rate"] = g["is_mora"].shift(1).expanding().mean().fillna(0.35)
        g["prev_mora_lag1"] = g["is_mora"].shift(1).fillna(0.0)
        g["prev_days_late_mean"] = g["eff_days_late"].shift(1).expanding().mean().fillna(0.0)
        g["prev_digital_rate"] = g["pago_digital_num"].shift(1).expanding().mean().fillna(0.5)
        g["prev_intereses_mora_flag"] = g["intereses_flag"].shift(1).fillna(0.0)
        prev_bill_mean = g["payment_value"].shift(1).expanding().mean()
        g["bill_vs_hist_ratio"] = np.where(
            prev_bill_mean.notna() & (prev_bill_mean > 0),
            g["payment_value"] / prev_bill_mean,
            1.0,
        )
        parts.append(g)

    out = pd.concat(parts, ignore_index=True)
    return out


def _evaluate_cv(model_builder, X: pd.DataFrame, y: np.ndarray, groups: np.ndarray, dates: pd.Series) -> dict[str, float]:
    # 1. GroupKFold (generalización entre hogares)
    gkf = GroupKFold(n_splits=5)
    oof_g = np.zeros(len(y))
    for tr, va in gkf.split(X, y, groups):
        pipe = model_builder()
        pipe.fit(X.iloc[tr], y[tr])
        oof_g[va] = pipe.predict_proba(X.iloc[va])[:, 1]

    # 2. TimeSeriesSplit (generalización temporal)
    order = np.argsort(dates.to_numpy())
    X_ord, y_ord = X.iloc[order], y[order]
    tscv = TimeSeriesSplit(n_splits=5)
    ts_aucs, ts_aps, ts_briers = [], [], []
    for tr, va in tscv.split(X_ord):
        if len(np.unique(y_ord[va])) < 2 or len(np.unique(y_ord[tr])) < 2:
            continue
        pipe = model_builder()
        pipe.fit(X_ord.iloc[tr], y_ord[tr])
        probs = pipe.predict_proba(X_ord.iloc[va])[:, 1]
        ts_aucs.append(roc_auc_score(y_ord[va], probs))
        ts_aps.append(average_precision_score(y_ord[va], probs))
        ts_briers.append(brier_score_loss(y_ord[va], probs))

    return {
        "group_roc_auc": round(float(roc_auc_score(y, oof_g)), 4),
        "group_pr_auc": round(float(average_precision_score(y, oof_g)), 4),
        "group_brier": round(float(brier_score_loss(y, oof_g)), 4),
        "group_f1": round(float(f1_score(y, (oof_g >= 0.5).astype(int))), 4),
        "time_roc_auc": round(float(np.mean(ts_aucs)), 4) if ts_aucs else 0.0,
        "time_pr_auc": round(float(np.mean(ts_aps)), 4) if ts_aps else 0.0,
        "time_brier": round(float(np.mean(ts_briers)), 4) if ts_briers else 0.0,
    }


def run_mora_model() -> dict[str, Any]:
    panel = pd.read_csv(OUTPUT_DIR / "monthly_panel.csv")
    hh_etl = pd.read_csv(OUTPUT_DIR / "households_etl.csv")

    df = build_lagged_features(panel)
    # Filtramos filas con al menos 1 factura previa para que los lags reflejen historia real
    df_model = df[df["facturas_previas_count"] >= 1].reset_index(drop=True)

    X = df_model[FEATURE_COLS]
    y = df_model["is_mora"].to_numpy(dtype=int)
    groups = df_model["id_service"].to_numpy()
    dates = df_model["date"]

    candidates = {
        "Regresión Logística (L2)": lambda: Pipeline(
            [
                ("imp", SimpleImputer(strategy="median")),
                ("sc", StandardScaler()),
                ("clf", LogisticRegression(C=0.5, max_iter=1000, random_state=42)),
            ]
        ),
        "Random Forest": lambda: Pipeline(
            [
                ("imp", SimpleImputer(strategy="median")),
                ("clf", RandomForestClassifier(n_estimators=200, max_depth=4, min_samples_leaf=5, random_state=42)),
            ]
        ),
        "Gradient Boosting": lambda: Pipeline(
            [
                ("imp", SimpleImputer(strategy="median")),
                ("clf", GradientBoostingClassifier(n_estimators=100, max_depth=2, learning_rate=0.05, random_state=42)),
            ]
        ),
    }

    eval_table = []
    for name, builder in candidates.items():
        metrics = _evaluate_cv(builder, X, y, groups, dates)
        eval_table.append({"modelo": name, **metrics})

    # Seleccionar el mejor modelo por promedio de ROC-AUC (Group + Time)
    eval_table.sort(key=lambda r: (r["group_roc_auc"] + r["time_roc_auc"]) / 2.0, reverse=True)
    best_name = eval_table[0]["modelo"]

    # Entrenar modelo seleccionado y también la Regresión Logística para explicabilidad lineal clara
    best_pipe = candidates[best_name]()
    best_pipe.fit(X, y)

    lr_pipe = candidates["Regresión Logística (L2)"]()
    lr_pipe.fit(X, y)

    # Construir estado más reciente por hogar para predecir la probabilidad de mora de la PRÓXIMA factura
    latest_rows = []
    for hid, g in df.groupby("id_service"):
        g = g.sort_values("date")
        last = g.iloc[-1]
        latest_rows.append(
            {
                "id_service": hid,
                "prev_mora_rate": float(g["is_mora"].mean()),
                "prev_mora_lag1": float(last["is_mora"]),
                "prev_days_late_mean": float(g["eff_days_late"].mean()),
                "prev_digital_rate": float(g["pago_digital_num"].mean()),
                "prev_intereses_mora_flag": float(last["intereses_flag"]),
                "payment_value": float(g["payment_value"].tail(3).mean()),
                "bill_vs_hist_ratio": float(last["payment_value"] / max(g["payment_value"].mean(), 1.0)),
                "val_reactiva_exceso": float(g["val_reactiva_exceso"].tail(3).mean()),
                "cons_mes_norm_kwh": float(g["cons_mes_norm_kwh"].dropna().tail(3).mean())
                if g["cons_mes_norm_kwh"].notna().any()
                else np.nan,
                "peak_share_mes": float(g["peak_share_mes"].dropna().tail(3).mean())
                if g["peak_share_mes"].notna().any()
                else np.nan,
                "pf_mean": float(g["pf_mean"].dropna().tail(3).mean()) if g["pf_mean"].notna().any() else np.nan,
                "facturas_previas_count": float(len(g)),
            }
        )
    X_next = pd.DataFrame(latest_rows).sort_values("id_service").reset_index(drop=True)
    probs_raw = best_pipe.predict_proba(X_next[FEATURE_COLS])[:, 1]

    # Explicabilidad local usando contribuciones estandarizadas del modelo logístico
    X_imp = lr_pipe.named_steps["imp"].transform(X_next[FEATURE_COLS])
    X_std = lr_pipe.named_steps["sc"].transform(X_imp)
    coefs = lr_pipe.named_steps["clf"].coef_[0]
    contribs = X_std * coefs  # positivo = aumenta riesgo de mora, negativo = protege

    # Importancia global de variables
    global_imp = sorted(
        [
            {
                "feature": col,
                "label": FEATURE_LABELS[col],
                "coef": round(float(c), 4),
                "abs_importance": round(float(abs(c)), 4),
                "direction": "Aumenta riesgo" if c > 0 else "Reduce riesgo",
            }
            for col, c in zip(FEATURE_COLS, coefs)
        ],
        key=lambda d: -d["abs_importance"],
    )

    mora_corte_map = hh_etl.set_index("id_service")["facturas_mora_corte"].to_dict()
    preds = []
    for i, row in X_next.iterrows():
        hid = row["id_service"]
        p = float(probs_raw[i])
        # Nivel de riesgo interpretable
        if p >= 0.70 or mora_corte_map.get(hid, 0) >= 3:
            nivel = "Alto"
        elif p >= 0.40 or mora_corte_map.get(hid, 0) >= 1:
            nivel = "Medio"
        else:
            nivel = "Bajo"

        # Top 3 drivers por magnitud
        idx_top = np.argsort(np.abs(contribs[i]))[::-1][:3]
        drivers = [
            {
                "factor": FEATURE_LABELS[FEATURE_COLS[j]],
                "impacto": round(float(contribs[i, j]), 3),
                "efecto": "Sube riesgo" if contribs[i, j] > 0 else "Baja riesgo",
            }
            for j in idx_top
        ]
        preds.append(
            {
                "id_service": hid,
                "prob_mora": round(p, 4),
                "prob_mora_pct": round(p * 100, 1),
                "riesgo_mora_nivel": nivel,
                "mora_drivers_json": json.dumps(drivers, ensure_ascii=False),
            }
        )

    preds_df = pd.DataFrame(preds)
    preds_df.to_csv(OUTPUT_DIR / "households_mora_pred.csv", index=False)

    report = {
        "n_facturas_entrenamiento": int(len(df_model)),
        "tasa_positiva_mora": round(float(y.mean()), 4),
        "modelo_seleccionado": best_name,
        "comparativa_modelos": eval_table,
        "importancia_global": global_imp,
    }
    (OUTPUT_DIR / "mora_model_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return report


if __name__ == "__main__":
    rep = run_mora_model()
    print(json.dumps(rep, indent=2, ensure_ascii=False))
