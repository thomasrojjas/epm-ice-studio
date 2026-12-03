"""
Backend FastAPI local para EPM ICE Studio (Hackatón Innóvate Grupo EPM 2026).
Expone los resultados del pipeline analítico, simulador El Niño en vivo y el Agente OpenAI local.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.agent import DEFAULT_MODEL, EPMAgent
from src.config import EPM_RESIDENTIAL_SCALE_CLIENTS, OUTPUT_DIR, ROOT_DIR, WATER_M3_PER_KWH

load_dotenv()

BUNDLE_PATH = OUTPUT_DIR / "mvp_bundle.json"

app = FastAPI(
    title="EPM ICE Studio API",
    description="API local de Inteligencia Energética del Hogar — Hackatón Innóvate Grupo EPM 2026",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_bundle() -> dict[str, Any]:
    if not BUNDLE_PATH.exists():
        raise RuntimeError("No se encontró outputs/processed/mvp_bundle.json. Ejecuta primero `python -m src.run_pipeline`.")
    return json.loads(BUNDLE_PATH.read_text(encoding="utf-8"))


BUNDLE = _load_bundle()
AGENT = EPMAgent(BUNDLE)
HOUSEHOLDS_MAP = {h["id_service"]: h for h in BUNDLE["households"]}


class SimulateRequest(BaseModel):
    adoption_pct: float = Field(default=25.0, ge=1.0, le=100.0)
    efficiency_multiplier: float = Field(default=1.0, ge=0.5, le=1.6)
    base_clients: int = Field(default=EPM_RESIDENTIAL_SCALE_CLIENTS, ge=1000)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    mode: str = Field(default="analista_epm")
    household_id: str | None = None
    model: str | None = None


@app.get("/api/health")
def health() -> dict[str, Any]:
    key = os.getenv("OPENAI_API_KEY", "").strip()
    has_key = bool(key and key != "sk-tu-clave-aqui")
    return {
        "status": "ok",
        "households_loaded": len(HOUSEHOLDS_MAP),
        "openai_configured": has_key,
        "openai_model": os.getenv("OPENAI_MODEL", DEFAULT_MODEL),
    }


@app.get("/api/overview")
def overview() -> dict[str, Any]:
    # Lista compacta de hogares (sin series horarias/mensuales para carga instantánea)
    compact_hh = [
        {k: v for k, v in h.items() if k not in ("hourly_profile", "monthly_history")}
        for h in BUNDLE["households"]
    ]
    return {
        "audit": BUNDLE["audit"],
        "clustering": BUNDLE["clustering"],
        "mora_model": BUNDLE["mora_model"],
        "ice": BUNDLE["ice"],
        "elnino": BUNDLE["elnino"],
        "global_hourly_profile": BUNDLE["global_hourly_profile"],
        "households": compact_hh,
    }


@app.get("/api/households/{id_service}")
def household_detail(id_service: str) -> dict[str, Any]:
    hid = id_service.upper().strip()
    if hid not in HOUSEHOLDS_MAP:
        raise HTTPException(status_code=404, detail=f"Hogar {hid} no encontrado")
    return HOUSEHOLDS_MAP[hid]


@app.post("/api/simulate-elnino")
def simulate_elnino(req: SimulateRequest) -> dict[str, Any]:
    m22 = BUNDLE["elnino"]["muestra_22_hogares"]
    avg_kwh_anual = (m22["ahorro_anual_total_kwh"] / 22.0) * req.efficiency_multiplier
    avg_cop_anual = (m22["ahorro_anual_clientes_cop"] / 22.0) * req.efficiency_multiplier
    avg_peak_mes = (
        sum(h["elnino_reduccion_pico_kwh_mes"] for h in BUNDLE["households"]) / 22.0
    ) * req.efficiency_multiplier

    n_homes = int(req.base_clients * (req.adoption_pct / 100.0))
    gwh_anual = (n_homes * avg_kwh_anual) / 1e6
    agua_mm3 = gwh_anual * WATER_M3_PER_KWH
    cop_mm = (n_homes * avg_cop_anual) / 1e9
    peak_gwh_mes = (n_homes * avg_peak_mes) / 1e6
    co2_kt_anual = (n_homes * avg_kwh_anual * 0.35) / 1e6

    return {
        "adoption_pct": req.adoption_pct,
        "efficiency_multiplier": req.efficiency_multiplier,
        "hogares_alcanzados": n_homes,
        "ahorro_gwh_anual": round(gwh_anual, 2),
        "reduccion_pico_gwh_mes": round(peak_gwh_mes, 2),
        "agua_preservada_millones_m3_anual": round(agua_mm3, 2),
        "ahorro_clientes_miles_millones_cop_anual": round(cop_mm, 1),
        "co2_evitado_kilotoneladas_anual": round(co2_kt_anual, 2),
        # Equivalencia intuitiva: piscinas olímpicas (2.500 m3 cada una)
        "piscinas_olimpicas_agua": int(round((agua_mm3 * 1e6) / 2500.0)),
    }


@app.post("/api/agent/chat")
def agent_chat(req: ChatRequest) -> dict[str, Any]:
    msgs = [{"role": m.role, "content": m.content} for m in req.messages]
    try:
        return AGENT.chat(
            messages=msgs,
            mode=req.mode,
            household_id=req.household_id,
            model=req.model,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error en el agente OpenAI: {exc}")


# Servir frontend compilado si existe
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
