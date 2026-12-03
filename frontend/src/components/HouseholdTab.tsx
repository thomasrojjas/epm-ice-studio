import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BatteryCharging,
  CalendarClock,
  CheckCircle2,
  Droplets,
  Gauge,
  Lightbulb,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Sun,
  Users,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import { InfoHelp } from './InfoHelp';
import type { Household } from '../types';

const NILM_COLORS = ['#0B3B24', '#DC2626', '#D97706', '#0EA5A4', '#64748B'];

const PORTFOLIO_VISUALS: Record<
  string,
  { icon: typeof Zap; color: string; bg: string; shortTag: string }
> = {
  EFICIENCIA: { icon: Gauge, color: 'text-emerald-800', bg: 'bg-emerald-100', shortTag: 'Diagnóstico técnico' },
  SOLAR: { icon: Sun, color: 'text-amber-700', bg: 'bg-amber-100', shortTag: 'Paneles en techo' },
  SOLAR_COMUNITARIA: { icon: Users, color: 'text-cyan-800', bg: 'bg-cyan-100', shortTag: 'Planta solar virtual' },
  SOLAR_BATERIAS: { icon: BatteryCharging, color: 'text-teal-800', bg: 'bg-teal-100', shortTag: 'Solar + respaldo' },
  EPM_A_TU_PUERTA: { icon: Wrench, color: 'text-indigo-800', bg: 'bg-indigo-100', shortTag: 'Servicio técnico hogar' },
  PREPAGO: { icon: Wallet, color: 'text-rose-800', bg: 'bg-rose-100', shortTag: 'Control de gasto' },
};

