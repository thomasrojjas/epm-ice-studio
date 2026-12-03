import type {
  AgentChatResponse,
  HealthResponse,
  Household,
  OverviewResponse,
  SimulationResponse,
} from './types';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => fetchJson<HealthResponse>('/api/health'),
  overview: () => fetchJson<OverviewResponse>('/api/overview'),
  household: (id: string) => fetchJson<Household>(`/api/households/${id}`),
  simulateElNino: (adoption_pct: number, efficiency_multiplier: number) =>
    fetchJson<SimulationResponse>('/api/simulate-elnino', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adoption_pct, efficiency_multiplier }),
    }),
  agentChat: (payload: {
    messages: Array<{ role: string; content: string }>;
    mode: string;
    household_id?: string | null;
  }) =>
    fetchJson<AgentChatResponse>('/api/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};
