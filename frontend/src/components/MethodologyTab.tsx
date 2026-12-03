import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Database, GitBranch, Scale, ShieldCheck } from 'lucide-react';
import type { OverviewResponse } from '../types';

export function MethodologyTab({ data }: { data: OverviewResponse }) {
  const { audit, clustering, mora_model, ice } = data;

  const weightEntries = Object.entries(ice.weights).map(([k, v]) => ({
    key: k,
    label:
      k === 'sub_eficiencia'
        ? 'Eficiencia y Carga Base'
        : k === 'sub_pico'
        ? 'Gestión de Hora Pico'
        : k === 'sub_calidad'
        ? 'Calidad Eléctrica (Reactiva)'
        : 'Salud Financiera y Pago',
    pct: Math.round(v * 100),
    justificacion: ice.justificacion_pesos[k] || '',
  }));

  const topFeatures = mora_model.importancia_global.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Cabecera de rigor técnico */}
      <div className="rounded-2xl bg-[#0B3B24] p-6 text-white">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
          <Award className="h-4 w-4" /> Transparencia Metodológica · Defensa ante el Jurado
        </div>
        <h2 className="mt-1 text-2xl font-bold">Rigor Técnico, Validación de Modelos y Auditoría de Datos</h2>
        <p className="mt-1 text-xs text-emerald-100/80">
          Todas las métricas que ves en el MVP provienen de validación cruzada temporal/por hogar sin fuga de datos (data leakage) y limpieza verificada sobre las 249.450 lecturas AMI y 345 facturas reales.
        </p>
      </div>

      {/* Auditoría de datos */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Database className="h-4 w-4 text-emerald-700" /> Deduplicación de Facturas
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0B3B24]">
            {audit.facturas.facturas_con_concepts_triplicados} / {audit.facturas.total_facturas}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            El 100% de las facturas traían la lista <code className="font-mono">concepts</code> repetida 3×. Se deduplicó validando contra <code className="font-mono">payment_value</code>.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Scale className="h-4 w-4 text-teal-700" /> Robustez del Índice ICE
          </div>
          <p className="mt-2 text-2xl font-extrabold text-teal-800">
            ρ = {ice.sensibilidad_ranking.spearman_vs_pesos_iguales}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Correlación de Spearman del ranking vs pesos iguales ({ice.sensibilidad_ranking.spearman_vs_pesos_iguales}) y vs pesos por Entropía de Shannon ({ice.sensibilidad_ranking.spearman_vs_pesos_entropia}).
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-700" /> Cero Data Leakage
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0B3B24]">
            {mora_model.n_facturas_entrenamiento} facturas
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Modelo supervisado entrenado a nivel factura-mes con variables estrictamente rezagadas (<code className="font-mono">shift(1)</code>), validado con TimeSeriesSplit y GroupKFold.
          </p>
        </div>
      </div>

      {/* Comparativa Modelo Supervisado + Importancia de Variables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">Comparativa de Modelos Supervisados (Mora)</h3>
          <p className="text-xs text-slate-500">
            Ganador seleccionado: <strong>{mora_model.modelo_seleccionado}</strong>
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2">Modelo</th>
                  <th className="py-2 pr-2">Time ROC-AUC</th>
                  <th className="py-2 pr-2">Time PR-AUC</th>
                  <th className="py-2 pr-2">Group ROC-AUC</th>
                  <th className="py-2 text-right">Brier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mora_model.comparativa_modelos.map((m, idx) => (
                  <tr key={m.modelo} className={idx === 0 ? 'bg-emerald-50/70 font-semibold' : ''}>
                    <td className="py-2.5 pr-2 text-slate-900">
                      {idx === 0 && <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-700" />}
                      {m.modelo}
                    </td>
                    <td className="py-2.5 pr-2 text-emerald-800">{m.time_roc_auc}</td>
                    <td className="py-2.5 pr-2 text-slate-700">{m.time_pr_auc}</td>
                    <td className="py-2.5 pr-2 text-slate-700">{m.group_roc_auc}</td>
                    <td className="py-2.5 text-right text-slate-600">{m.group_brier}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 className="mt-6 text-sm font-semibold text-slate-900">Comparativa Clustering No Supervisado</h4>
          <p className="text-xs text-slate-500">
            Selección: <strong>{clustering.algoritmo_seleccionado}</strong> (mejor Silhouette, Calinski-Harabasz y Davies-Bouldin)
          </p>
          <div className="mt-3 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clustering.evaluacion_modelos} margin={{ left: -10, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="modelo" tick={{ fontSize: 9 }} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [Number(v).toFixed(4), 'Silhouette']} />
                <Bar dataKey="silhouette" radius={[4, 4, 0, 0]}>
                  {clustering.evaluacion_modelos.map((e) => (
                    <Cell
                      key={e.modelo}
                      fill={e.modelo === clustering.algoritmo_seleccionado ? '#0B3B24' : '#94A3B8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Importancia Global de variables de mora */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-slate-900">Importancia Global de Variables (Riesgo de Mora)</h3>
          </div>
          <p className="text-xs text-slate-500">
            Coeficientes estandarizados: <span className="font-semibold text-rose-600">Rojo aumenta riesgo</span> ·{' '}
            <span className="font-semibold text-emerald-700">Verde protege contra mora</span>
          </p>
          <div className="mt-4 h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topFeatures} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="label" width={165} tick={{ fontSize: 10 }} />
                <ReferenceLine x={0} stroke="#475569" />
                <Tooltip formatter={(v) => [Number(v).toFixed(3), 'Coeficiente']} />
                <Bar dataKey="coef" radius={[4, 4, 4, 4]}>
                  {topFeatures.map((f) => (
                    <Cell key={f.feature} fill={f.coef > 0 ? '#E11D48' : '#16A34A'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Arquitectura de pesos del ICE */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">Arquitectura y Justificación de Pesos del ICE (0–100)</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {weightEntries.map((w) => (
            <div key={w.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">{w.label}</span>
                <span className="rounded-full bg-[#0B3B24] px-2.5 py-0.5 text-xs font-bold text-white">{w.pct}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-emerald-600" style={{ width: `${w.pct}%` }} />
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{w.justificacion}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
