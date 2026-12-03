import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Download,
  Droplets,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { InfoHelp } from './InfoHelp';
import type { Household, OverviewResponse } from '../types';

const CLUSTER_COLORS = ['#0D9488', '#16A34A', '#D97706', '#DC2626'];

function bandColor(band: string) {
  if (band === 'Excelente') return '#059669';
  if (band === 'Bueno') return '#0D9488';
  if (band === 'En observación') return '#D97706';
  return '#E11D48';
}

function bandBadge(band: string) {
  if (band === 'Excelente') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (band === 'Bueno') return 'bg-teal-50 text-teal-800 border-teal-200';
  if (band === 'En observación') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-100 text-rose-800 border-rose-200';
}

function riskBadge(level: string) {
  if (level === 'Alto') return 'bg-rose-100 text-rose-800';
  if (level === 'Medio') return 'bg-amber-100 text-amber-800';
  return 'bg-emerald-100 text-emerald-800';
}

function exportCsv(households: Household[]) {
  const cols = [
    'id_service',
    'ice_score',
    'ice_band',
    'sub_eficiencia',
    'sub_pico',
    'sub_calidad',
    'sub_pago',
    'cluster_name',
    'cons_mensual_norm_kwh',
    'prob_mora_pct',
    'riesgo_mora_nivel',
    'rec_1_codigo',
    'rec_2_codigo',
    'rec_3_codigo',
    'elnino_ahorro_kwh_mes',
    'elnino_ahorro_cop_mes',
    'elnino_agua_m3_anual',
  ] as const;
  const header = cols.join(',');
  const lines = households.map((h) =>
    cols
      .map((c) => {
        const val = String(h[c] ?? '');
        return val.includes(',') ? `"${val}"` : val;
      })
      .join(',')
  );
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'epm_ice_resultados_22_hogares.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function OverviewTab({
  data,
  onSelectHousehold,
  onOpenAudit,
  onCsvExported,
}: {
  data: OverviewResponse;
  onSelectHousehold: (id: string) => void;
  onOpenAudit?: () => void;
  onCsvExported?: () => void;
}) {
  const { ice, elnino, mora_model, clustering, audit, global_hourly_profile, households } = data;
  const bestMora = mora_model.comparativa_modelos[0];

  const [query, setQuery] = useState('');
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'ice_score' | 'prob_mora_pct' | 'cons_mensual_norm_kwh' | 'elnino_ahorro_kwh_mes'>('ice_score');

  const sortedForBar = useMemo(
    () => [...households].sort((a, b) => b.ice_score - a.ice_score),
    [households]
  );

  const filteredTable = useMemo(() => {
    return households
      .filter((h) => {
        if (query && !h.id_service.toLowerCase().includes(query.toLowerCase()) && !h.cluster_name.toLowerCase().includes(query.toLowerCase())) {
          return false;
        }
        if (clusterFilter !== 'all' && String(h.cluster_id) !== clusterFilter) return false;
        if (riskFilter !== 'all' && h.riesgo_mora_nivel !== riskFilter) return false;
        return true;
      })
      .sort((a, b) => b[sortBy] - a[sortBy]);
  }, [households, query, clusterFilter, riskFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* KPIs principales con ayuda interactiva (?) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              ICE Promedio (22 Hogares)
              <InfoHelp
                title="¿Qué es el ICE (0–100)?"
                text="Índice de Comportamiento Energético de 0 a 100. Combina 4 subíndices: Eficiencia y Carga Base (30%), Gestión de Hora Pico (25%), Calidad Eléctrica/Reactiva (20%) y Salud de Pago (25%). Spearman 0,99 demuestra que el ranking es estable."
              />
            </span>
            <Activity className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#0B3B24]">{ice.resumen_global.ice_promedio}</span>
            <span className="text-sm text-slate-400">/ 100</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Rango {ice.resumen_global.ice_min} – {ice.resumen_global.ice_max} · Spearman {ice.sensibilidad_ranking.spearman_vs_pesos_iguales}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              Ahorro El Niño (22 Hogares)
              <InfoHelp
                title="¿Qué mide el Ahorro ante El Niño?"
                text="Energía (kWh/mes) y dinero (COP/año) que los 22 hogares pueden ahorrar aplicando planes realistas de eficiencia en carga base, hora pico (6–9 p.m.) y control de energía reactiva."
              />
            </span>
            <Zap className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#0B3B24]">
              {elnino.muestra_22_hogares.ahorro_mensual_total_kwh}
            </span>
            <span className="text-sm font-medium text-emerald-700">kWh/mes ({elnino.muestra_22_hogares.ahorro_porcentual_promedio}%)</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            ${(elnino.muestra_22_hogares.ahorro_anual_clientes_cop / 1e6).toFixed(2)}M COP/año ahorrados por familias
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              Recurso Hídrico Preservado
              <InfoHelp
                title="¿Cómo se calcula el agua preservada?"
                text="En centrales hidroeléctricas de alto salto como las de EPM, ahorrar 1 kWh equivale a conservar ~1,2 m³ de agua en los embalses, reduciendo la necesidad de despacho térmico costoso durante sequías."
              />
            </span>
            <Droplets className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-cyan-800">
              {elnino.muestra_22_hogares.agua_preservada_m3_anual.toLocaleString('es-CO')}
            </span>
            <span className="text-sm text-slate-500">m³/año</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Escalable a {elnino.proyeccion_escalable_epm.escenarios[1].agua_preservada_millones_m3_anual}M m³ (25% EPM)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              Modelo Supervisado de Mora
              <InfoHelp
                title="¿Qué significa ROC-AUC temporal?"
                text="Mide qué tan bien predice nuestro modelo Random Forest si una factura caerá en mora usando solo datos previos al vencimiento (sin fuga de datos). 0,724 indica buena capacidad predictiva sobre 296 facturas."
              />
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#0B3B24]">{bestMora.time_roc_auc}</span>
            <span className="text-sm text-slate-500">ROC-AUC temporal</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {mora_model.modelo_seleccionado} · {mora_model.n_facturas_entrenamiento} facturas · {audit.mora_corte.hogares_en_mora_corte} hogares en mora
          </p>
        </div>
      </div>

      {/* Barra compacta de Auditoría + Alerta H15 (cero ruido visual) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <button
          onClick={() => onOpenAudit?.()}
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-left transition hover:bg-emerald-100/70"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" />
            <span className="text-emerald-950">
              <strong>Auditoría verificada:</strong> {audit.facturas.facturas_con_concepts_triplicados}/{audit.facturas.total_facturas} facturas limpias · 100% Estratos 1–3
            </span>
          </div>
          <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 shadow-2xs">
            Ver detalle
          </span>
        </button>

        <button
          onClick={() => onSelectHousehold('H15')}
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-left transition hover:bg-rose-100/70"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span className="text-rose-950">
              <strong>Caso crítico H15 (ICE 32.6):</strong> Solar activo + 85% reactiva + 14 facturas en mora
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 shadow-2xs">
            Abrir 360° <ArrowUpRight className="h-3 w-3" />
          </span>
        </button>
      </div>

      {/* Distribución visual del ICE por Hogar */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              Mapa de Puntajes ICE por Hogar (H01–H22)
              <InfoHelp
                align="left"
                title="¿Qué significan los códigos H01 a H22?"
                text="Por privacidad de datos, EPM asignó un identificador anonimizado a cada uno de los 22 hogares reales del piloto: H01 a H22 (H = Hogar, columna id_service). Cada barra muestra su puntaje ICE de 0 a 100."
              />
            </h3>
            <p className="text-xs text-slate-500">H01–H22 = los 22 hogares anonimizados por EPM · Haz clic en cualquier barra para abrir su Ficha 360°</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#059669]" /> Excelente</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#0D9488]" /> Bueno</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" /> En observación</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#E11D48]" /> Crítico</span>
          </div>
        </div>
        <div className="mt-4 h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sortedForBar} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="id_service" tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(v) => [`${v} / 100`, 'ICE']}
                labelFormatter={(id) => `Hogar ${id}`}
              />
              <Bar
                dataKey="ice_score"
                radius={[6, 6, 0, 0]}
                className="cursor-pointer"
                onClick={(d) => {
                  const hid = (d as unknown as { id_service?: string; payload?: Household })?.payload?.id_service || (d as unknown as { id_service?: string })?.id_service;
                  if (hid) onSelectHousehold(hid);
                }}
              >
                {sortedForBar.map((h) => (
                  <Cell key={h.id_service} fill={bandColor(h.ice_band)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Gráficas: Curva horaria global + Mapa de Arquetipos PCA */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            Curva Horaria Promedio AMI (24 horas)
            <InfoHelp
              align="left"
              title="¿Qué muestra la Curva Horaria AMI?"
              text="Consumo promedio hora a hora medido por los medidores inteligentes (AMI). Permite ver el consumo mínimo nocturno (carga base a las 4 a.m.) y el pico crítico residencial (6 p.m.–9 p.m.)."
            />
          </h3>
          <p className="text-xs text-slate-500">kWh por hora · Entre semana vs. Fin de semana (valle 4 a.m. · pico 8 p.m.)</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={global_hourly_profile}>
                <defs>
                  <linearGradient id="epmGreen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1B8F4E" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#1B8F4E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tickFormatter={(h) => `${h}h`} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v) => [`${Number(v).toFixed(3)} kWh`, '']}
                  labelFormatter={(h) => `Hora ${h}:00`}
                />
                <Area
                  type="monotone"
                  dataKey="cons_weekday"
                  name="Laboral"
                  stroke="#1B8F4E"
                  strokeWidth={2.5}
                  fill="url(#epmGreen)"
                />
                <Area
                  type="monotone"
                  dataKey="cons_weekend"
                  name="Fin de semana"
                  stroke="#0EA5A4"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            Arquetipos de Consumo ({clustering.algoritmo_seleccionado})
            <InfoHelp
              title="¿Qué es este mapa PCA de Arquetipos?"
              text="Nuestro modelo no supervisado (KMeans k=4) agrupó automáticamente a los 22 hogares (H01–H22) en 4 perfiles de comportamiento energético sin etiquetas previas. PCA proyecta las 8 variables en 2 ejes para visualizar qué hogares se parecen entre sí."
            />
          </h3>
          <p className="text-xs text-slate-500">
            Proyección PCA 2D ({Math.round((clustering.pca_explained_variance[0] + clustering.pca_explained_variance[1]) * 100)}% varianza) · Clic en un punto para inspeccionarlo
          </p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" dataKey="pca_x" name="PCA 1" tick={{ fontSize: 11 }} />
                <YAxis type="number" dataKey="pca_y" name="PCA 2" tick={{ fontSize: 11 }} />
                <ZAxis type="number" dataKey="cons_mensual_norm_kwh" range={[70, 260]} name="kWh/mes" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ payload }) => {
                    if (!payload || !payload.length) return null;
                    const h = payload[0].payload as Household;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs shadow-md">
                        <p className="font-bold text-slate-900">{h.id_service} · ICE {h.ice_score}</p>
                        <p className="text-slate-600">{h.cluster_name}</p>
                        <p className="mt-1 text-slate-500">
                          {h.cons_mensual_norm_kwh} kWh/mes · Mora {h.prob_mora_pct}%
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={households}
                  onClick={(pt) => {
                    const h = pt as unknown as { payload?: Household; id_service?: string };
                    const hid = h?.payload?.id_service || h?.id_service;
                    if (hid) onSelectHousehold(hid);
                  }}
                  className="cursor-pointer"
                >
                  {households.map((h) => (
                    <Cell key={h.id_service} fill={CLUSTER_COLORS[h.cluster_id % CLUSTER_COLORS.length]} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {clustering.clusters.map((c) => (
              <span
                key={c.cluster_id}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: CLUSTER_COLORS[c.cluster_id % CLUSTER_COLORS.length] }}
                />
                {c.nombre} ({c.n_hogares})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Tabla Ranking con filtros + Exportar CSV */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Explorador de los 22 Hogares</h3>
            <p className="text-xs text-slate-500">Filtra, ordena o haz clic en cualquier fila para abrir su Ficha 360°</p>
          </div>
          <button
            onClick={() => {
              exportCsv(households);
              onCsvExported?.();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-800/20 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
          >
            <Download className="h-3.5 w-3.5" /> Exportar CSV
          </button>
        </div>

        {/* Controles de filtro */}
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar hogar (ej. H15) o arquetipo..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs outline-none focus:border-emerald-600 focus:bg-white"
            />
          </div>
          <select
            value={clusterFilter}
            onChange={(e) => setClusterFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">Todos los arquetipos</option>
            {clustering.clusters.map((c) => (
              <option key={c.cluster_id} value={String(c.cluster_id)}>
                {c.nombre}
              </option>
            ))}
          </select>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">Todo riesgo de mora</option>
            <option value="Alto">Mora Alta</option>
            <option value="Medio">Mora Media</option>
            <option value="Bajo">Mora Baja</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ice_score">Ordenar por: ICE</option>
            <option value="prob_mora_pct">Ordenar por: Riesgo Mora</option>
            <option value="cons_mensual_norm_kwh">Ordenar por: Consumo kWh/mes</option>
            <option value="elnino_ahorro_kwh_mes">Ordenar por: Ahorro El Niño</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Hogar</th>
                <th className="py-2.5 pr-3">ICE</th>
                <th className="py-2.5 pr-3">Arquetipo</th>
                <th className="py-2.5 pr-3">Consumo</th>
                <th className="py-2.5 pr-3">Reactiva Exc.</th>
                <th className="py-2.5 pr-3">Riesgo Mora</th>
                <th className="py-2.5 pr-3">Producto #1</th>
                <th className="py-2.5 text-right">Ahorro El Niño</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTable.map((h) => (
                <tr
                  key={h.id_service}
                  onClick={() => onSelectHousehold(h.id_service)}
                  className="cursor-pointer transition hover:bg-emerald-50/60"
                >
                  <td className="py-2.5 pr-3 font-semibold text-[#0B3B24]">
                    {h.id_service}
                    {h.has_solar && (
                      <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        SOLAR
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 w-9">{h.ice_score}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${bandBadge(h.ice_band)}`}>
                        {h.ice_band}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-600">{h.cluster_name}</td>
                  <td className="py-2.5 pr-3 text-xs font-medium text-slate-800">{h.cons_mensual_norm_kwh} kWh/mes</td>
                  <td className="py-2.5 pr-3 text-xs text-slate-700">{(h.react_ex_ratio * 100).toFixed(1)}%</td>
                  <td className="py-2.5 pr-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${riskBadge(h.riesgo_mora_nivel)}`}>
                      {h.prob_mora_pct}% · {h.riesgo_mora_nivel}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-xs font-mono font-semibold text-emerald-800">{h.rec_1_codigo}</td>
                  <td className="py-2.5 text-right text-xs font-semibold text-cyan-800">
                    -{h.elnino_ahorro_kwh_mes} kWh/mes
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
