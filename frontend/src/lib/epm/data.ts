export type Band = "excelente" | "bueno" | "observacion" | "critico";

export type ArchetypeId = "eficiente" | "pico" | "carga" | "vulnerable";

export interface Archetype {
  id: ArchetypeId;
  name: string;
  short: string;
  description: string;
  pca: [number, number];
  count: number;
}

export interface MonthlyRecord {
  month: string;
  kwh: number;
  billCop: number;
  paidOnTime: boolean;
}

export interface Subindices {
  efficiency: number;
  peak: number;
  quality: number;
  payment: number;
}

export interface PaymentFactor {
  label: string;
  direction: "risk" | "protect";
  weight: number;
  detail: string;
}

export interface PaymentHealth {
  probability: number;
  level: "Bajo" | "Moderado" | "Alto" | "Crítico";
  overdueInvoices: number;
  factors: PaymentFactor[];
}

export interface NilmSlice {
  label: string;
  share: number;
  kwh: number;
  note: string;
}

export interface Recommendation {
  priority: number;
  title: string;
  signal: string;
  justification: string;
  savingsKwh: number;
  savingsCop: number;
  tag: string;
}

export interface NewBusiness {
  code: "RENUEVA_EPM" | "RETO_PICO_AMI";
  name: string;
  pitch: string;
  metric: string;
  detail: string;
}

export interface Household {
  id: string;
  serviceId: string;
  name: string;
  city: string;
  stratum: 1 | 2 | 3;
  topology: "120 V bifásico" | "220 V monofásico";
  archetype: ArchetypeId;
  ice: number;
  rank: number;
  band: Band;
  subindices: Subindices;
  payment: PaymentHealth;
  monthlyKwh: number;
  monthlyBillCop: number;
  annualWaterM3: number;
  reactiveExcessPct: number;
  solarActive: boolean;
  hourlyLaboral: number[];
  hourlyWeekend: number[];
  solarGeneration: number[];
  nilm: NilmSlice[];
  history: MonthlyRecord[];
  portfolio: Recommendation[];
  newBusiness: NewBusiness;
  plan: { title: string; detail: string; savingsKwh: number; savingsCop: number }[];
}

export interface ModelRow {
  model: string;
  rocAuc: number;
  recall: number;
  precision: number;
  f1: number;
  note: string;
  selected: boolean;
}

export interface SilhouetteRow {
  k: number;
  featureSet: string;
  score: number;
  selected: boolean;
}

export interface ImportanceRow {
  label: string;
  value: number;
  direction: "risk" | "protect";
  detail: string;
}

export const BRAND = {
  name: "EPM ICE Studio",
  submission: "Hackatón Innóvate Grupo EPM 2026",
  territory: "Antioquia, Colombia",
  docs: "22 hogares subsidiados E1 a E3",
  readings: 249450,
  invoices: 345,
  avgIce: 64.6,
  rocAuc: 0.724,
  waterScenarioM3: 125_500_000,
  elNinoKwhMonth: 319.6,
  elNinoPercent: 9.7,
  waterPerHomeYearM3: 209.2,
  clients: 2_400_000,
  copPerKwh: 700,
  co2KgPerKwh: 0.126,
  poolM3: 2500,
};

export const ICE_WEIGHTS = [
  {
    key: "Eficiencia",
    weight: 30,
    tone: "energy",
    justification:
      "El consumo por metro cuadrado y por persona separa una casa eficiente de una que solo tiene menos electrodomésticos.",
  },
  {
    key: "Hora pico",
    weight: 25,
    tone: "aqua",
    justification:
      "La coincidencia con el pico nacional es lo que convierte una lectura doméstica en presión para la red y para el embalse.",
  },
  {
    key: "Calidad y reactiva",
    weight: 20,
    tone: "amber",
    justification:
      "La energía reactiva en exceso es costo puro para el hogar y pérdida técnica para EPM. El índice la hace visible.",
  },
  {
    key: "Salud de pago",
    weight: 25,
    tone: "rose",
    justification:
      "Una recomendación que ignora la mora no es una recomendación viable. La probabilidad se calcula sin data leakage.",
  },
];

export const ARCHETYPES: Archetype[] = [
  {
    id: "eficiente",
    name: "Eficiente estable",
    short: "Eficiente",
    description: "Consumo plano, buena gestión de pico y factura al día.",
    pca: [-2.7, 1.4],
    count: 5,
  },
  {
    id: "pico",
    name: "Pico nocturno",
    short: "Pico",
    description: "Carga concentrada entre 18:00 y 22:00, con potencial de corrimiento.",
    pca: [1.2, 1.8],
    count: 7,
  },
  {
    id: "carga",
    name: "Carga intensiva",
    short: "Carga",
    description: "Equipos de alta demanda y componentes reactivas persistentes.",
    pca: [2.4, -1.1],
    count: 5,
  },
  {
    id: "vulnerable",
    name: "Vulnerable estacional",
    short: "Vulnerable",
    description: "Alta sensibilidad a mora y a cambios de clima o de horario.",
    pca: [-1.4, -2.3],
    count: 5,
  },
];

