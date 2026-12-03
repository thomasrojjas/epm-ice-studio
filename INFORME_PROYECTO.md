# Informe del Proyecto — EPM ICE Studio
**Hackatón Innóvate Grupo EPM 2026 · Índice de Comportamiento Energético (ICE)**

Este documento resume de forma clara y verificable todo lo que construimos: hallazgos reales en los datos, modelos analíticos, diseño del ICE, recomendaciones comerciales, impacto ante el Fenómeno de El Niño y arquitectura del MVP local con Agente IA (`gpt-4.1`).

---

## 1. Resumen Ejecutivo

Construimos **EPM ICE Studio**, una aplicación web local completa que transforma **249.450 lecturas horarias de medidores inteligentes (AMI)** y **345 facturas mensuales** de **22 hogares (`H01`–`H22`)** en decisiones accionables para Grupo EPM y sus clientes:

- **Puntaje ICE promedio:** **64,6 / 100** (rango desde **32,6** en `H15` hasta **75,8** en `H08`).
- **4 arquetipos de consumo** descubiertos con clustering no supervisado (`KMeans k=4`) + **desagregación NILM coherente al 100%** (5 categorías de uso).
- **Predicción de mora** sin fuga de datos (`Random Forest` a nivel factura-mes, **ROC-AUC temporal = 0,724**).
- **Ahorro alcanzable ante El Niño (piloto 22 hogares):** **319,6 kWh/mes (9,7%)**, **$4,81 millones COP/año** en el bolsillo de las familias y **4.602 m³/año** de agua preservada.
- **Escalamiento a EPM (25% de 2,4M clientes residenciales):** **104,6 GWh/año**, **125,5 millones de m³ de agua preservada** (≈ 50.200 piscinas olímpicas) y **$131,1 mil millones COP/año** en alivio tarifario.
- **Agente Energético Local (`gpt-4.1`):** conectado en tiempo real a los datos de los 22 hogares y a una base oficial de productos EPM y regulación colombiana (CREG, UPME, XM).

---

## 2. Auditoría y Limpieza de Datos (Lo que descubrimos antes de modelar)

Revisar los CSV a fondo nos permitió detectar **4 hallazgos clave** que cambian completamente la lectura del negocio:

1. **Conceptos triplicados en `facturas.csv` (`345/345` facturas):**
   Cada factura traía la lista `concepts` repetida exactamente 3 veces (la suma bruta daba 3× `payment_value`). Nuestro pipeline (`src/etl.py`) detecta y deduplica automáticamente estos bloques validando contra el valor real a pagar.
2. **Todos los hogares son subsidiados (Estratos 1–3):**
   Los 22 hogares reciben subsidio en su factura. Bajo la normativa colombiana (UPME Res. 355/2004), el subsidio solo cubre el **consumo de subsistencia (130 kWh/mes en ≥1.000 msnm como Medellín)**; cada kWh adicional paga **tarifa plena**. Esto vuelve muy rentable ayudar a los hogares que consumen 180–230 kWh/mes a acercarse a la franja subsidiada.
3. **Horizontes de medición desiguales:**
   15 hogares tienen ~18 meses (~12.000–13.000 horas) y 7 hogares (`H01, H02, H03, H04, H06, H19, H22`) tienen ~11–12 meses (~8.200–9.200 horas). Por eso **todas las métricas se normalizaron a consumo horario y mensual (720 h)** para comparar de forma justa.
4. **Topología eléctrica y exceso de energía reactiva:**
   19 hogares operan en esquema bifásico (~120V) y 3 (`H15, H18, H20`) en monofásico (~220V). Además, **a los 22 hogares se les ha cobrado energía reactiva en exceso**, señal directa de motores/electrodomésticos viejos o desajustes en redes internas.

**Caso emblemático — Hogar `H15` (ICE 32,6):** Es el **único hogar con paneles solares** (`injec = 917,6 kWh`), pero presenta **85,4% de energía reactiva en exceso** (Factor de Potencia `0,60`), **0% de pagos digitales** y **14 facturas vencidas en mora** (hasta 453 días).

---

## 3. Perfiles de Consumo y Desagregación NILM (No Supervisado)

### Desagregación NILM (Coherente al 100%)
En `src/clustering_nilm.py` descomponemos cada lectura horaria en 5 componentes mutuamente excluyentes cuya suma iguala exactamente el 100% del consumo activo del hogar:

| Categoría NILM | Señal física usada en los datos AMI |
|---|---|
| **1. Nevera y carga base** | Percentil 10 nocturno (1 a.m.–5 a.m.), consumo permanente 24/7. |
| **2. Ducha eléctrica y picos potentes** | Saltos bruscos y cortos de potencia sobre la carga base. |
| **3. Lavadora y otros motores** | Consumo variable en horas con energía reactiva inductiva alta (`reactive_in` / `reactive_ex`). |
| **4. Iluminación y TV nocturna** | Consumo variable restante entre 6 p.m. y 10 p.m. |
| **5. Otros usos diurnos / cocina** | Remanente del resto del día (+ inyección solar aparte en `H15`). |

