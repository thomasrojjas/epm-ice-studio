import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CloudRain, Droplets, Leaf, Sliders, TrendingDown, Users } from 'lucide-react';
import { api } from '../api';
import { InfoHelp } from './InfoHelp';
import type { OverviewResponse, SimulationResponse } from '../types';

function ReservoirVisual({
  adoption,
  multiplier,
  aguaMm3,
  piscinas,
  ahorroPctHogar,
}: {
  adoption: number;
  multiplier: number;
  aguaMm3: number;
  piscinas: number;
  ahorroPctHogar: number;
}) {
  // Nivel visual del embalse (15% a 92%) proporcional al impacto seleccionado
  const fillPct = Math.min(92, Math.max(15, Math.round((adoption / 75) * (multiplier / 1.4) * 92)));
  const waterY = 140 - (fillPct / 100) * 120;

  return (
    <div className="flex flex-col items-center justify-between rounded-xl bg-white/10 p-4 text-center">
      <div className="flex w-full items-center justify-between text-xs font-semibold text-cyan-200">
        <span>Nivel de Impacto Hídrico</span>
        <InfoHelp
          dark
          title="Representación visual del embalse"
          text="Ilustra cuánto recurso hídrico se logra conservar en los embalses hidroeléctricos de EPM al combinar el % de hogares participantes y la intensidad de su ahorro."
        />
      </div>

      <svg viewBox="0 0 180 150" className="my-2 h-32 w-40">
        <defs>
          <clipPath id="damClip">
            <rect x="18" y="16" width="144" height="122" rx="16" />
          </clipPath>
          <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0E7490" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        <rect x="18" y="16" width="144" height="122" rx="16" fill="rgba(255,255,255,0.08)" stroke="rgba(167,243,208,0.45)" strokeWidth="2" />
        <g clipPath="url(#damClip)">
          <rect
            x="18"
            y={waterY}
            width="144"
            height={145 - waterY}
            fill="url(#waterGrad)"
            style={{ transition: 'all 400ms ease-out' }}
          />
          <path
            d={`M 18 ${waterY} Q 54 ${waterY - 6}, 90 ${waterY} T 162 ${waterY} L 162 145 L 18 145 Z`}
            fill="rgba(255,255,255,0.16)"
            style={{ transition: 'all 400ms ease-out' }}
          />
        </g>
        <text x="90" y="74" textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="800">
          {aguaMm3} M m³
        </text>
        <text x="90" y="94" textAnchor="middle" fill="#CFFAFE" fontSize="10" fontWeight="600">
          ≈ {piscinas.toLocaleString('es-CO')} piscinas olímpicas
        </text>
        <text x="90" y="114" textAnchor="middle" fill="#A7F3D0" fontSize="10">
          Ahorro hogar: {ahorroPctHogar.toFixed(1)}%
        </text>
      </svg>

      <p className="text-[11px] text-emerald-100/80">
        Mueve los controles para ver crecer el agua preservada en embalses.
      </p>
    </div>
  );
}

