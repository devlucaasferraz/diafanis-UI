import { apiFetch, getApiBaseUrl, parseApiError } from '@/shared/api-client';
import {
  calendarEventSchema,
  type AgendaEvent,
  type EventInput,
} from './calendar-api.types';
import { dateKey, addDays } from './calendar-dates';
export async function fetchCalendarEvents(
  start: Date,
  end: Date,
  signal?: AbortSignal,
): Promise<AgendaEvent[]> {
  // Buffer civil dates because API date filters run in the server timezone.
  let path: string | null =
    `/api/eventos/?${new URLSearchParams({ inicio: dateKey(addDays(start, -1)), fim: dateKey(addDays(end, 1)) })}`;
  const events: AgendaEvent[] = [],
    visited = new Set<string>();
  while (path) {
    if (visited.has(path)) throw new Error('Paginação inválida no calendário.');
    visited.add(path);
    const response = await apiFetch(path, { signal });
    if (!response.ok) throw await parseApiError(response);
    const data = await response.json();
    const parsed = calendarEventSchema
      .array()
      .safeParse(Array.isArray(data) ? data : data?.results);
    if (!parsed.success)
      throw new Error('A API retornou eventos em formato inválido.');
    events.push(...parsed.data);
    if (!Array.isArray(data) && data.next) {
      const next = new URL(data.next, getApiBaseUrl());
      if (
        next.origin !== new URL(getApiBaseUrl()).origin ||
        next.pathname !== '/api/eventos/'
      )
        throw new Error('Paginação inválida no calendário.');
      path = next.pathname + next.search;
    } else path = null;
  }
  return events;
}
export async function createCalendarEvent(input: EventInput) {
  const response = await apiFetch('/api/eventos/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await parseApiError(response);
  const parsed = calendarEventSchema.safeParse(await response.json());
  if (!parsed.success)
    throw new Error(
      'Não foi possível confirmar os dados do evento criado. Atualize a agenda antes de tentar novamente.',
    );
  return parsed.data;
}

export async function updateCalendarEvent(id: string, input: EventInput) {
  const response = await apiFetch(`/api/eventos/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await parseApiError(response);
  const parsed = calendarEventSchema.safeParse(await response.json());
  if (!parsed.success)
    throw new Error('Não foi possível confirmar o evento atualizado.');
  return parsed.data;
}
export async function deleteCalendarEvent(id: string) {
  const response = await apiFetch(`/api/eventos/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
  });
  if (!response.ok) throw await parseApiError(response);
}
