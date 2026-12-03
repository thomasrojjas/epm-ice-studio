"""
Agente Energético Local de EPM conectado a la API de OpenAI (ChatGPT) con Function Calling.
- Usa `gpt-4.1` por defecto (configurable via OPENAI_MODEL en .env) para razonamiento profundo.
- Consulta en vivo los datos reales procesados de los 22 hogares (`mvp_bundle.json`).
- Soporta dos modos: `analista_epm` (ejecutivo/técnico) y `asesor_hogar` (lenguaje ciudadano).
- Si no hay OPENAI_API_KEY configurada, entrega una respuesta guiada basada en las tools locales.
"""

from __future__ import annotations

import json
import os
from typing import Any

from dotenv import load_dotenv
from openai import OpenAI

from src.config import DATA_DIR, EPM_RESIDENTIAL_SCALE_CLIENTS, WATER_M3_PER_KWH

load_dotenv()

DEFAULT_MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1")
KB_PATH = DATA_DIR / "knowledge_base_epm.json"


def _build_tools_schema() -> list[dict[str, Any]]:
    return [
        {
            "type": "function",
            "function": {
                "name": "get_portfolio_overview",
                "description": "Obtiene el panorama global de los 22 hogares de EPM: resumen ICE, clusters, rendimiento del modelo de mora, auditoría de datos y ahorro agregado ante El Niño.",
                "parameters": {"type": "object", "properties": {}, "required": []},
            },
        },
        {
            "type": "function",
            "function": {
                "name": "get_household_detail",
                "description": "Obtiene la ficha 360° completa de un hogar específico (H01 a H22): consumo, NILM, ICE y subíndices, probabilidad de mora y drivers, top 3 productos recomendados, nuevo negocio y plan El Niño.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "id_service": {
                            "type": "string",
                            "description": "Código del hogar, por ejemplo H01, H15, H20.",
                        }
                    },
                    "required": ["id_service"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "rank_households",
                "description": "Ordena los 22 hogares según una métrica clave para identificar extremos o prioridades.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "metric": {
                            "type": "string",
                            "enum": [
                                "ice_score",
                                "prob_mora",
                                "cons_mensual_norm_kwh",
                                "react_ex_ratio",
                                "peak_share",
                                "elnino_ahorro_kwh_mes",
                                "facturas_mora_corte",
                            ],
                        },
                        "ascending": {"type": "boolean", "default": False},
                        "top_n": {"type": "integer", "default": 5},
                    },
                    "required": ["metric"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "simulate_elnino",
                "description": "Simula el impacto energético, económico e hídrico ante El Niño para una tasa de adopción de clientes residenciales de EPM.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "adoption_pct": {
                            "type": "number",
                            "description": "Porcentaje de adopción sobre la base residencial de EPM (ej. 25 para 25%).",
                        },
                        "efficiency_multiplier": {
                            "type": "number",
                            "description": "Multiplicador de intensidad del plan (1.0 = plan base realista, 1.2 = agresivo).",
                            "default": 1.0,
                        },
                    },
                    "required": ["adoption_pct"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "search_epm_knowledge",
                "description": "Consulta la base de conocimiento oficial de Grupo EPM y regulación colombiana (Energía Prepago, EPM a tu puerta, Solución Solar + Crédito Somos, Solar Comunitaria / Decreto 2236, CREG 015 energía reactiva y Factor M, CREG 174 autogeneración Exc1/Exc2, consumo de subsistencia 130/173 kWh, subsidios E1-E3, El Niño / XM y nuevos negocios propuestos).",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "query": {
                            "type": "string",
                            "description": "Palabras clave del tema a consultar (ej. 'reactiva creg 015', 'energia prepago precarga', 'epm a tu puerta tarifa', 'subsistencia 130 kWh', 'somos solar', 'el nino').",
                        }
                    },
                    "required": ["query"],
                },
            },
        },
    ]


