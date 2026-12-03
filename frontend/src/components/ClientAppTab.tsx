import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Droplets,
  Flame,
  Lightbulb,
  MessageCircle,
  Send,
  Smartphone,
  Sparkles,
  Tv,
  WashingMachine,
  Wind,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import type { Household } from '../types';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  time: string;
}

const DEMO_PERSONAS: Record<string, { nombre: string; etiqueta: string; barrio: string }> = {
  H19: { nombre: 'Familia Gómez (C19)', etiqueta: 'Alto consumo · Pasa tope 130 kWh', barrio: 'Medellín · Estrato 2' },
  H15: { nombre: 'Familia Restrepo (C15)', etiqueta: 'Paneles solares · Multa reactiva + mora', barrio: 'Medellín · Estrato 2' },
  H08: { nombre: 'Familia Ospina (C08)', etiqueta: 'Hogar referente · ICE Excelente', barrio: 'Medellín · Estrato 3' },
  H02: { nombre: 'Familia Morales (C02)', etiqueta: 'Riesgo de mora · Motores/Reactiva', barrio: 'Medellín · Estrato 1' },
};

function nowTime() {
  return new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function buildProactiveEmaMessage(h: Household): string {
  const exceso = Math.max(0, Math.round(h.cons_mensual_norm_kwh - 130));
  if (h.id_service === 'H15' || h.facturas_mora_corte >= 3) {
    return `¡Hola! Soy EMA de EPM 💚. Revisando tu medidor inteligente (${h.id_service}) vimos que tu Nota de Energía está en ${h.ice_score}/100. Detectamos un cobro extra de ~$${Math.round(h.reactiva_cobro_prom_cop).toLocaleString('es-CO')} al mes por energía reactiva y ${h.facturas_mora_corte} factura(s) pendientes. Si corregimos esto con un técnico de EPM a tu puerta y pasamos a Energía Prepago, puedes ahorrar ~$${Math.round(h.elnino_ahorro_cop_mes).toLocaleString('es-CO')}/mes. ¿Te explico cómo activarlo hoy?`;
  }
  if (exceso > 25) {
    return `¡Hola! Soy EMA de EPM 💚. Este mes tu hogar (${h.id_service}) consumió ${Math.round(h.cons_mensual_norm_kwh)} kWh — es decir, ${exceso} kWh por encima de los 130 kWh con subsidio (esos kWh extra se cobran a tarifa plena). Con 3 cambios sencillos puedes ahorrar ~$${Math.round(h.elnino_ahorro_cop_mes).toLocaleString('es-CO')} pesos al mes y cuidar ${h.elnino_agua_m3_anual} m³ de agua en El Niño. ¿Quieres ver en qué se te está yendo la luz?`;
  }
  return `¡Hola! Soy EMA de EPM 💚. ¡Muy bien! Tu hogar (${h.id_service}) tiene una Nota de Energía de ${h.ice_score}/100 (${h.ice_band}). Aun así, detectamos que puedes ahorrar ~$${Math.round(h.elnino_ahorro_cop_mes).toLocaleString('es-CO')} pesos al mes bajando un poco tu consumo entre 6 y 9 p.m. para proteger nuestros embalses en El Niño. ¿En qué te puedo ayudar hoy?`;
}

export function ClientAppTab({
  allIds,
  initialId,
}: {
  allIds: string[];
  initialId: string;
}) {
  const [accountId, setAccountId] = useState<string>(DEMO_PERSONAS[initialId] ? initialId : 'H19');
  const [detail, setDetail] = useState<Household | null>(null);
  const [checkedActions, setCheckedActions] = useState<Record<number, boolean>>({ 0: true });
  const [modalOffer, setModalOffer] = useState<{ title: string; desc: string } | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.household(accountId).then((h) => {
      setDetail(h);
      setCheckedActions({ 0: true });
      setMessages([
        {
          role: 'assistant',
          content: buildProactiveEmaMessage(h),
          time: nowTime(),
        },
      ]);
    });
  }, [accountId]);

  async function sendWhatsApp(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending || !detail) return;
    const next: ChatMsg[] = [...messages, { role: 'user', content: trimmed, time: nowTime() }];
    setMessages(next);
    setInput('');
    setSending(true);
    try {
      const res = await api.agentChat({
        messages: next.map((m) => ({ role: m.role, content: m.content })),
        mode: 'asesor_hogar',
        household_id: detail.id_service,
      });
      setMessages([...next, { role: 'assistant', content: res.reply, time: nowTime() }]);
    } catch {
      setMessages([
        ...next,
        {
          role: 'assistant',
          content: 'En este momento no pude conectarme con el servidor de EMA. Intenta nuevamente en unos segundos.',
          time: nowTime(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  if (!detail) {
    return <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-500">Cargando experiencia del cliente...</div>;
  }

  const persona = DEMO_PERSONAS[detail.id_service] || {
    nombre: `Hogar ${detail.id_service} (${detail.id_account})`,
    etiqueta: detail.cluster_name,
    barrio: 'Antioquia · Estrato subsidiado',
  };

  const subsistenciaPct = Math.min(100, Math.round((detail.cons_mensual_norm_kwh / 130) * 100));
  const overSubsistencia = Math.max(0, Math.round(detail.cons_mensual_norm_kwh - 130));
  const selectedRatio =
    Object.values(checkedActions).filter(Boolean).length / Math.max(detail.elnino_acciones.length, 1);
  const dynamicSavingsCop = Math.round(detail.elnino_ahorro_cop_mes * Math.max(0.35, selectedRatio));

  const simpleUses = [
    { label: 'Refrigeración y carga base 24h', pct: detail.nilm_base_pct, icon: Wind, color: 'bg-emerald-700' },
    { label: 'Lavadora y motores', pct: detail.nilm_motores_pct, icon: WashingMachine, color: 'bg-amber-500' },
    { label: 'Ducha y picos altos', pct: detail.nilm_picos_pct, icon: Flame, color: 'bg-rose-500' },
    { label: 'Iluminación y TV nocturna', pct: detail.nilm_noche_pct, icon: Tv, color: 'bg-cyan-600' },
  ];

  const clientQuickReplies = [
    '¿Por qué me llegó tan cara la factura?',
    '¿Cómo puedo bajar de los 130 kWh subsidiados?',
    'Explícame cómo funciona Energía Prepago',
    '¿Qué me cubre EPM a tu puerta y cuánto cuesta?',
  ];

  return (
    <div className="space-y-6">
      {/* Selector de cuenta real para simular el uso ciudadano */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Simulador de Uso Real · Cuentas Reales del Reto
            </p>
            <h2 className="text-base font-bold text-slate-900">
              Así vive una familia de EPM su Puntaje ICE en la App "EPM Estamos Ahí" y en WhatsApp con EMA
            </h2>
          </div>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
          >
            {allIds.map((id) => (
              <option key={id} value={id}>
                Cuenta real: {id} {DEMO_PERSONAS[id] ? `— ${DEMO_PERSONAS[id].nombre}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(DEMO_PERSONAS).map(([id, p]) => (
            <button
              key={id}
              onClick={() => setAccountId(id)}
              className={`rounded-xl border p-2.5 text-left transition ${
                accountId === id
                  ? 'border-[#0B3B24] bg-emerald-50 ring-1 ring-[#0B3B24]'
                  : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100'
              }`}
            >
              <p className="text-xs font-bold text-slate-900">{p.nombre}</p>
              <p className="text-[11px] text-slate-600">{p.etiqueta}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Dos columnas: Izquierda = App Móvil EPM Estamos Ahí | Derecha = Chat WhatsApp EMA */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Mockup realista de App Móvil "EPM Estamos Ahí" */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-full max-w-[400px] overflow-hidden rounded-[34px] border-[8px] border-slate-900 bg-[#F4F7F5] shadow-xl">
            {/* Barra superior del teléfono */}
            <div className="bg-[#0B3B24] px-5 pt-4 pb-5 text-white">
              <div className="flex items-center justify-between text-[11px] text-emerald-200">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Smartphone className="h-3.5 w-3.5" /> App EPM Estamos Ahí
                </span>
                <span>{detail.id_account}</span>
              </div>
              <p className="mt-2 text-base font-bold">Hola, {persona.nombre.split(' (')[0]}</p>
              <p className="text-[11px] text-emerald-200/80">{persona.barrio}</p>

              {/* Tarjeta Semáforo ICE en simple */}
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/12 p-3.5">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-emerald-200">Tu Nota de Energía</p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold">{detail.ice_score}</span>
                    <span className="text-xs text-emerald-200">/ 100</span>
                  </div>
                  <p className="text-xs font-semibold text-emerald-300">{detail.ice_band}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-emerald-200">Ahorro posible</p>
                  <p className="text-lg font-extrabold text-amber-300">
                    ${dynamicSavingsCop.toLocaleString('es-CO')}
                  </p>
                  <p className="text-[10px] text-emerald-100">COP cada mes</p>
                </div>
              </div>
            </div>

            {/* Contenido interno de la App */}
            <div className="space-y-4 p-4">
              {/* Termómetro de consumo subsidiado (130 kWh) */}
              <div className="rounded-2xl bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="inline-flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5 text-amber-500" /> Tu consumo este mes
                  </span>
                  <span>{Math.round(detail.cons_mensual_norm_kwh)} kWh</span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${overSubsistencia > 0 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                    style={{ width: `${subsistenciaPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600">
                  {overSubsistencia > 0 ? (
                    <>
                      Superaste en <strong>{overSubsistencia} kWh</strong> el límite con subsidio (130 kWh). Ese excedente se factura a tarifa plena.
                    </>
                  ) : (
                    <>¡Excelente! Te mantienes dentro de los <strong>130 kWh con subsidio</strong> de tu estrato.</>
                  )}
                </p>
              </div>

              {/* Alerta si hay multa reactiva o mora */}
              {(detail.facturas_mora_corte > 0 || detail.reactiva_cobro_prom_cop > 3000) && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <p className="font-bold">Aviso importante en tu factura</p>
                    <p className="mt-0.5 text-[11px]">
                      {detail.facturas_mora_corte > 0 && `Tienes ${detail.facturas_mora_corte} factura(s) vencida(s). `}
                      {detail.reactiva_cobro_prom_cop > 3000 &&
                        `Estás pagando ~$${Math.round(detail.reactiva_cobro_prom_cop).toLocaleString('es-CO')}/mes extra por motores/electrodomésticos ineficientes.`}
                    </p>
                  </div>
                </div>
              )}

              {/* ¿En qué se utilizó tu energía? (NILM sin jerga) */}
              <div className="rounded-2xl bg-white p-3.5 shadow-2xs">
                <p className="text-xs font-bold text-slate-800">¿En qué se utilizó tu energía?</p>
                <div className="mt-2.5 space-y-2">
                  {simpleUses.map((u) => {
                    const Icon = u.icon;
                    return (
                      <div key={u.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                            <Icon className="h-3.5 w-3.5 text-slate-500" /> {u.label}
                          </span>
                          <span className="font-bold text-slate-900">{Math.round(u.pct)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${u.color}`} style={{ width: `${Math.min(100, u.pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Checklist interactivo El Niño */}
              <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-emerald-50 p-3.5 border border-cyan-200/70">
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Droplets className="h-3.5 w-3.5 text-cyan-700" /> Tu reto para ahorrar y cuidar el agua
                </p>
                <div className="mt-2 space-y-1.5">
                  {detail.elnino_acciones.map((acc, i) => (
                    <label key={i} className="flex cursor-pointer items-start gap-2 text-[11px] text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedActions[i])}
                        onChange={() => setCheckedActions((prev) => ({ ...prev, [i]: !prev[i] }))}
                        className="mt-0.5 accent-emerald-700"
                      />
                      <span>{acc}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Botón de oferta recomendada en 1 clic */}
              <div className="rounded-2xl bg-white p-3.5 shadow-2xs">
                <p className="flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Lightbulb className="h-3.5 w-3.5 text-emerald-700" /> Recomendado para ti
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-900">{detail.portafolio_top3[0].producto}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Ahorro estimado: <strong>${Math.round(detail.portafolio_top3[0].ahorro_cop_mes).toLocaleString('es-CO')} COP/mes</strong>
                </p>
                <button
                  onClick={() =>
                    setModalOffer({
                      title: detail.portafolio_top3[0].producto,
                      desc: detail.portafolio_top3[0].justificacion,
                    })
                  }
                  className="mt-2.5 w-full rounded-xl bg-[#1B8F4E] py-2 text-xs font-bold text-white transition hover:bg-[#0B3B24]"
                >
                  Solicitar en 1 clic (sin filas)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Simulador en vivo de EMA WhatsApp (302 300 01 15) */}
        <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-xs">
          {/* Cabecera estilo WhatsApp Oficial EPM */}
          <div className="flex items-center justify-between bg-[#075E54] px-5 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-200">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold flex items-center gap-1.5">
                  EMA · Asesora Virtual EPM
                  <span className="rounded-full bg-emerald-400/25 px-2 py-0.5 text-[10px] font-semibold">Oficial</span>
                </p>
                <p className="text-[11px] text-emerald-100/80">WhatsApp 302 300 01 15 · Cuenta activa: {detail.id_service} (en vivo con gpt-4.1)</p>
              </div>
            </div>
          </div>

          {/* Área de mensajes WhatsApp */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#ECE5DD] p-4 min-h-[420px] max-h-[540px]">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-2xs whitespace-pre-wrap ${
                    m.role === 'user' ? 'bg-[#DCF8C6] text-slate-900' : 'bg-white text-slate-800'
                  }`}
                >
                  <p>{m.content}</p>
                  <p className="mt-1 text-right text-[10px] text-slate-400">{m.time}</p>
                </div>
              </div>
            ))}
            {sending && (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs text-slate-500 shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-emerald-700" /> EMA está escribiendo...
              </div>
            )}
          </div>

          {/* Respuestas rápidas del cliente */}
          <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
            {clientQuickReplies.map((q) => (
              <button
                key={q}
                disabled={sending}
                onClick={() => sendWhatsApp(q)}
                className="rounded-full border border-emerald-700/20 bg-white px-3 py-1 text-[11px] font-medium text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input de WhatsApp */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendWhatsApp(input);
            }}
            className="flex gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Escribe como ${persona.nombre.split(' (')[0]}...`}
              className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:border-emerald-600 focus:bg-white"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center justify-center rounded-full bg-[#075E54] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0B3B24] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Modal de confirmación de solicitud desde la App */}
      {modalOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900">Solicitud registrada en EPM</h3>
            </div>
            <p className="mt-2 text-sm font-semibold text-emerald-900">{modalOffer.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{modalOffer.desc}</p>
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
              Te enviaremos confirmación a tu WhatsApp registrado (EMA 302 300 01 15) para la cuenta <strong>{detail.id_account}</strong>.
            </p>
            <button
              onClick={() => setModalOffer(null)}
              className="mt-4 w-full rounded-xl bg-[#0B3B24] py-2.5 text-xs font-bold text-white hover:bg-emerald-900"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
