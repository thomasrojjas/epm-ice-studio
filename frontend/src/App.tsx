import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bot,
  CheckCircle2,
  CloudRain,
  Database,
  Home,
  LayoutDashboard,
  RefreshCw,
  Smartphone,
  Zap,
} from 'lucide-react';
import { api } from './api';
import { AgentTab } from './components/AgentTab';
import { ClientAppTab } from './components/ClientAppTab';
import { ElNinoTab } from './components/ElNinoTab';
import { HouseholdTab } from './components/HouseholdTab';
import { MethodologyTab } from './components/MethodologyTab';
import { OverviewTab } from './components/OverviewTab';
import { EpmLanding } from './components/epm/landing';
import { EpmErrorBoundary, EpmModal, EpmToastProvider, useEpmToast } from './components/epm/ui';
import type { HealthResponse, OverviewResponse } from './types';

type Tab = 'overview' | 'household' | 'client_app' | 'elnino' | 'methodology' | 'agent';

function StudioShell() {
  const { push } = useEpmToast();
  const [surface, setSurface] = useState<'landing' | 'studio'>('landing');
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [selectedHousehold, setSelectedHousehold] = useState<string>('H15');
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  async function loadBackend() {
    try {
      const [ov, hl] = await Promise.all([api.overview(), api.health()]);
      setOverview(ov);
      setHealth(hl);
      setErrorModal(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErrorModal(msg);
      push('error', 'Excepción de conexión con el backend', 'No se pudo conectar con FastAPI en el puerto 8000.');
    }
  }

  useEffect(() => {
    loadBackend();
  }, []);

  // Escuchar navegación desde los botones de la Landing de Higgsfield
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ module?: string; household?: string }>).detail || {};
      if (detail.household) setSelectedHousehold(detail.household);
      if (detail.module === 'simulador') setTab('elnino');
      else if (detail.module === 'ficha') setTab('household');
      else if (detail.module === 'rigor') setTab('methodology');
      else if (detail.module === 'agente') setTab('agent');
      else if (detail.module === 'cliente') setTab('client_app');
      else setTab('overview');
      setSurface('studio');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      push('success', 'EPM ICE Studio activo', 'Conectado a los 22 hogares reales y al motor analítico local.');
    };
    window.addEventListener('epm:open-app', handler);
    return () => window.removeEventListener('epm:open-app', handler);
  }, [push]);

  if (surface === 'landing') {
    return <EpmLanding />;
  }

  const allIds = overview ? overview.households.map((h) => h.id_service) : [];
  const avgConsKwh = overview
    ? overview.elnino.muestra_22_hogares.consumo_mensual_total_kwh / Math.max(overview.households.length, 1)
    : 150;
  const avgIce = overview ? overview.ice.resumen_global.ice_promedio : 65;

  function openHousehold(id: string) {
    setSelectedHousehold(id);
    setTab('household');
  }

  function openAgentFor(id: string) {
    setSelectedHousehold(id);
    setTab('agent');
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5]">
      {/* Top Navbar limpio y ejecutivo */}
      <header className="sticky top-0 z-20 border-b border-emerald-900/10 bg-[#0B3B24] text-white shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSurface('landing');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/20"
              title="Volver a la Landing"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Landing
            </button>
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-epm-ice.png"
                alt="Logo EPM ICE Studio"
                className="h-8 w-8 rounded-xl bg-white object-cover p-0.5 shadow-2xs"
              />
              <div>
                <h1 className="text-sm font-bold tracking-tight">EPM ICE Studio</h1>
                <p className="text-[10px] text-emerald-200/80">Inteligencia Energética · 22 Hogares (H01–H22)</p>
              </div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1">
            {[
              { id: 'overview' as Tab, label: 'Panorama', icon: LayoutDashboard },
              { id: 'household' as Tab, label: `Ficha ${selectedHousehold}`, icon: Home },
              { id: 'client_app' as Tab, label: 'Vista Cliente (App + EMA)', icon: Smartphone },
              { id: 'elnino' as Tab, label: 'El Niño', icon: CloudRain },
              { id: 'methodology' as Tab, label: 'Rigor', icon: Award },
              { id: 'agent' as Tab, label: 'Agente IA', icon: Bot },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-white text-[#0B3B24] shadow-xs' : 'text-emerald-100 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAuditModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/25"
            >
              <Database className="h-3.5 w-3.5" /> Auditoría
            </button>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                health?.openai_configured
                  ? 'bg-emerald-400/20 text-emerald-200'
                  : 'bg-amber-400/20 text-amber-200'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {health?.openai_configured ? health.openai_model : 'Local'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!overview && !errorModal && (
          <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-500">
            Cargando Inteligencia Energética de los 22 hogares...
          </div>
        )}

        {overview && tab === 'overview' && (
          <OverviewTab
            data={overview}
            onSelectHousehold={openHousehold}
            onOpenAudit={() => setAuditModalOpen(true)}
            onCsvExported={() => push('success', 'CSV exportado', 'Se descargó epm_ice_resultados_22_hogares.csv')}
          />
        )}
        {overview && tab === 'household' && (
          <HouseholdTab
            selectedId={selectedHousehold}
            allIds={allIds}
            avgConsKwh={avgConsKwh}
            avgIce={avgIce}
            onSelectId={setSelectedHousehold}
            onAskAgent={openAgentFor}
          />
        )}
        {overview && tab === 'client_app' && (
          <ClientAppTab allIds={allIds} initialId={selectedHousehold} />
        )}
        {overview && tab === 'elnino' && (
          <ElNinoTab data={overview} onSelectHousehold={openHousehold} />
        )}
        {overview && tab === 'methodology' && <MethodologyTab data={overview} />}
        {overview && tab === 'agent' && (
          <AgentTab health={health} allIds={allIds} initialHousehold={selectedHousehold} />
        )}
      </main>

      {/* Modal de Auditoría y Normalización de Datos */}
      <EpmModal
        open={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
        eyebrow="Normalización en Carga de Base de Datos"
        title="Ajuste de consistencia contable aplicado a los resultados"
        size="lg"
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p>
            Durante la carga de nuestra base de datos, al cruzar el detalle de{' '}
            <code className="font-mono font-semibold">concepts</code> contra el total real a pagar (
            <code className="font-mono font-semibold">payment_value</code>), observamos que en las{' '}
            <strong>345 facturas</strong> el bloque de conceptos aparecía repetido 3 veces. Aplicamos una deduplicación controlada para asegurar consistencia 1:1 con el monto facturado.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
              <p className="text-xs font-bold uppercase text-rose-800">Si se omitía este ajuste (3×)</p>
              <p className="mt-1 text-xl font-extrabold text-rose-900">$75.055 COP</p>
              <p className="text-xs text-rose-800/80">Subsidios, multas reactivas e intereses quedarían triplicados frente a la factura real</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
              <p className="text-xs font-bold uppercase text-emerald-800">Con normalización aplicada (1:1)</p>
              <p className="mt-1 text-xl font-extrabold text-emerald-900">$25.018 COP</p>
              <p className="text-xs text-emerald-800/80">Coincidencia exacta con payment_value para cálculos y ahorros realistas</p>
            </div>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-600">
            <li><strong>Códigos H01–H22:</strong> identificadores anonimizados de los 22 hogares reales entregados por EPM (columna <code className="font-mono">id_service</code>).</li>
            <li><strong>Normalización temporal:</strong> hogares con 11–12 meses y 18 meses se estandarizaron a base mensual (720 h).</li>
            <li><strong>Estratos subsidiados:</strong> los 22 hogares corresponden a estratos 1–3 (límite de subsistencia 130 kWh/mes UPME).</li>
            <li><strong>Cero data leakage:</strong> el modelo de mora usa exclusivamente variables previas al vencimiento (296 facturas).</li>
          </ul>
        </div>
      </EpmModal>

      {/* Modal de Excepción / Error de Conexión */}
      <EpmModal
        open={Boolean(errorModal)}
        onClose={() => setErrorModal(null)}
        eyebrow="Manejo de Excepciones"
        title="No se pudo conectar con el servidor local FastAPI"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setErrorModal(null)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cerrar
            </button>
            <button
              onClick={loadBackend}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3B24] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reintentar conexión
            </button>
          </div>
        }
      >
        <div className="flex items-start gap-3 text-sm text-slate-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div className="space-y-2">
            <p>El servidor analítico en <code className="font-mono">http://127.0.0.1:8000</code> no respondió.</p>
            <p className="rounded-lg bg-slate-100 p-2.5 font-mono text-xs text-rose-700">{errorModal}</p>
            <p className="text-xs text-slate-500">
              Verifica que <code className="font-mono font-semibold">start_mvp.ps1</code> esté ejecutándose en tu PC y presiona Reintentar.
            </p>
          </div>
        </div>
      </EpmModal>
    </div>
  );
}

export default function App() {
  return (
    <EpmErrorBoundary>
      <EpmToastProvider>
        <StudioShell />
      </EpmToastProvider>
    </EpmErrorBoundary>
  );
}