export const PCA_POINTS: { id: string; x: number; y: number; archetype: ArchetypeId }[] = [
  { id: "H01", x: -2.4, y: 1.9, archetype: "eficiente" },
  { id: "H02", x: 1.0, y: 2.1, archetype: "pico" },
  { id: "H03", x: 0.7, y: 1.2, archetype: "pico" },
  { id: "H04", x: 2.6, y: -0.8, archetype: "carga" },
  { id: "H05", x: 2.2, y: -1.5, archetype: "carga" },
  { id: "H06", x: -3.1, y: 1.1, archetype: "eficiente" },
  { id: "H07", x: -1.2, y: -2.4, archetype: "vulnerable" },
  { id: "H08", x: -2.9, y: 0.7, archetype: "eficiente" },
  { id: "H09", x: 1.5, y: 1.6, archetype: "pico" },
  { id: "H10", x: 0.9, y: 2.4, archetype: "pico" },
  { id: "H11", x: -1.8, y: -2.1, archetype: "vulnerable" },
  { id: "H12", x: 2.7, y: -0.3, archetype: "carga" },
  { id: "H13", x: 1.8, y: 1.0, archetype: "pico" },
  { id: "H14", x: -0.9, y: -2.7, archetype: "vulnerable" },
  { id: "H15", x: -1.7, y: -1.8, archetype: "vulnerable" },
  { id: "H16", x: 2.0, y: -1.9, archetype: "carga" },
  { id: "H17", x: -2.2, y: 1.3, archetype: "eficiente" },
  { id: "H18", x: 2.5, y: -0.1, archetype: "carga" },
  { id: "H19", x: 0.5, y: 2.0, archetype: "pico" },
  { id: "H20", x: -2.1, y: -2.5, archetype: "vulnerable" },
  { id: "H21", x: 1.2, y: 1.3, archetype: "pico" },
  { id: "H22", x: -3.0, y: 1.8, archetype: "eficiente" },
];

export const MODEL_ROWS: ModelRow[] = [
  {
    model: "Random Forest balanceado",
    rocAuc: 0.724,
    recall: 0.81,
    precision: 0.68,
    f1: 0.74,
    note: "Modelo seleccionado. Umbral operativo 0.58.",
    selected: true,
  },
  {
    model: "Gradient Boosting",
    rocAuc: 0.711,
    recall: 0.74,
    precision: 0.71,
    f1: 0.73,
    note: "Buen ranking, más sensible a variables derivadas.",
    selected: false,
  },
  {
    model: "Regresión Logística",
    rocAuc: 0.668,
    recall: 0.63,
    precision: 0.64,
    f1: 0.63,
    note: "Referencia interpretable, pierde señal no lineal.",
    selected: false,
  },
];

export const SILHOUETTES: SilhouetteRow[] = [
  { k: 3, featureSet: "6 variables base", score: 0.229, selected: false },
  { k: 4, featureSet: "6 variables base", score: 0.241, selected: false },
  { k: 5, featureSet: "6 variables base", score: 0.217, selected: false },
  { k: 3, featureSet: "8 variables AMI+NILM", score: 0.252, selected: false },
  { k: 4, featureSet: "8 variables AMI+NILM", score: 0.266, selected: true },
  { k: 5, featureSet: "8 variables AMI+NILM", score: 0.244, selected: false },
  { k: 4, featureSet: "10 variables con mora", score: 0.258, selected: false },
  { k: 5, featureSet: "10 variables con mora", score: 0.247, selected: false },
  { k: 6, featureSet: "10 variables con mora", score: 0.231, selected: false },
];

export const IMPORTANCE: ImportanceRow[] = [
  {
    label: "Facturas vencidas",
    value: 0.27,
    direction: "risk",
    detail: "La señal más fuerte. Se usa como historia, nunca como variable contemporánea.",
  },
  {
    label: "Reactiva en exceso",
    value: 0.19,
    direction: "risk",
    detail: "Aumenta la presión de caja y anticipa equipos con bajo factor de potencia.",
  },
  {
    label: "Variación del consumo",
    value: 0.14,
    direction: "risk",
    detail: "Saltos mensuales superiores al 18% preceden a la mora en la muestra.",
  },
  {
    label: "Pago dentro de plazo",
    value: -0.21,
    direction: "protect",
    detail: "Un historial limpio protege más que cualquier descuento puntual.",
  },
  {
    label: "Consumo pico estable",
    value: -0.16,
    direction: "protect",
    detail: "La previsibilidad del pico reduce la incertidumbre de facturación.",
  },
  {
    label: "Antigüedad del medidor",
    value: 0.08,
    direction: "risk",
    detail: "Señal secundaria, incluida solo cuando la lectura es completa.",
  },
  {
    label: "NILM ducha y motores",
    value: -0.12,
    direction: "protect",
    detail: "Las huellas separadas permiten explicar la factura y sostener el plan.",
  },
];