export function ElNinoTab({
  data,
  onSelectHousehold,
}: {
  data: OverviewResponse;
  onSelectHousehold: (id: string) => void;
}) {
  const [adoption, setAdoption] = useState(25);
  const [multiplier, setMultiplier] = useState(1.0);
  const [sim, setSim] = useState<SimulationResponse | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      api.simulateElNino(adoption, multiplier).then(setSim);
    }, 120);
    return () => clearTimeout(t);
  }, [adoption, multiplier]);

  const portData = Object.entries(data.elnino.frecuencia_recomendaciones_portafolio)
    .map(([codigo, count]) => ({ codigo, count }))
    .sort((a, b) => b.count - a.count);

  const scenariosData = data.elnino.proyeccion_escalable_epm.escenarios.map((s) => ({
    escenario: `${s.adopcion_pct}% EPM`,
    gwh: s.ahorro_gwh_anual,
    agua: s.agua_preservada_millones_m3_anual,
  }));

  const topSavers = [...data.households]
    .sort((a, b) => b.elnino_ahorro_kwh_mes - a.elnino_ahorro_kwh_mes)
    .slice(0, 8);

  const baseSavingsPct = data.elnino.muestra_22_hogares.ahorro_porcentual_promedio;
  const effectiveSavingsPct = baseSavingsPct * multiplier;

  return (
    <div className="space-y-6">
      {/* Simulador interactivo con Embalse Visual + explicaciones (?) */}
      <div className="rounded-2xl bg-[#0B3B24] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <CloudRain className="h-4 w-4" /> Estrategia Nacional · Protección del Recurso Hídrico
            </div>
            <h2 className="mt-1 text-2xl font-bold">Simulador de Impacto ante el Fenómeno de El Niño</h2>
            <p className="mt-1 text-xs text-emerald-100/80">
              Proyecta el ahorro promedio verificado en los 22 hogares ({baseSavingsPct}% mensual) hacia los{' '}
              {data.elnino.proyeccion_escalable_epm.base_residencial_referencia.toLocaleString('es-CO')} clientes residenciales de Grupo EPM (1 kWh ahorrado ≈ {data.elnino.proyeccion_escalable_epm.factor_hidrico_m3_por_kwh} m³ de agua).
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Sliders bien explicados */}
          <div className="space-y-5 rounded-xl bg-white/10 p-4 lg:col-span-4">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span className="inline-flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald-300" /> Parámetros del Escenario
              </span>
              <InfoHelp
                dark
                title="¿Cómo leer estos dos controles?"
                text="1) Adopción (%): fracción de los 2,4 millones de hogares clientes de EPM que participan en el programa. 2) Intensidad (×): 1,0× equivale al ahorro conservador del piloto (9,7% por hogar); subirlo a 1,4× simula mayor recambio de equipos eficientes."
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span>% de hogares EPM que participan</span>
                <span className="font-bold text-emerald-300">{adoption}% ({Math.round(2400000 * adoption / 100).toLocaleString('es-CO')})</span>
              </div>
              <input
                type="range"
                min={5}
                max={75}
                step={5}
                value={adoption}
                onChange={(e) => setAdoption(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-400"
              />
              <p className="mt-1 text-[10px] text-emerald-100/75">
                Ej: 25% significa que 1 de cada 4 hogares de EPM adopta su plan ICE.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span>Intensidad del ahorro por hogar</span>
                <span className="font-bold text-emerald-300">{multiplier.toFixed(1)}× ({effectiveSavingsPct.toFixed(1)}%/mes)</span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.4}
                step={0.1}
                value={multiplier}
                onChange={(e) => setMultiplier(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-400"
              />
              <p className="mt-1 text-[10px] text-emerald-100/75">
                1,0× = plan base sin compras (9,7%) · 1,4× = con recambio de refrigerador/equipos.
              </p>
            </div>
          </div>

          {/* Indicador visual del embalse */}
          <div className="lg:col-span-3">
            <ReservoirVisual
              adoption={adoption}
              multiplier={multiplier}
              aguaMm3={sim?.agua_preservada_millones_m3_anual ?? 125.5}
              piscinas={sim?.piscinas_olimpicas_agua ?? 50206}
              ahorroPctHogar={effectiveSavingsPct}
            />
          </div>

          {/* 4 KPIs claros */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="rounded-xl bg-white/10 p-4">
              <div className="flex items-center justify-between text-xs text-emerald-200">
                <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" /> Hogares Alcanzados</span>
                <InfoHelp
                  dark
                  title="Hogares Alcanzados"
                  text="Número total de familias de EPM que participan según el porcentaje de adopción elegido en el control deslizante."
                />
              </div>
              <p className="mt-2 text-2xl font-extrabold">
                {sim ? sim.hogares_alcanzados.toLocaleString('es-CO') : '—'}
              </p>
              <p className="mt-1 text-[11px] text-emerald-200/80">Recorte pico: {sim?.reduccion_pico_gwh_mes ?? '—'} GWh/mes (6–9 p.m.)</p>
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              <div className="flex items-center justify-between text-xs text-cyan-200">
                <span className="inline-flex items-center gap-1.5"><Droplets className="h-4 w-4" /> Agua en Embalses</span>
                <InfoHelp
                  dark
                  title="Agua Preservada (Millones m³)"
                  text="Volumen de agua que no necesita turbinarse en centrales hidroeléctricas durante sequía, usando un factor conservador de 1,2 m³ por kWh ahorrado."
                />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-cyan-200">
                {sim ? `${sim.agua_preservada_millones_m3_anual} M m³` : '—'}
              </p>
              <p className="mt-1 text-[11px] text-emerald-200/80">
                ≈ {sim ? sim.piscinas_olimpicas_agua.toLocaleString('es-CO') : '—'} piscinas olímpicas/año
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              <div className="flex items-center justify-between text-xs text-amber-200">
                <span className="inline-flex items-center gap-1.5"><TrendingDown className="h-4 w-4" /> Energía Ahorrada</span>
                <InfoHelp
                  dark
                  title="Energía Ahorrada (GWh/año)"
                  text="Total de gigavatios-hora liberados en un año al sumar el ahorro mensual de todos los hogares alcanzados."
                />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-amber-200">
                {sim ? `${sim.ahorro_gwh_anual} GWh` : '—'}
              </p>
              <p className="mt-1 text-[11px] text-emerald-200/80">
                Alivio clientes: ${sim?.ahorro_clientes_miles_millones_cop_anual ?? '—'} mil M COP/año
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              <div className="flex items-center justify-between text-xs text-emerald-200">
                <span className="inline-flex items-center gap-1.5"><Leaf className="h-4 w-4" /> CO₂ Evitado</span>
                <InfoHelp
                  dark
                  title="Emisiones Térmicas Evitadas"
                  text="Durante El Niño se encienden plantas térmicas (gas/carbón) para suplir la falta de lluvia. Cada kWh ahorrado evita ~0,35 kg de CO₂."
                />
              </div>
              <p className="mt-2 text-2xl font-extrabold">
                {sim ? `${sim.co2_evitado_kilotoneladas_anual} kt CO₂` : '—'}
              </p>
              <p className="mt-1 text-[11px] text-emerald-200/80">Menor despacho térmico costoso durante sequía</p>
            </div>
          </div>
        </div>
      </div>

      {/* Gráficas: Escenarios 10/25/50% + Demanda Portafolio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            Escenarios de Escalamiento EPM (Anual)
            <InfoHelp
              align="left"
              title="Comparativa de escenarios"
              text="Compara el impacto anual si el programa llega al 10%, 25% o 50% de los 2,4 millones de clientes residenciales de EPM."
            />
          </h3>
          <p className="text-xs text-slate-500">Energía ahorrada (GWh/año) y Agua preservada (Millones m³/año)</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scenariosData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="escenario" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="gwh" name="Energía (GWh/año)" fill="#1B8F4E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="agua" name="Agua (M m³/año)" fill="#0EA5A4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            Demanda del Portafolio EPM (Top 3 por Hogar)
            <InfoHelp
              title="Frecuencia en Top 3"
              text="Cantidad de hogares (de los 22 del piloto) en los que cada producto oficial de EPM aparece dentro de las 3 recomendaciones prioritarias."
            />
          </h3>
          <p className="text-xs text-slate-500">Número de hogares en los que cada producto aparece en el Top 3 recomendado</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={portData} layout="vertical" margin={{ left: 12, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="codigo" width={130} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v} hogares`, 'Recomendado en']} />
                <Bar dataKey="count" fill="#0B3B24" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top 8 hogares con mayor potencial de ahorro en El Niño */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">Top 8 Hogares con Mayor Potencial de Ahorro ante El Niño</h3>
        <p className="text-xs text-slate-500">Priorización inmediata de intervención para maximizar kWh liberados y agua preservada</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {topSavers.map((h) => (
            <button
              key={h.id_service}
              onClick={() => onSelectHousehold(h.id_service)}
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0B3B24]">{h.id_service}</span>
                <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-bold text-cyan-900">
                  -{h.elnino_ahorro_kwh_mes} kWh/mes
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 truncate">{h.cluster_name}</p>
              <div className="mt-2.5 flex justify-between text-xs font-semibold text-slate-700">
                <span>${Math.round(h.elnino_ahorro_cop_mes).toLocaleString('es-CO')}/mes</span>
                <span className="text-cyan-700">{h.elnino_agua_m3_anual} m³/año</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
