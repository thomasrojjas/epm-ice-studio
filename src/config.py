from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
OUTPUT_DIR = ROOT_DIR / "outputs" / "processed"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# Fecha de corte oficial del reto según Diccionario de Datos
CUTOFF_DATE = "2026-09-14"

# Horarios clave del sistema eléctrico colombiano (EPM / SIN)
PEAK_HOURS = [18, 19, 20, 21]       # 6 p.m. - 9 p.m. (pico residencial)
NIGHT_BASE_HOURS = [1, 2, 3, 4, 5]  # 1 a.m. - 5 a.m. (valle / carga base)
SOLAR_HOURS = [9, 10, 11, 12, 13, 14, 15]
DAY_HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]

# Conversión hidroeléctrica de referencia (Colombia / SIN - El Niño)
# En centrales de alto salto (como las del sistema EPM en Antioquia), ~1 kWh requiere ~1.0 a 1.5 m3 de agua embalsada
# Usamos 1.2 m3/kWh como estimación conservadora y transparente para impacto hídrico.
WATER_M3_PER_KWH = 1.2
# Factor de emisión margen / respaldo térmico desplazado en El Niño (kg CO2 / kWh)
CO2_KG_PER_KWH_EL_NINO = 0.35
# Base residencial de referencia para proyección escalable EPM (clientes regulados residenciales)
EPM_RESIDENTIAL_SCALE_CLIENTS = 2_400_000