function IceGauge({ score, band, rank }: { score: number; band: string; rank: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 58;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeColor =
    score >= 75 ? '#34D399' : score >= 62 ? '#2DD4BF' : score >= 48 ? '#FBBF24' : '#FB7185';

  return (
    <div className="flex flex-col items-center">
      <svg width="146" height="86" viewBox="0 0 146 86" className="overflow-visible">
        <path
          d="M 15 74 A 58 58 0 0 1 131 74"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 15 74 A 58 58 0 0 1 131 74"
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
        />
        <text x="73" y="62" textAnchor="middle" fill="#FFFFFF" fontSize="26" fontWeight="800">
          {score.toFixed(1)}
        </text>
        <text x="73" y="79" textAnchor="middle" fill="#A7F3D0" fontSize="10" fontWeight="600">
          {band.toUpperCase()} · #{rank}/22
        </text>
      </svg>
    </div>
  );
}

export function HouseholdTab({
  selectedId,
  allIds,
  avgConsKwh,
  avgIce,
  onSelectId,
  onAskAgent,
}: {
  selectedId: string;
  allIds: string[];
  avgConsKwh: number;
  avgIce: number;
  onSelectId: (id: string) => void;
  onAskAgent: (id: string) => void;
}) {
  const [detail, setDetail] = useState<Household | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .household(selectedId)
      .then((res) => setDetail(res))
      .finally(() => setLoading(false));
  }, [selectedId]);

  if (loading || !detail) {
    return <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">Cargando ficha 360° de {selectedId}...</div>;
  }

  const radarData = [
    { metric: 'Eficiencia (30%)', value: detail.sub_eficiencia },
    { metric: 'Hora Pico (25%)', value: detail.sub_pico },
    { metric: 'Calidad/Reactiva (20%)', value: detail.sub_calidad },
    { metric: 'Salud de Pago (25%)', value: detail.sub_pago },
  ];

  const nilmData = [
    { name: 'Refrigeración / Carga Base', pct: detail.nilm_base_pct, kwh: detail.nilm_base_kwh_mes },
    { name: 'Ducha / Picos Altos', pct: detail.nilm_picos_pct, kwh: detail.nilm_picos_kwh_mes },
    { name: 'Lavadora / Motores', pct: detail.nilm_motores_pct, kwh: detail.nilm_motores_kwh_mes },
    { name: 'Iluminación / TV Noche', pct: detail.nilm_noche_pct, kwh: detail.nilm_noche_kwh_mes },
    { name: 'Otros Diurnos', pct: detail.nilm_otros_pct, kwh: detail.nilm_otros_kwh_mes },
  ];

  const monthlyData = (detail.monthly_history || []).map((m) => ({
    mes: m.year_month.slice(2),
    kwh: m.cons_mes_norm_kwh ?? 0,
    factura_k: Math.round((m.payment_value || 0) / 1000),
    is_mora: m.is_mora,
    state: m.state,
  }));

  const diffConsPct = Math.round(((detail.cons_mensual_norm_kwh - avgConsKwh) / Math.max(avgConsKwh, 1)) * 100);
  const diffIce = +(detail.ice_score - avgIce).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Selector de hogar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {allIds.map((id) => (
            <button
              key={id}
              onClick={() => onSelectId(id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                id === selectedId
                  ? 'bg-[#0B3B24] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-emerald-100'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
        <button
          onClick={() => onAskAgent(detail.id_service)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Consultar al Agente IA sobre {detail.id_service}
        </button>
      </div>

      {/* Header 360 del hogar con Gauge ICE */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl bg-[#0B3B24] p-6 text-white lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-bold">{detail.id_service}</span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">{detail.cluster_name}</span>
                {detail.has_solar && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                    <Sun className="h-3.5 w-3.5" /> Prosumidor Solar ({detail.injec_mensual_kwh} kWh/mes)
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-emerald-100/80">
                Cuenta {detail.id_account} · {detail.estrato_proxy} · {detail.topology} · {detail.horas_medidas.toLocaleString('es-CO')} h medidas
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-lg bg-white/10 px-2.5 py-1">
                  ICE vs promedio: <strong className={diffIce >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{diffIce >= 0 ? `+${diffIce}` : diffIce} pts</strong>
                </span>
                <span className="rounded-lg bg-white/10 px-2.5 py-1">
                  Consumo vs promedio: <strong className={diffConsPct <= 0 ? 'text-emerald-300' : 'text-amber-300'}>{diffConsPct >= 0 ? `+${diffConsPct}%` : `${diffConsPct}%`}</strong>
                </span>
              </div>
            </div>
            <IceGauge score={detail.ice_score} band={detail.ice_band} rank={detail.ice_rank} />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-emerald-200">Consumo Mensual</p>
              <p className="text-lg font-bold">{detail.cons_mensual_norm_kwh} kWh</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-emerald-200">Factura Promedio</p>
              <p className="text-lg font-bold">${Math.round(detail.factura_prom_cop).toLocaleString('es-CO')}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-emerald-200">Reactiva en Exceso</p>
              <p className="text-lg font-bold">{(detail.react_ex_ratio * 100).toFixed(1)}% · PF {detail.pf_mean.toFixed(2)}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[11px] text-emerald-200">Pago Digital (PSE)</p>
              <p className="text-lg font-bold">{Math.round(detail.pct_pago_digital * 100)}%</p>
            </div>
          </div>
        </div>

        {/* Salud de Pago / Mora */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              Salud de Pago (Supervisado)
              <InfoHelp
                title="¿Cómo se calcula la Salud de Pago?"
                text="Probabilidad estimada por nuestro modelo Random Forest de que la próxima factura incurra en atraso o mora, junto con los 3 factores que más suben o bajan ese riesgo."
              />
            </h3>
            <ShieldAlert
              className={`h-5 w-5 ${
                detail.riesgo_mora_nivel === 'Alto'
                  ? 'text-rose-600'
                  : detail.riesgo_mora_nivel === 'Medio'
                  ? 'text-amber-500'
                  : 'text-emerald-600'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{detail.prob_mora_pct}%</span>
            <span className="text-xs font-semibold text-slate-500">prob. mora · Nivel {detail.riesgo_mora_nivel}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Al corte: <strong>{detail.facturas_mora_corte}</strong> factura(s) vencida(s) (máx. {detail.max_dias_mora_corte} días)
          </p>
          <div className="mt-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Factores explicativos</p>
            {detail.mora_drivers.map((d, idx) => (
              <div key={idx} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs">
                <span className="text-slate-700">{d.factor}</span>
                <span className={`font-semibold ${d.impacto > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {d.efecto}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Radar ICE + Curva Horaria + NILM */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            Subíndices del ICE (0–100)
            <InfoHelp
              align="left"
              title="Los 4 subíndices del ICE"
              text="Desglosa la nota global del hogar en 4 dimensiones ponderadas: Eficiencia/Carga Base (30%), Hora Pico 6–9 p.m. (25%), Calidad Eléctrica/Reactiva (20%) y Salud de Pago (25%)."
            />
          </h3>
          <p className="text-xs text-slate-500">Desglose interpretable por dimensión</p>
          <div className="mt-2 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Radar dataKey="value" stroke="#1B8F4E" fill="#1B8F4E" fillOpacity={0.35} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">Perfil Horario AMI (24h)</h3>
          <p className="text-xs text-slate-500">Consumo laboral vs. fin de semana {detail.has_solar ? '+ Inyección solar' : ''}</p>
          <div className="mt-2 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={detail.hourly_profile || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tickFormatter={(h) => `${h}h`} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(3)} kWh`, '']} />
                <Area type="monotone" dataKey="cons_weekday" name="Laboral" stroke="#0B3B24" fill="#1B8F4E" fillOpacity={0.2} />
                <Area type="monotone" dataKey="cons_weekend" name="Fin de semana" stroke="#0EA5A4" fillOpacity={0} />
                {detail.has_solar && (
                  <Area type="monotone" dataKey="injec_mean" name="Inyección solar" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.25} />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            Desagregación NILM (100% coherente)
            <InfoHelp
              title="¿Qué es NILM (Monitoreo No Intrusivo)?"
              text="Inferencia estadística de los usos finales de energía (refrigeración, picos de ducha, motores por reactiva, noche y otros) usando únicamente el medidor general, cuya suma equivale exactamente al 100% del consumo activo."
            />
          </h3>
          <p className="text-xs text-slate-500">Huella inferida de usos finales en % del consumo activo</p>
          <div className="mt-2 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={nilmData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" unit="%" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(v, _n, item) => [`${v}% (${item.payload.kwh} kWh/mes)`, 'Estimado']}
                />
                <Bar dataKey="pct" radius={[0, 6, 6, 0]}>
                  {nilmData.map((entry, idx) => (
                    <Cell key={entry.name} fill={NILM_COLORS[idx % NILM_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Historial Mensual Combinado (Consumo + Factura + Eventos de Mora) */}
      {monthlyData.length > 0 && (
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-emerald-700" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Evolución Histórica Mensual: Consumo, Factura y Mora</h3>
                <p className="text-xs text-slate-500">
                  Barras verdes = mes pagado a tiempo · Barras rojas = mes con atraso/mora · Línea = valor factura (miles COP)
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mes" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 10 }} unit=" kWh" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} unit="k" />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Factura (mil COP)' ? [`$${value}k COP`, name] : [`${value} kWh`, name]
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="kwh" name="Consumo AMI (kWh)" radius={[4, 4, 0, 0]}>
                  {monthlyData.map((entry, i) => (
                    <Cell key={i} fill={entry.is_mora ? '#FB7185' : '#1B8F4E'} />
                  ))}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="factura_k"
                  name="Factura (mil COP)"
                  stroke="#0EA5A4"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Portafolio Sugerido Top 3 + Nuevo Negocio */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-emerald-700" />
            <h3 className="inline-flex items-center gap-1.5 text-base font-semibold text-slate-900">
              Portafolio EPM Recomendado (Top 3 Priorizado)
              <InfoHelp
                align="left"
                title="¿Cómo se eligen estas 3 ofertas?"
                text="No son al azar: nuestro motor evalúa los 6 productos oficiales del catálogo EPM (portafolio.csv) y asigna un puntaje de afinidad (0–100%) según las señales medidas en este hogar (consumo, reactiva, mora, hora pico y solar)."
              />
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500">Evaluado sobre los 6 productos oficiales de EPM</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {detail.portafolio_top3.map((rec) => {
            const vis = PORTFOLIO_VISUALS[rec.codigo] || PORTFOLIO_VISUALS.EFICIENCIA;
            const ProdIcon = vis.icon;
            return (
              <div key={rec.codigo} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${vis.bg} ${vis.color}`}>
                        <ProdIcon className="h-4 w-4" />
                      </span>
                      <div>
                        <span className="inline-block rounded-full bg-[#0B3B24] px-2 py-0.5 text-[10px] font-bold text-white">
                          Prioridad #{rec.prioridad}
                        </span>
                        <span className="ml-1.5 text-[10px] font-semibold text-slate-500">{vis.shortTag}</span>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-800">{Math.round(rec.score)}%</span>
                  </div>

                  {/* Barra de afinidad calculada */}
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, rec.score)}%` }} />
                  </div>

                  <h4 className="mt-2.5 text-sm font-bold text-slate-900">{rec.producto}</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{rec.justificacion}</p>

                  {/* Señales concretas del dato que activaron esta oferta */}
                  {rec.senales && rec.senales.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {rec.senales.slice(0, 2).map((s, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 border border-slate-200"
                        >
                          • {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs font-semibold text-emerald-800">
                  <span>-{rec.ahorro_kwh_mes} kWh/mes</span>
                  <span>~${Math.round(rec.ahorro_cop_mes).toLocaleString('es-CO')} COP/mes</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Propuesta de nuevo negocio */}
        <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                Propuesta de Nuevo Negocio EPM · {detail.nuevo_negocio.codigo}
              </p>
              <p className="text-sm font-bold text-slate-900">{detail.nuevo_negocio.producto}</p>
              <p className="mt-0.5 text-xs text-slate-700">{detail.nuevo_negocio.motivo}</p>
            </div>
          </div>
          <div className="shrink-0 rounded-lg bg-white px-3 py-2 text-right shadow-2xs">
            <p className="text-[11px] text-slate-500">Potencial adicional</p>
            <p className="text-sm font-bold text-teal-800">-{detail.nuevo_negocio.ahorro_potencial_kwh_mes} kWh/mes</p>
          </div>
        </div>
      </div>

      {/* Plan Personal El Niño */}
      <div className="rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-emerald-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-cyan-700" />
            <h3 className="text-base font-semibold text-slate-900">Plan Personal ante el Fenómeno de El Niño</h3>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-emerald-800 shadow-2xs">
              <Zap className="h-3.5 w-3.5" /> -{detail.elnino_ahorro_kwh_mes} kWh/mes ({detail.elnino_ahorro_pct}%)
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-slate-800 shadow-2xs">
              Ahorro: ${Math.round(detail.elnino_ahorro_cop_mes).toLocaleString('es-CO')} COP/mes
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-cyan-800 shadow-2xs">
              {detail.elnino_agua_m3_anual} m³ agua/año preservados
            </span>
          </div>
        </div>
        <ul className="mt-3 space-y-2">
          {detail.elnino_acciones.map((acc, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{acc}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
