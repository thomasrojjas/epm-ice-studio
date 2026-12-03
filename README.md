<p align="center">
  <img src="./logo_epm_ice_studio.png" alt="Logo EPM ICE Studio" width="96" />
</p>

<h1 align="center">EPM ICE Studio</h1>
<p align="center">
  <strong>Inteligencia Energética del Hogar · Índice de Comportamiento Energético (ICE)</strong><br />
  Hackatón Innóvate Grupo EPM 2026 — Ahorro inteligente en casa, respaldo hídrico para el país.
</p>

---

## Resumen de la solución

**EPM ICE Studio** es una plataforma analítica y operativa que transforma **249.450 lecturas horarias de medidores inteligentes (AMI)** y **345 facturas mensuales** de los **22 hogares (`H01`–`H22`)** del reto en decisiones accionables tanto para **Grupo EPM** como para las familias:

- **Perfiles de consumo + Monitoreo No Intrusivo de Cargas (NILM):** segmentación no supervisada con **`KMeans (k=4)`** (`Silhouette = 0,266`, ganador frente a Ward y GMM) y desagregación **NILM coherente al 100%** en 5 usos del hogar (refrigeración/carga base, picos de ducha, motores por reactiva, iluminación/TV nocturna y otros).
- **Salud de pago (Modelo Supervisado sin *data leakage*):** entrenado a nivel **factura-mes sobre 296 registros** usando exclusivamente variables previas al vencimiento (`shift(1)`). **`Random Forest`** alcanzó **`TimeSeries ROC-AUC = 0,7237`** y **`GroupKFold ROC-AUC = 0,6701`**, revelando que el cobro por energía reactiva en exceso eleva el riesgo de mora, mientras el pago digital (PSE) lo reduce.
- **Índice de Comportamiento Energético (ICE 0–100):** puntaje compuesto interpretable en 4 subíndices:
  - **Eficiencia y Carga Base (30%)**
  - **Gestión de Hora Pico 6–9 p.m. (25%)**
  - **Calidad Eléctrica y Reactiva (20%)**
  - **Salud Financiera y Pago (25%)**
  - Robustez validada: correlación **Spearman `0,9904`** frente a pesos iguales y **`0,9644`** frente a pesos por Entropía de Shannon. Promedio de cartera: **64,6 / 100** (rango `32,6` en `H15` a `75,8` en `H08`).
- **Portafolio sugerido + Nuevos negocios EPM:** motor determinístico que evalúa los **6 productos oficiales** (`portafolio.csv`) con porcentaje de afinidad y señales reales del dato, más **2 nuevos negocios** diseñados para estratos 1–3 subsidiados: **`RENUEVA_EPM`** (recambio de refrigeradores/motores financiado en factura vía Crédito Somos) y **`RETO_PICO_AMI`** (incentivos AMI en franja 6–9 p.m.).
- **Estrategia ante el Fenómeno de El Niño:** ahorro verificado en los 22 hogares de **319,6 kWh/mes (9,7%)**, **\$4,81 millones COP/año** para las familias y **4.602 m³/año** de agua preservada. Al escalar al **25% de los 2,4M clientes residenciales de EPM** (600.000 hogares): **104,6 GWh/año**, **125,5 millones de m³ de agua protegidos en embalses** (>50.000 piscinas olímpicas) y **\$131,1 mil millones COP/año** en ahorro familiar.
- **Uso real + Agente Energético Local (`gpt-4.1`):** experiencia ciudadana lista para integrarse en la **App EPM Estamos Ahí**, la **Factura Web** y **EMA en WhatsApp (`302 300 01 15`)**, respaldada por un agente con *function calling* conectado a los datos reales y a una base oficial de normativa colombiana (**CREG 015/2018**, **CREG 174/2021**, **UPME 130/173 kWh**, **Decreto 2236/2023**) y portafolio EPM.

---

## Normalización y auditoría de datos

Durante la carga de nuestra base de datos ([src/etl.py](src/etl.py)), validamos la consistencia contable de `facturas.csv` contra `payment_value` y aplicamos:
1. **Deduplicación contable 1:1 de `concepts`** (`345/345` facturas presentaban el bloque de conceptos repetido 3×; deduplicar asegura coincidencia exacta con el valor real facturado).
2. **Normalización temporal a base mensual (720 h)** para comparar de forma justa hogares con 11–12 meses frente a hogares con 18 meses de historia AMI.
3. **Identificación socioeconómica y eléctrica:** el 100% de los 22 hogares recibe subsidios (estratos 1–3, tope de subsistencia 130 kWh/mes); 19 operan en bifásico ~120V y 3 (`H15`, `H18`, `H20`) en monofásico ~220V.

---

## Estructura del repositorio

```text
├── data/                      # 6 CSV oficiales del reto + base de conocimiento EPM/CREG
├── contexto/                  # Diccionario de datos y material oficial del reto
├── src/                       # Pipeline reproducible de Ciencia de Datos
│   ├── config.py              # Parámetros del sistema eléctrico y factores hídricos
│   ├── etl.py                 # Limpieza, deduplicación y feature store
│   ├── clustering_nilm.py     # NILM coherente al 100% + clustering no supervisado
│   ├── mora_model.py          # Modelo supervisado de mora sin data leakage
│   ├── ice_engine.py          # Cálculo del ICE (0-100) y sensibilidad Spearman
│   ├── recommender_elnino.py  # Motor de portafolio, nuevos negocios y plan El Niño
│   └── run_pipeline.py        # Orquestador completo -> outputs/processed/mvp_bundle.json
├── backend/                   # API local FastAPI + Agente OpenAI con function calling
│   ├── main.py
│   └── agent.py
├── frontend/                  # Aplicación web (Landing + 6 módulos interactivos en React/Vite)
├── outputs/processed/         # Resultados reproducibles (CSV y JSON consolidado)
├── INFORME_PROYECTO.md        # Informe técnico y ejecutivo completo
├── requirements.txt
└── .env.example
```

---

## Ejecución local rápida

### 1. Instalar dependencias de Python y ejecutar el pipeline analítico
```bash
pip install -r requirements.txt
python -m src.run_pipeline
```

### 2. Compilar el frontend (React + Vite + Tailwind + Recharts)
```bash
cd frontend
npm install
npm run build
cd ..
```

### 3. Configurar OpenAI (opcional — el agente incluye modo local de respaldo si no hay clave)
Copia `.env.example` a `.env` y agrega tu clave:
```env
OPENAI_API_KEY=sk-tu-clave-aqui
OPENAI_MODEL=gpt-4.1
```

### 4. Iniciar la aplicación completa en un solo comando
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Abre en tu navegador: **http://127.0.0.1:8000**

---

## Autor

**Mártin Rojas** — Ingeniería en Computación e Informática, Universidad Católica del Norte (UCN).