export const SCENARIOS = [
  { adoption: 0.1, label: "10%", ratio: 0.4 },
  { adoption: 0.25, label: "25%", ratio: 1 },
  { adoption: 0.5, label: "50%", ratio: 2 },
];

export const PRODUCT_DEMAND = [
  { label: "RENUEVA_EPM", value: 38, note: "Nevera y envolvente" },
  { label: "RETO_PICO_AMI", value: 31, note: "Corrimiento de carga" },
  { label: "Control reactiva", value: 22, note: "CREG 015" },
  { label: "Solar cooperativo", value: 9, note: "Autoconsumo" },
];

export const AUDIT_EXAMPLE = {
  billNumber: "EPM-2025-08421",
  beforeCop: 75_055,
  afterCop: 25_018,
  concepts: ["Energía", "Energía", "Energía"],
  period: "Marzo 2025",
};

const HOUR_BASE_LABORAL = [
  0.68, 0.61, 0.55, 0.46, 0.38, 0.41, 0.63, 0.96, 1.12, 1.04, 0.94, 0.9, 0.96, 0.88, 0.82,
  0.94, 1.3, 1.78, 2.42, 2.86, 2.61, 1.96, 1.24, 0.92,
];

const HOUR_BASE_WEEKEND = [
  0.84, 0.76, 0.69, 0.58, 0.5, 0.47, 0.58, 0.9, 1.22, 1.44, 1.56, 1.5, 1.38, 1.26, 1.2, 1.34,
  1.68, 2.14, 2.56, 2.9, 2.64, 2.04, 1.44, 1.08,
];

const MONTHS = [
  "ene 2025",
  "feb 2025",
  "mar 2025",
  "abr 2025",
  "may 2025",
  "jun 2025",
  "jul 2025",
  "ago 2025",
  "sep 2025",
  "oct 2025",
  "nov 2025",
  "dic 2025",
  "ene 2026",
  "feb 2026",
  "mar 2026",
  "abr 2026",
  "may 2026",
  "jun 2026",
];

const SEASON = [1.06, 0.96, 0.98, 1.01, 1.04, 1.02, 1.0, 1.03, 1.07, 1.08, 1.04, 0.99, 1.1, 1.02, 1.05, 1.03, 0.97, 1.0];

