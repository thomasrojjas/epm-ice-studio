import { useState, type ReactNode } from 'react';
import { Bot, Cpu, Send, Sparkles, User, Wrench } from 'lucide-react';
import { api } from '../api';
import type { HealthResponse } from '../types';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  tools_used?: Array<{ tool: string; args: Record<string, unknown> }>;
  model?: string;
  live_openai?: boolean;
}

const QUICK_PROMPTS = [
  '¿Por qué el hogar H15 tiene el ICE más bajo y qué plan integrado le recomiendas?',
  'Dame el Top 5 de hogares prioritarios para intervenir en El Niño con sus cifras.',
  'Compara los arquetipos de consumo y explica qué nuevos productos debería lanzar EPM.',
  'Redacta un mensaje cercano de WhatsApp para el hogar H19 explicándole cómo bajar su factura.',
];

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[11px] text-slate-900">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return <h4 key={i} className="pt-1 text-sm font-bold text-[#0B3B24]">{renderInline(trimmed.slice(4))}</h4>;
        }
        if (trimmed.startsWith('## ')) {
          return <h3 key={i} className="pt-1 text-base font-bold text-[#0B3B24]">{renderInline(trimmed.slice(3))}</h3>;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="text-emerald-700">•</span>
              <span>{renderInline(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export function AgentTab({
  health,
  allIds,
  initialHousehold,
}: {
  health: HealthResponse | null;
  allIds: string[];
  initialHousehold: string;
}) {
  const [mode, setMode] = useState<'analista_epm' | 'asesor_hogar'>('analista_epm');
  const [householdId, setHouseholdId] = useState<string>(initialHousehold);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'assistant',
      content:
        'Hola, soy el Agente Energético Local de **EPM ICE Studio** (`gpt-4.1`). Estoy conectado directamente a los datos reales de los 22 hogares (ICE, NILM, modelo de mora, portafolio y simulador El Niño). Pregúntame lo que necesites o usa uno de los atajos de la izquierda.',
    },
  ]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const nextMessages: Msg[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    try {
      const res = await api.agentChat({
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        mode,
        household_id: householdId || null,
      });
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: res.reply,
          tools_used: res.tools_used,
          model: res.model,
          live_openai: res.live_openai,
        },
      ]);
    } catch (err) {
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: `Error consultando al agente local: ${err instanceof Error ? err.message : String(err)}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      {/* Panel lateral de configuración del agente */}
      <div className="space-y-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs lg:col-span-1">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-emerald-700" />
          <h3 className="text-sm font-bold text-slate-900">Agente Local ChatGPT</h3>
        </div>

        <div className="rounded-xl bg-slate-50 p-3 text-xs">
          <p className="text-slate-500">Estado OpenAI</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {health?.openai_configured ? (
              <span className="text-emerald-700">● Conectado ({health.openai_model})</span>
            ) : (
              <span className="text-amber-700">● Modo local (falta OPENAI_API_KEY en .env)</span>
            )}
          </p>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600">Rol del Agente</label>
          <div className="mt-1.5 grid grid-cols-1 gap-2">
            <button
              onClick={() => setMode('analista_epm')}
              className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                mode === 'analista_epm'
                  ? 'border-[#0B3B24] bg-[#0B3B24] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Analista Estratégico EPM
              <span className="block text-[10px] font-normal opacity-80">Técnico, cartera y estrategia El Niño</span>
            </button>
            <button
              onClick={() => setMode('asesor_hogar')}
              className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                mode === 'asesor_hogar'
                  ? 'border-[#0B3B24] bg-[#0B3B24] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Asesor del Hogar
              <span className="block text-[10px] font-normal opacity-80">Lenguaje ciudadano para familias E1–E3</span>
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600">Hogar en foco (opcional)</label>
          <select
            value={householdId}
            onChange={(e) => setHouseholdId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="">Todos los hogares (cartera completa)</option>
            {allIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 pt-2">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3 w-3" /> Consultas rápidas
          </p>
          {QUICK_PROMPTS.map((p, idx) => (
            <button
              key={idx}
              onClick={() => send(p)}
              disabled={loading}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left text-xs text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Ventana de chat */}
      <div className="flex h-[640px] flex-col rounded-2xl border border-emerald-900/10 bg-white shadow-xs lg:col-span-3">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B3B24] text-white">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[84%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#0B3B24] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {m.role === 'assistant' ? <FormattedMessage text={m.content} /> : m.content}
                {m.tools_used && m.tools_used.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                      <Wrench className="h-3 w-3" /> Tools consultadas:
                    </span>
                    {m.tools_used.map((t, k) => (
                      <span
                        key={k}
                        className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900"
                      >
                        {t.tool}({Object.values(t.args).join(', ')})
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {m.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Bot className="h-4 w-4 animate-pulse text-emerald-700" /> Consultando datos y razonando...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex gap-2 border-t border-slate-200 p-4"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregunta sobre cualquier hogar (H01–H22), ICE, mora, NILM o El Niño..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-600 focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3B24] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> Enviar
          </button>
        </form>
      </div>
    </div>
  );
}