### Arquetipos descubiertos (`KMeans k=4`)
Comparamos 9 configuraciones (`KMeans`, `Jerárquico Ward` y `GMM` para `k = 3, 4, 5`). **`KMeans (k=4)` ganó en las 3 métricas** (`Silhouette = 0,266`, `Calinski-Harabasz = 9,94`, `Davies-Bouldin = 0,941`):

| Arquetipo | Hogares | Consumo prom. | Rasgo dominante |
|---|---:|---:|---|
| **Intensivo en Motores y Reactiva** | 4 (`H01, H02, H05, H16`) | 99,4 kWh/mes | 58,4% carga base y 15,2% reactiva en exceso (PF 0,86). |
| **Pico Nocturno Concentrado** | 9 (`H03, H04, H06, H07, H10, H11, H12, H13, H17`) | 137,9 kWh/mes | 24,4% del consumo concentrado en 6–9 p.m. |
| **Alto Consumo y Carga Permanente** | 8 (`H08, H09, H14, H18, H19, H20, H21, H22`) | 194,8 kWh/mes | Superan ampliamente el tope de subsistencia (130 kWh). |
| **Prosumidor con Desbalance Reactivo** | 1 (`H15`) | 97,0 kWh/mes | Único con solar, pero 85,4% reactiva en exceso y PF 0,60. |

---

## 4. Salud de Pago — Modelo Supervisado de Mora

En `src/mora_model.py` entrenamos a nivel **factura-mes (296 facturas con historial previo)** usando únicamente variables conocidas **antes** del vencimiento (*lags* con `shift(1)`, cero *data leakage*).

| Modelo | Time ROC-AUC | Time PR-AUC | Group ROC-AUC | Brier Score |
|---|---:|---:|---:|---:|
| **Random Forest (Seleccionado)** | **0,7237** | **0,7261** | **0,6701** | **0,2277** |
| Gradient Boosting | 0,6864 | 0,7092 | 0,5868 | 0,2609 |
| Regresión Logística (L2) | 0,6477 | 0,6625 | 0,5912 | 0,2653 |

---

## 5. Índice de Comportamiento Energético (ICE 0–100)

| Subíndice | Peso | Qué evalúa | Por qué tiene ese peso |
|---|---:|---|---|
| **Eficiencia y Carga Base** | **30%** | Consumo mensual, % carga base y tendencia | Palanca principal de ahorro de kWh y protección hídrica. |
| **Gestión de Hora Pico** | **25%** | % consumo 6–9 p.m., pico/valle y picos cortos | Reduce despacho térmico costoso durante El Niño. |
| **Calidad Eléctrica (Reactiva)** | **20%** | Ratio de reactiva en exceso y factor de potencia | Penaliza sobrecostos CREG 015 y fallas en motores/redes. |
| **Salud Financiera y Pago** | **25%** | Probabilidad de mora, mora vigente y pago PSE | Asegura sostenibilidad comercial y alerta preventiva. |

**Prueba de robustez:** Spearman **0,9904** frente a pesos iguales y **0,9644** frente a pesos por Entropía de Shannon.

---

## 6. Portafolio Sugerido, Nuevos Negocios y Estrategia El Niño

- **Top 3 oficial por hogar:** selecciona entre `EFICIENCIA`, `EPM_A_TU_PUERTA`, `SOLAR_COMUNITARIA`, `PREPAGO`, `SOLAR` y `SOLAR_BATERIAS` usando señales concretas del hogar.
- **2 nuevos negocios propuestos:** `RENUEVA_EPM` (recambio de neveras/motores financiado vía CrediSomos Eco) y `RETO_PICO_AMI` (incentivos AMI en franja 6–9 p.m. durante El Niño).

| Escenario | Hogares | Ahorro Energía / Año | Agua Preservada / Año | Ahorro Familias / Año |
|---|---:|---:|---:|---:|
| **Piloto del reto (22 hogares)** | 22 | 3.835 kWh | 4.602 m³ | $4,81 millones COP |
| **Escala EPM — 10% adopción** | 240.000 | 41,8 GWh | 50,2 M m³ | $52,5 mil M COP |
| **Escala EPM — 25% adopción** | 600.000 | 104,6 GWh | 125,5 M m³ | $131,1 mil M COP |
| **Escala EPM — 50% adopción** | 1.200.000 | 209,2 GWh | 251,0 M m³ | $262,3 mil M COP |

---

## 7. Tabla Maestra de los 22 Hogares