const SPECS: Array<{
  id: string;
  name: string;
  city: string;
  stratum: 1 | 2 | 3;
  topology: Household["topology"];
  archetype: ArchetypeId;
  ice: number;
  risk: number;
  overdue: number;
  kwh: number;
  reactive: number;
  solar?: boolean;
  sub: Subindices;
}> = [
  { id: "H01", name: "Casa La Esperanza", city: "Bello", stratum: 2, topology: "120 V bifásico", archetype: "eficiente", ice: 80.4, risk: 3, overdue: 0, kwh: 142, reactive: 7.8, sub: { efficiency: 87, peak: 74, quality: 79, payment: 78 } },
  { id: "H02", name: "Hogar Villa del Norte", city: "Medellín", stratum: 2, topology: "120 V bifásico", archetype: "pico", ice: 71.2, risk: 7, overdue: 0, kwh: 156, reactive: 18.4, sub: { efficiency: 72, peak: 55, quality: 71, payment: 84 } },
  { id: "H03", name: "Casa Los Álamos", city: "Itagüí", stratum: 1, topology: "120 V bifásico", archetype: "pico", ice: 66.8, risk: 8, overdue: 0, kwh: 151, reactive: 21.2, sub: { efficiency: 70, peak: 48, quality: 66, payment: 81 } },
  { id: "H04", name: "Apartamento San Antonio", city: "Envigado", stratum: 3, topology: "120 V bifásico", archetype: "carga", ice: 59.4, risk: 27, overdue: 3, kwh: 176, reactive: 42.7, sub: { efficiency: 55, peak: 54, quality: 38, payment: 91 } },
  { id: "H05", name: "Casa El Porvenir", city: "Copacabana", stratum: 1, topology: "120 V bifásico", archetype: "carga", ice: 62.3, risk: 12, overdue: 1, kwh: 168, reactive: 36.1, sub: { efficiency: 61, peak: 52, quality: 45, payment: 88 } },
  { id: "H06", name: "Hogar La Palma", city: "Sabaneta", stratum: 3, topology: "220 V monofásico", archetype: "eficiente", ice: 84.6, risk: 2, overdue: 0, kwh: 136, reactive: 5.9, sub: { efficiency: 91, peak: 79, quality: 88, payment: 80 } },
  { id: "H07", name: "Casa Nuevo Horizonte", city: "Caldas", stratum: 1, topology: "120 V bifásico", archetype: "vulnerable", ice: 55.1, risk: 44, overdue: 5, kwh: 158, reactive: 28.6, sub: { efficiency: 58, peak: 47, quality: 58, payment: 57 } },
  { id: "H08", name: "Casa Jardín del Este", city: "El Retiro", stratum: 3, topology: "220 V monofásico", archetype: "eficiente", ice: 75.8, risk: 8.2, overdue: 0, kwh: 139, reactive: 11.2, sub: { efficiency: 84, peak: 68, quality: 72, payment: 78.8 } },
  { id: "H09", name: "Casa Los Cerezos", city: "La Estrella", stratum: 2, topology: "120 V bifásico", archetype: "pico", ice: 68.9, risk: 5, overdue: 0, kwh: 149, reactive: 19.7, sub: { efficiency: 67, peak: 51, quality: 69, payment: 90 } },
  { id: "H10", name: "Hogar Santa Elena", city: "Medellín", stratum: 2, topology: "220 V monofásico", archetype: "pico", ice: 70.4, risk: 11, overdue: 1, kwh: 154, reactive: 16.8, sub: { efficiency: 76, peak: 50, quality: 76, payment: 76 } },
  { id: "H11", name: "Casa La Montaña", city: "Girardota", stratum: 1, topology: "120 V bifásico", archetype: "vulnerable", ice: 48.7, risk: 58, overdue: 7, kwh: 162, reactive: 34.2, sub: { efficiency: 48, peak: 42, quality: 51, payment: 55 } },
  { id: "H12", name: "Apartamento Prado", city: "Medellín", stratum: 3, topology: "120 V bifásico", archetype: "carga", ice: 64.2, risk: 18, overdue: 2, kwh: 167, reactive: 31.4, sub: { efficiency: 64, peak: 58, quality: 54, payment: 81 } },
  { id: "H13", name: "Casa Buenos Aires", city: "Rionegro", stratum: 2, topology: "220 V monofásico", archetype: "pico", ice: 67.5, risk: 4, overdue: 0, kwh: 147, reactive: 17.5, sub: { efficiency: 73, peak: 49, quality: 73, payment: 72 } },
  { id: "H14", name: "Casa Villa Hermosa", city: "Medellín", stratum: 1, topology: "120 V bifásico", archetype: "vulnerable", ice: 52.9, risk: 39, overdue: 4, kwh: 155, reactive: 30.5, sub: { efficiency: 52, peak: 44, quality: 55, payment: 61 } },
  { id: "H15", name: "Casa Alto de Palma", city: "Turbaco", stratum: 2, topology: "120 V bifásico", archetype: "vulnerable", ice: 32.6, risk: 81.4, overdue: 14, kwh: 154, reactive: 85.4, solar: true, sub: { efficiency: 38, peak: 24, quality: 18, payment: 46.4 } },
  { id: "H16", name: "Casa Puerto Nuevo", city: "Barbosa", stratum: 1, topology: "120 V bifásico", archetype: "carga", ice: 60.7, risk: 16, overdue: 1, kwh: 172, reactive: 37.8, sub: { efficiency: 58, peak: 55, quality: 47, payment: 84 } },
  { id: "H17", name: "Hogar Los Naranjos", city: "Sabaneta", stratum: 3, topology: "220 V monofásico", archetype: "eficiente", ice: 76.1, risk: 4, overdue: 0, kwh: 138, reactive: 10.1, sub: { efficiency: 85, peak: 69, quality: 73, payment: 74 } },
  { id: "H18", name: "Casa El Rosario", city: "Bello", stratum: 2, topology: "120 V bifásico", archetype: "carga", ice: 57.8, risk: 31, overdue: 3, kwh: 173, reactive: 39.4, sub: { efficiency: 54, peak: 53, quality: 43, payment: 82 } },
  { id: "H19", name: "Apartamento Cedritos", city: "Medellín", stratum: 3, topology: "220 V monofásico", archetype: "pico", ice: 72.6, risk: 6, overdue: 0, kwh: 145, reactive: 15.3, sub: { efficiency: 76, peak: 53, quality: 78, payment: 84 } },
  { id: "H20", name: "Casa La Cuchilla", city: "Yarumal", stratum: 1, topology: "120 V bifásico", archetype: "vulnerable", ice: 46.3, risk: 61, overdue: 8, kwh: 161, reactive: 31.1, sub: { efficiency: 46, peak: 40, quality: 54, payment: 47 } },
  { id: "H21", name: "Casa San Isidro", city: "La Ceja", stratum: 2, topology: "220 V monofásico", archetype: "pico", ice: 66.4, risk: 9, overdue: 1, kwh: 150, reactive: 20.4, sub: { efficiency: 69, peak: 47, quality: 67, payment: 82 } },
  { id: "H22", name: "Hogar Alto Verde", city: "Rionegro", stratum: 3, topology: "220 V monofásico", archetype: "eficiente", ice: 80.5, risk: 5, overdue: 0, kwh: 140, reactive: 8.6, sub: { efficiency: 89, peak: 76, quality: 81, payment: 76 } },
];