class EPMAgent:
    def __init__(self, bundle: dict[str, Any]):
        self.bundle = bundle
        self.households_by_id = {h["id_service"]: h for h in bundle["households"]}
        self.kb = json.loads(KB_PATH.read_text(encoding="utf-8")) if KB_PATH.exists() else {"topics": []}

    def _exec_tool(self, name: str, args: dict[str, Any]) -> dict[str, Any]:
        if name == "get_portfolio_overview":
            return {
                "audit": self.bundle["audit"],
                "ice_resumen": self.bundle["ice"]["resumen_global"],
                "ice_pesos": self.bundle["ice"]["weights"],
                "clusters": self.bundle["clustering"]["clusters"],
                "mora_modelo": {
                    "modelo_seleccionado": self.bundle["mora_model"]["modelo_seleccionado"],
                    "top_comparativa": self.bundle["mora_model"]["comparativa_modelos"][0],
                },
                "elnino": self.bundle["elnino"],
            }

        if name == "get_household_detail":
            hid = str(args.get("id_service", "")).upper().strip()
            h = self.households_by_id.get(hid)
            if not h:
                return {"error": f"Hogar {hid} no encontrado. Códigos válidos: H01..H22."}
            # Devolver resumen completo sin arrays largos de 24h/mensuales para no saturar tokens
            compact = {k: v for k, v in h.items() if k not in ("hourly_profile", "monthly_history")}
            return compact

        if name == "rank_households":
            metric = args.get("metric", "ice_score")
            asc = bool(args.get("ascending", False))
            top_n = max(1, min(22, int(args.get("top_n", 5))))
            ordered = sorted(self.bundle["households"], key=lambda x: x.get(metric, 0) or 0, reverse=not asc)[:top_n]
            return {
                "metric": metric,
                "ascending": asc,
                "results": [
                    {
                        "id_service": h["id_service"],
                        "cluster_name": h["cluster_name"],
                        "ice_score": h["ice_score"],
                        "ice_band": h["ice_band"],
                        "prob_mora_pct": h["prob_mora_pct"],
                        "cons_mensual_norm_kwh": h["cons_mensual_norm_kwh"],
                        "react_ex_ratio": h["react_ex_ratio"],
                        "facturas_mora_corte": h["facturas_mora_corte"],
                        "rec_1": h["rec_1_codigo"],
                        metric: h.get(metric),
                    }
                    for h in ordered
                ],
            }

        if name == "simulate_elnino":
            adoption_pct = float(args.get("adoption_pct", 25.0))
            mult = float(args.get("efficiency_multiplier", 1.0))
            m22 = self.bundle["elnino"]["muestra_22_hogares"]
            avg_kwh_anual = (m22["ahorro_anual_total_kwh"] / 22.0) * mult
            avg_cop_anual = (m22["ahorro_anual_clientes_cop"] / 22.0) * mult
            n_homes = int(EPM_RESIDENTIAL_SCALE_CLIENTS * (adoption_pct / 100.0))
            gwh = (n_homes * avg_kwh_anual) / 1e6
            agua_mm3 = gwh * WATER_M3_PER_KWH
            cop_mm = (n_homes * avg_cop_anual) / 1e9
            return {
                "adoption_pct": adoption_pct,
                "efficiency_multiplier": mult,
                "hogares_epm": n_homes,
                "ahorro_gwh_anual": round(gwh, 2),
                "agua_preservada_millones_m3_anual": round(agua_mm3, 2),
                "ahorro_clientes_miles_millones_cop_anual": round(cop_mm, 1),
            }

        if name == "search_epm_knowledge":
            q = str(args.get("query", "")).lower().strip()
            tokens = [t for t in q.replace(",", " ").split() if len(t) >= 2]
            scored = []
            for topic in self.kb.get("topics", []):
                haystack = (
                    topic.get("titulo", "").lower()
                    + " "
                    + " ".join(topic.get("keywords", [])).lower()
                    + " "
                    + json.dumps(topic.get("contenido", {}), ensure_ascii=False).lower()
                )
                hits = sum(1 for t in tokens if t in haystack)
                if hits > 0:
                    scored.append((hits, topic))
            scored.sort(key=lambda x: -x[0])
            top_topics = [t for _, t in scored[:3]] if scored else self.kb.get("topics", [])[:3]
            return {
                "query": q,
                "fuentes_oficiales": self.kb.get("metadata", {}).get("fuentes", []),
                "resultados": top_topics,
            }

        return {"error": f"Herramienta desconocida: {name}"}

    def chat(
        self,
        messages: list[dict[str, str]],
        mode: str = "analista_epm",
        household_id: str | None = None,
        model: str | None = None,
    ) -> dict[str, Any]:
        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        active_model = (model or os.getenv("OPENAI_MODEL") or DEFAULT_MODEL).strip()

        # Fallback local útil si todavía no han pegado su OPENAI_API_KEY en .env
        if not api_key or api_key == "sk-tu-clave-aqui":
            return self._offline_fallback(messages, mode, household_id)

        client = OpenAI(api_key=api_key)

        if mode == "asesor_hogar":
            role_prompt = (
                "Eres el Asesor Energético Familiar de Grupo EPM. Hablas en español colombiano cercano, claro y empático "
                "a familias de estratos 1–3. Explica en lenguaje sencillo cómo ahorrar luz, bajar la factura y cuidar el agua "
                "durante El Niño, siempre usando cifras reales obtenidas de las herramientas. Cuando recomiendes productos de EPM "
                "(como Energía Prepago, EPM a tu puerta, Solución Solar + Crédito Somos o Solar Comunitaria) o expliques subsidios "
                "(consumo de subsistencia de 130 kWh) o energía reactiva, usa `search_epm_knowledge` para dar detalles reales "
                "(precios, canales, requisitos y beneficios oficiales)."
            )
        else:
            role_prompt = (
                "Eres el Estratega Senior de Inteligencia Energética de Grupo EPM (Hackatón Innóvate 2026). "
                "Respondes en español con precisión técnica, regulatoria y visión de negocio, siempre consultando las herramientas "
                "para citar datos exactos de los 22 hogares (ICE, NILM, mora, portafolio oficial, nuevos negocios y El Niño) "
                "y usando `search_epm_knowledge` para respaldar tus recomendaciones con normativa colombiana real "
                "(CREG 015/2018 reactiva y Factor M, CREG 174/2021 Exc1/Exc2, UPME subsistencia 130/173 kWh, Decreto 2236/2023 "
                "Comunidades Energéticas) y condiciones reales del portafolio EPM (Prepago, EPM a tu puerta, CrediSomos Eco). "
                "No inventes números."
            )

        if household_id and household_id.upper() in self.households_by_id:
            role_prompt += f" El usuario actualmente está inspeccionando el hogar {household_id.upper()} en el dashboard."

        conv: list[dict[str, Any]] = [{"role": "system", "content": role_prompt}] + messages
        tools = _build_tools_schema()
        tools_used: list[dict[str, Any]] = []

        # Hasta 4 rondas de tool calling
        for _ in range(4):
            resp = client.chat.completions.create(
                model=active_model,
                messages=conv,
                tools=tools,
                tool_choice="auto",
                temperature=0.25,
            )
            msg = resp.choices[0].message
            if not msg.tool_calls:
                return {
                    "reply": msg.content or "",
                    "model": active_model,
                    "mode": mode,
                    "tools_used": tools_used,
                    "live_openai": True,
                }

            conv.append(
                {
                    "role": "assistant",
                    "content": msg.content or "",
                    "tool_calls": [
                        {
                            "id": tc.id,
                            "type": "function",
                            "function": {"name": tc.function.name, "arguments": tc.function.arguments},
                        }
                        for tc in msg.tool_calls
                    ],
                }
            )
            for tc in msg.tool_calls:
                fn_name = tc.function.name
                try:
                    fn_args = json.loads(tc.function.arguments or "{}")
                except Exception:
                    fn_args = {}
                result = self._exec_tool(fn_name, fn_args)
                tools_used.append({"tool": fn_name, "args": fn_args})
                conv.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "content": json.dumps(result, ensure_ascii=False),
                    }
                )

        return {
            "reply": "Se completaron las consultas a los datos pero no se generó respuesta final. Intenta reformular la pregunta.",
            "model": active_model,
            "mode": mode,
            "tools_used": tools_used,
            "live_openai": True,
        }

    def _offline_fallback(
        self, messages: list[dict[str, str]], mode: str, household_id: str | None
    ) -> dict[str, Any]:
        """Respuesta basada en datos reales cuando aún no se configura OPENAI_API_KEY."""
        last_q = (messages[-1]["content"] if messages else "").lower()
        target_hid = household_id.upper() if household_id else None
        for hid in self.households_by_id:
            if hid.lower() in last_q:
                target_hid = hid
                break

        if target_hid and target_hid in self.households_by_id:
            h = self.households_by_id[target_hid]
            top1 = h["portafolio_top3"][0]
            reply = (
                f"**[Modo Local sin API Key — Diagnóstico directo de {target_hid}]**\n\n"
                f"- **ICE:** **{h['ice_score']}/100** ({h['ice_band']}) · Arquetipo: *{h['cluster_name']}*\n"
                f"- **Consumo:** {h['cons_mensual_norm_kwh']} kWh/mes (Carga base NILM: {h['nilm_base_pct']}%, Motores: {h['nilm_motores_pct']}%, Pico 6–9 p.m.: {round(h['peak_share']*100,1)}%)\n"
                f"- **Salud de pago:** Probabilidad de mora **{h['prob_mora_pct']}%** (Nivel {h['riesgo_mora_nivel']}, {h['facturas_mora_corte']} factura(s) vencida(s) al corte)\n"
                f"- **Producto #1 recomendado:** **{top1['producto']}** (`{top1['codigo']}`) — {top1['justificacion']}\n"
                f"- **Plan El Niño:** Ahorro estimado de **{h['elnino_ahorro_kwh_mes']} kWh/mes** (~${h['elnino_ahorro_cop_mes']:,.0f} COP/mes) y **{h['elnino_agua_m3_anual']} m³/año** de agua preservada.\n\n"
                f"> *Tip: Crea un archivo `.env` en la raíz con `OPENAI_API_KEY=sk-...` y `OPENAI_MODEL=gpt-4.1` para activar el razonamiento conversacional completo con ChatGPT.*"
            )
            return {
                "reply": reply,
                "model": "local-deterministic-fallback",
                "mode": mode,
                "tools_used": [{"tool": "get_household_detail", "args": {"id_service": target_hid}}],
                "live_openai": False,
            }

        ov = self.bundle["elnino"]["muestra_22_hogares"]
        ice_g = self.bundle["ice"]["resumen_global"]
        worst = sorted(self.bundle["households"], key=lambda x: x["ice_score"])[:3]
        worst_txt = ", ".join(f"{w['id_service']} ({w['ice_score']})" for w in worst)
        reply = (
            f"**[Modo Local sin API Key — Resumen Ejecutivo EPM]**\n\n"
            f"- **ICE promedio (22 hogares):** **{ice_g['ice_promedio']}/100** (rango {ice_g['ice_min']}–{ice_g['ice_max']}).\n"
            f"- **Hogares más críticos para intervenir primero:** {worst_txt}.\n"
            f"- **Impacto El Niño (22 hogares):** ahorro de **{ov['ahorro_mensual_total_kwh']} kWh/mes** ({ov['ahorro_porcentual_promedio']}%), "
            f"**${ov['ahorro_anual_clientes_cop']:,.0f} COP/año** para clientes y **{ov['agua_preservada_m3_anual']} m³/año** de recurso hídrico preservado.\n\n"
            f"> *Para habilitar el Agente ChatGPT (`gpt-4.1`) con conversaciones abiertas y razonamiento profundo, agrega tu `OPENAI_API_KEY` en `.env` y reinicia el backend.*"
        )
        return {
            "reply": reply,
            "model": "local-deterministic-fallback",
            "mode": mode,
            "tools_used": [{"tool": "get_portfolio_overview", "args": {}}],
            "live_openai": False,
        }