| Hogar | ICE | Banda | Arquetipo | kWh/mes | Reactiva Exc. | Prob. Mora | Producto #1 | Ahorro El Niño |
|---|---:|---|---|---:|---:|---:|---|---:|
| **H08** | 75,8 | Excelente | Alto Consumo y Carga Permanente | 138,6 | 8,9% | 29,6% | `SOLAR_COMUNITARIA` | -10,0 kWh/mes |
| **H01** | 72,5 | Bueno | Intensivo en Motores y Reactiva | 67,7 | 6,5% | 30,9% | `PREPAGO` | -8,3 kWh/mes |
| **H07** | 71,7 | Bueno | Pico Nocturno Concentrado | 110,9 | 9,4% | 21,1% | `SOLAR_COMUNITARIA` | -8,4 kWh/mes |
| **H14** | 70,7 | Bueno | Alto Consumo y Carga Permanente | 189,7 | 3,5% | 17,8% | `EFICIENCIA` | -17,8 kWh/mes |
| **H12** | 69,7 | Bueno | Pico Nocturno Concentrado | 152,2 | 5,3% | 32,1% | `SOLAR_COMUNITARIA` | -8,8 kWh/mes |
| **H17** | 69,6 | Bueno | Pico Nocturno Concentrado | 130,8 | 19,9% | 15,6% | `SOLAR_COMUNITARIA` | -11,8 kWh/mes |
| **H11** | 69,1 | Bueno | Pico Nocturno Concentrado | 139,5 | 9,2% | 17,2% | `SOLAR_COMUNITARIA` | -16,2 kWh/mes |
| **H16** | 69,1 | Bueno | Intensivo en Motores y Reactiva | 117,0 | 8,9% | 42,3% | `SOLAR_COMUNITARIA` | -13,7 kWh/mes |
| **H06** | 69,0 | Bueno | Pico Nocturno Concentrado | 136,2 | 6,6% | 39,0% | `SOLAR_COMUNITARIA` | -10,8 kWh/mes |
| **H05** | 68,1 | Bueno | Intensivo en Motores y Reactiva | 110,2 | 18,5% | 15,4% | `EPM_A_TU_PUERTA` | -15,4 kWh/mes |
| **H03** | 66,9 | Bueno | Pico Nocturno Concentrado | 114,6 | 9,2% | 29,0% | `PREPAGO` | -8,6 kWh/mes |
| **H10** | 66,9 | Bueno | Pico Nocturno Concentrado | 156,5 | 12,5% | 22,1% | `EPM_A_TU_PUERTA` | -13,8 kWh/mes |
| **H18** | 66,0 | Bueno | Alto Consumo y Carga Permanente | 178,1 | 10,5% | 18,3% | `SOLAR_COMUNITARIA` | -13,0 kWh/mes |
| **H13** | 64,6 | Bueno | Pico Nocturno Concentrado | 178,6 | 10,3% | 17,4% | `SOLAR_COMUNITARIA` | -17,8 kWh/mes |
| **H02** | 64,3 | Bueno | Intensivo en Motores y Reactiva | 102,7 | 27,0% | 58,5% | `EPM_A_TU_PUERTA` | -12,2 kWh/mes |
| **H20** | 63,7 | Bueno | Alto Consumo y Carga Permanente | 207,1 | 14,3% | 21,3% | `EFICIENCIA` | -24,4 kWh/mes |
| **H04** | 62,3 | Bueno | Pico Nocturno Concentrado | 121,6 | 33,2% | 23,1% | `EPM_A_TU_PUERTA` | -12,5 kWh/mes |
| **H09** | 62,0 | Bueno | Alto Consumo y Carga Permanente | 196,5 | 17,6% | 28,7% | `EFICIENCIA` | -18,7 kWh/mes |
| **H22** | 60,6 | En observación | Alto Consumo y Carga Permanente | 199,0 | 8,7% | 47,7% | `SOLAR` | -14,7 kWh/mes |
| **H21** | 56,8 | En observación | Alto Consumo y Carga Permanente | 219,2 | 6,4% | 24,8% | `PREPAGO` | -17,9 kWh/mes |
| **H19** | 49,9 | En observación | Alto Consumo y Carga Permanente | 229,8 | 21,8% | 56,9% | `EFICIENCIA` | -32,7 kWh/mes |
| **H15** | 32,6 | Crítico | Prosumidor con Desbalance Reactivo | 97,0 | 85,4% | 81,4% | `EPM_A_TU_PUERTA` | -12,1 kWh/mes |

---

## 8. Arquitectura del MVP Local y Agente IA (`gpt-4.1`)

- **App local (`http://127.0.0.1:8000`):** FastAPI + React/TypeScript/Tailwind/Recharts con 5 pestañas (*Panorama EPM*, *Ficha 360°*, *Simulador El Niño*, *Rigor Técnico*, *Agente IA Local*).
- **Agente Local (`backend/agent.py`):** OpenAI `gpt-4.1` con 5 herramientas en vivo (cartera, detalle de hogar, rankings, simulador El Niño y base de conocimiento oficial `data/knowledge_base_epm.json` con normativa CREG 015/174, UPME 130/173 kWh, Decreto 2236 y tarifas/canales reales de EPM).