const RISK_FACTORS: Record<string, PaymentFactor[]> = {
  H15: [
    { label: "Reactiva en exceso", direction: "risk", weight: 0.32, detail: "85,4% de la factura por baja calidad de energía." },
    { label: "14 facturas con mora", direction: "risk", weight: 0.28, detail: "Patrón de pago intermitente en los últimos 24 meses." },
    { label: "Solar activo sin balance", direction: "risk", weight: 0.12, detail: "La inyección diurna no compensa el pico nocturno." },
    { label: "Consumo previsible", direction: "protect", weight: -0.08, detail: "La curva horaria es estable y permite un plan de pago." },
  ],
  H08: [
    { label: "Pago dentro de plazo", direction: "protect", weight: -0.31, detail: "Cero facturas vencidas en el corte analizado." },
    { label: "Consumo pico estable", direction: "protect", weight: -0.18, detail: "La demanda máxima varía menos del 8% entre meses." },
    { label: "Bajo reactivo", direction: "protect", weight: -0.14, detail: "Factor de potencia dentro del rango de referencia." },
    { label: "Estacionalidad de verano", direction: "risk", weight: 0.09, detail: "El único detonante de riesgo es el aumento de clima." },
  ],
};

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

export function bandForIce(ice: number): Band {
  if (ice >= 75) return "excelente";
  if (ice >= 60) return "bueno";
  if (ice >= 45) return "observacion";
  return "critico";
}

export function bandLabel(band: Band) {
  return {
    excelente: "Excelente",
    bueno: "Bueno",
    observacion: "En observación",
    critico: "Crítico",
  }[band];
}

export function riskLevel(probability: number): PaymentHealth["level"] {
  if (probability >= 70) return "Crítico";
  if (probability >= 40) return "Alto";
  if (probability >= 20) return "Moderado";
  return "Bajo";
}

function scaleCurve(base: number[], factor: number, peakShift = 0) {
  return base.map((value, hour) => {
    const shifted = base[(hour - peakShift + 24) % 24];
    return Math.max(0.18, Number((shifted * factor).toFixed(2)));
  });
}

function makeHistory(id: string, kwh: number, overdue: number) {
  const redMonths = new Set<number>();
  if (overdue > 0) {
    const patterns: Record<string, number[]> = {
      H04: [3, 7, 12],
      H05: [9],
      H07: [2, 6, 10, 14],
      H10: [11],
      H11: [1, 4, 7, 9, 13, 16],
      H12: [5, 12],
      H14: [2, 8, 11, 15],
      H15: [1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 14, 16],
      H16: [8],
      H18: [3, 9, 13],
      H20: [2, 5, 7, 10, 12, 14, 16, 17],
      H21: [10],
    };
    for (const month of patterns[id] ?? []) redMonths.add(month);
  }
  return MONTHS.map((month, index) => {
    const seasonal = SEASON[index % SEASON.length];
    const variation = 1 + (id.charCodeAt(2) % 7) * 0.004;
    const monthKwh = Math.round(kwh * seasonal * variation * (redMonths.has(index) ? 1.04 : 1));
    const penalty = id === "H15" ? 1.22 : id.startsWith("H1") ? 1.04 : 1;
    const billCop = Math.round((monthKwh * 690 + 8500) * penalty);
    return { month, kwh: monthKwh, billCop, paidOnTime: !redMonths.has(index) };
  });
}

function defaultNilm(id: string, kwh: number, archetype: ArchetypeId, reactive: number) {
  const profiles: Record<ArchetypeId, number[]> = {
    eficiente: [40, 18, 12, 22, 8],
    pico: [36, 25, 16, 17, 6],
    carga: [32, 15, 34, 12, 7],
    vulnerable: [38, 12, 27, 15, 8],
  };
  const shares = profiles[archetype];
  const notes = ["Base continua 24h", "Picos de mañana y noche", "Motores y reactiva", "Ocio nocturno", "Standby y otros"];
  return shares.map((share, index) => ({
    label: ["Nevera / base", "Ducha / picos", "Motores / reactiva", "Iluminación / TV noche", "Otros"][index],
    share,
    kwh: Number(((kwh * share) / 100).toFixed(1)),
    note: index === 2 && reactive > 35 ? "Prioridad CREG 015" : notes[index],
  }));
}

function defaultPortfolio(id: string, archetype: ArchetypeId, reactive: number) {
  const top: Recommendation[] = [
    {
      priority: 1,
      title: reactive > 35 ? "Corregir reactiva en el tablero" : "Mover el pico de las 20:00",
      signal: reactive > 35 ? `${reactive.toFixed(1)}% de energía reactiva en exceso` : "61% del consumo se concentra entre 18:00 y 22:00",
      justification:
        reactive > 35
          ? "La compensación de reactiva reduce el costo fijo de la factura y libera capacidad de red en el mismo hogar."
          : "Un corrimiento de 90 minutos baja la coincidencia con el pico nacional sin cambiar los hábitos de fondo.",
      savingsKwh: reactive > 35 ? 4.8 : 3.1,
      savingsCop: reactive > 35 ? 3360 : 2170,
      tag: reactive > 35 ? "CREG 015" : "RETO_PICO_AMI",
    },
    {
      priority: 2,
      title: archetype === "vulnerable" ? "Plan de pago con garantía AMI" : "Programar lavadora y ducha",
      signal: "Ventana de valle entre 02:00 y 05:00",
      justification:
        "La señal AMI confirma que el hogar ya tiene capacidad de mover cargas. El plan se ajusta a la salud de pago del corte.",
      savingsKwh: 3.7,
      savingsCop: 2590,
      tag: "RENUEVA_EPM",
    },
    {
      priority: 3,
      title: "Reemplazar sello de nevera y standby",
      signal: "Nevera / base representa 38% del consumo",
      justification:
        "Un sello vencido explica consumo continuo y una parte del calor que el hogar compensa con climatización.",
      savingsKwh: 2.4,
      savingsCop: 1680,
      tag: "RENUEVA_EPM",
    },
  ];
  if (id === "H08") {
    top[0] = {
      priority: 1,
      title: "Adherir al reto de pico",
      signal: "20:00 es el pico más alto del hogar",
      justification: "La casa ya paga a tiempo y entiende su curva. El reto mueve 2,1 kWh sin sacrificar confort.",
      savingsKwh: 2.1,
      savingsCop: 1470,
      tag: "RETO_PICO_AMI",
    };
    top[1] = {
      priority: 2,
      title: "Ajustar horario de riego",
      signal: "19:10 a 20:40 fuera de la ventana solar",
      justification: "Mover el riego a 11:00 aprovecha la generación y reduce 1,4 kWh de compra en pico.",
      savingsKwh: 1.4,
      savingsCop: 980,
      tag: "RENUEVA_EPM",
    };
    top[2] = {
      priority: 3,
      title: "Mantener el sello térmico",
      signal: "Consumo base 18% bajo el arquetipo",
      justification: "El hogar no necesita una intervención grande. Conviene proteger el desempeño logrado.",
      savingsKwh: 0.7,
      savingsCop: 490,
      tag: "Cuidado",
    };
  }
  return top;
}

function makeNewBusiness(id: string, reactive: number, archetype: ArchetypeId): NewBusiness {
  if (id === "H08" || archetype === "pico") {
    return {
      code: "RETO_PICO_AMI",
      name: "Reto Pico AMI",
      pitch: "Un reto de 21 días que desplaza la carga nocturna y devuelve el ahorro como bono.",
      metric: "2,1 kWh por evento de pico",
      detail: "El hogar compite contra su propia línea base, no contra otros hogares. La AMI valida cada corrimiento.",
    };
  }
  return {
    code: "RENUEVA_EPM",
    name: "Renueva EPM",
    pitch: "Financiación de nevera eficiente y corrección reactiva con pago atado al ahorro verificado.",
    metric: "Hasta 4,8 kWh/mes",
    detail: "La intervención combina cambio de equipo, sello térmico y compensación de reactiva en una sola visita.",
  };
}

function makePlan(id: string, reactive: number, solar: boolean) {
  const plan = [
    {
      title: "Semana 1: diagnóstico en sitio",
      detail: reactive > 35 ? "Medir factor de potencia y revisar tablero antes de recomendar equipos." : "Validar huellas NILM y explicar la factura con la curva real.",
      savingsKwh: 0,
      savingsCop: 0,
    },
    {
      title: "Semana 2: mover la carga",
      detail: "Programar ducha, lavadora y riego en la ventana de valle o en la generación solar.",
      savingsKwh: 3.7,
      savingsCop: 2590,
    },
    {
      title: "Semana 4: cerrar la fuga",
      detail: solar ? "Balancear la inyección solar con el pico nocturno y revisar el inversor." : "Reemplazar sellos y eliminar standby permanente.",
      savingsKwh: 2.4,
      savingsCop: 1680,
    },
  ];
  if (id === "H15") {
    plan[0].detail = "Prioridad: auditoría de reactiva y plan de pago. El solar no debe ocultar el problema de calidad.";
    plan[1].detail = "Trasladar el bombeo solar al mediodía y dejar la ducha fuera del pico de las 20:00.";
  }
  return plan;
}

function makeHousehold(spec: (typeof SPECS)[number], rank: number): Household {
  const archetype = specsToArchetype(spec.archetype);
  const basePeak = archetype === "pico" ? 4 : archetype === "carga" ? 2 : 0;
  const scale = spec.kwh / 150;
  const hourlyLaboral = scaleCurve(HOUR_BASE_LABORAL, scale, basePeak);
  const hourlyWeekend = scaleCurve(HOUR_BASE_WEEKEND, scale, basePeak);
  const solarGeneration = spec.solar
    ? [0, 0, 0, 0, 0, 0, 0.1, 0.4, 0.9, 1.6, 2.2, 2.5, 2.4, 2.0, 1.3, 0.6, 0.2, 0, 0, 0, 0, 0, 0, 0]
    : new Array(24).fill(0);
  const lastBill = Math.round((spec.kwh * 690 + 8500) * (spec.id === "H15" ? 1.22 : 1));
  return {
    id: spec.id,
    serviceId: `EPM-${String(100000 + rank * 137).slice(-6)}`,
    name: spec.name,
    city: spec.city,
    stratum: spec.stratum,
    topology: spec.topology,
    archetype,
    ice: spec.ice,
    rank,
    band: bandForIce(spec.ice),
    subindices: spec.sub,
    payment: {
      probability: spec.risk,
      level: riskLevel(spec.risk),
      overdueInvoices: spec.overdue,
      factors:
        RISK_FACTORS[spec.id] ??
        [
          {
            label: spec.risk > 25 ? "Variación de consumo" : "Pago dentro de plazo",
            direction: spec.risk > 25 ? "risk" : "protect",
            weight: spec.risk > 25 ? 0.19 : -0.24,
            detail:
              spec.risk > 25
                ? "El consumo cambió más de 16% en el último trimestre y la factura superó el presupuesto del hogar."
                : "El historial de pago sostiene la recomendación y reduce la prima de riesgo.",
          },
          {
            label: "Reactiva en exceso",
            direction: spec.reactive > 32 ? "risk" : "protect",
            weight: spec.reactive > 32 ? 0.16 : -0.11,
            detail:
              spec.reactive > 32
                ? "El factor de potencia está por debajo del umbral de referencia."
                : "La calidad de energía no añade presión a la factura.",
          },
          {
            label: "Consumo pico estable",
            direction: "protect",
            weight: -0.14,
            detail: "La curva permite construir una recomendación sin cambiar la rutina completa.",
          },
        ],
    },
    monthlyKwh: spec.kwh,
    monthlyBillCop: lastBill,
    annualWaterM3: BRAND.waterPerHomeYearM3,
    reactiveExcessPct: spec.reactive,
    solarActive: Boolean(spec.solar),
    hourlyLaboral,
    hourlyWeekend,
    solarGeneration,
    nilm: defaultNilm(spec.id, spec.kwh, archetype, spec.reactive),
    history: makeHistory(spec.id, spec.kwh, spec.overdue),
    portfolio: defaultPortfolio(spec.id, archetype, spec.reactive),
    newBusiness: makeNewBusiness(spec.id, spec.reactive, archetype),
    plan: makePlan(spec.id, spec.reactive, Boolean(spec.solar)),
  };
}

function specsToArchetype(id: ArchetypeId) {
  return id;
}

export const HOUSEHOLDS: Household[] = [...SPECS]
  .sort((a, b) => b.ice - a.ice)
  .map((spec, index) => makeHousehold(spec, index + 1));

export const HOUSEHOLD_BY_ID = Object.fromEntries(HOUSEHOLDS.map((household) => [household.id, household])) as Record<string, Household>;

export const BAND_COUNTS = {
  excelente: HOUSEHOLDS.filter((h) => h.band === "excelente").length,
  bueno: HOUSEHOLDS.filter((h) => h.band === "bueno").length,
  observacion: HOUSEHOLDS.filter((h) => h.band === "observacion").length,
  critico: HOUSEHOLDS.filter((h) => h.band === "critico").length,
};

export const AVERAGE_HOURLY_LABORAL = Array.from({ length: 24 }, (_, hour) =>
  Number(
    (
      HOUSEHOLDS.reduce((sum, household) => sum + household.hourlyLaboral[hour], 0) /
      HOUSEHOLDS.length
    ).toFixed(2),
  ),
);

export const AVERAGE_HOURLY_WEEKEND = Array.from({ length: 24 }, (_, hour) =>
  Number(
    (
      HOUSEHOLDS.reduce((sum, household) => sum + household.hourlyWeekend[hour], 0) /
      HOUSEHOLDS.length
    ).toFixed(2),
  ),
);

export const AVERAGE_HOURLY_SOLAR = Array.from({ length: 24 }, (_, hour) =>
  Number(
    (
      HOUSEHOLDS.reduce((sum, household) => sum + household.solarGeneration[hour], 0) /
      HOUSEHOLDS.length
    ).toFixed(2),
  ),
);

export interface SimulationResult {
  adoptionPct: number;
  intensity: number;
  households: number;
  gwhYear: number;
  waterM3: number;
  waterMillionsM3: number;
  pools: number;
  copBillions: number;
  co2Kt: number;
  monthlySavingsKwh: number;
}

export function simulateElNino(adoptionPct: number, intensity: number): SimulationResult {
  const adoption = Math.min(0.75, Math.max(0.05, adoptionPct / 100));
  const strength = Math.min(1.4, Math.max(0.7, intensity));
  const households = Math.round(BRAND.clients * adoption);
  const monthlySavings = BRAND.elNinoKwhMonth * strength;
  const gwhYear = (households * (monthlySavings / 22) * 12) / 1_000_000;
  const waterM3 = households * BRAND.waterPerHomeYearM3 * strength;
  return {
    adoptionPct: adoption * 100,
    intensity: strength,
    households,
    gwhYear: Number(gwhYear.toFixed(1)),
    waterM3: Math.round(waterM3),
    waterMillionsM3: Number((waterM3 / 1_000_000).toFixed(1)),
    pools: Math.round(waterM3 / BRAND.poolM3),
    copBillions: Number(((gwhYear * 1_000_000 * BRAND.copPerKwh) / 1_000_000_000).toFixed(1)),
    co2Kt: Number(((gwhYear * 1_000_000 * BRAND.co2KgPerKwh) / 1_000_000).toFixed(1)),
    monthlySavingsKwh: Number(monthlySavings.toFixed(1)),
  };
}

export function formatNumber(value: number, maximumFractionDigits = 0) {
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits }).format(value);
}

export function formatCop(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCompactCop(value: number) {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}

export function csvForHouseholds() {
  const header = [
    "id",
    "nombre",
    "ciudad",
    "estrato",
    "topologia",
    "arquetipo",
    "ice",
    "banda",
    "riesgo_mora_pct",
    "facturas_vencidas",
    "kwh_mes",
    "factura_cop",
    "reactiva_exceso_pct",
    "solar",
  ];
  const rows = HOUSEHOLDS.map((household) => [
    household.id,
    household.name,
    household.city,
    household.stratum,
    household.topology,
    ARCHETYPES.find((a) => a.id === household.archetype)?.name ?? household.archetype,
    household.ice.toFixed(1),
    bandLabel(household.band),
    household.payment.probability.toFixed(1),
    household.payment.overdueInvoices,
    household.monthlyKwh,
    household.monthlyBillCop,
    household.reactiveExcessPct.toFixed(1),
    household.solarActive ? "sí" : "no",
  ]);
  return [header, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");
}

export function topSavers(limit = 8) {
  return [...HOUSEHOLDS]
    .sort((a, b) => b.subindices.efficiency - a.subindices.efficiency)
    .slice(0, limit)
    .map((household) => ({
      household,
      savingsKwh: Number((household.monthlyKwh * 0.097).toFixed(1)),
      savingsCop: Math.round(household.monthlyKwh * 0.097 * BRAND.copPerKwh),
    }));
}

export function agentSuggestedQuestions(role: "analista" | "hogar") {
  if (role === "hogar") {
    return [
      "¿Por qué subió mi factura este mes?",
      "¿Qué puedo mover fuera del pico?",
      "¿Me conviene RENUEVA_EPM?",
      "¿Cómo va mi plan de El Niño?",
    ];
  }
  return [
    "Prioriza los hogares para una visita técnica.",
    "Explica el caso H15 al comité.",
    "Simula el escenario al 25% de adopción.",
    "¿Dónde está el riesgo de data leakage?",
  ];
}
