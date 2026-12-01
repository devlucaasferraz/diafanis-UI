import { EventType } from "./event-type.enum";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCalendarEvents } from "./useCalendarEvents";
import {
  fetchCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from "./api";
import type { AgendaEvent } from "./calendar-api.types";
const auth = vi.hoisted(() => ({
  user: { id: "user-a", escritorio_id: "office-a", role: "GESTOR" },
}));
vi.mock("@/features/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("./api", () => ({
  fetchCalendarEvents: vi.fn(),
  createCalendarEvent: vi.fn(),
  updateCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
}));
function event(id: string, day = 24): AgendaEvent {
  return {
    id,
    titulo: id,
    tipo_evento: EventType.REUNIAO,
    dia_inteiro: false,
    data_inicio: new Date(2026, 10, day, 9).toISOString(),
    data_fim: new Date(2026, 10, day, 10).toISOString(),
  };
}
function deferred<T>() {
  let resolve!: (data: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const first = { start: new Date(2026, 10, 23), end: new Date(2026, 10, 29) };
const second = { start: new Date(2026, 10, 30), end: new Date(2026, 11, 6) };
beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: "user-a", escritorio_id: "office-a", role: "GESTOR" };
});
describe("Carregamento e cache de calendário", () => {
  it("reutiliza a semana visitada e não exibe os eventos da semana anterior durante uma busca", async () => {
    const pending = deferred<AgendaEvent[]>();
    vi.mocked(fetchCalendarEvents)
      .mockResolvedValueOnce([event("a")])
      .mockReturnValueOnce(pending.promise);
    const { result, rerender } = renderHook(
      ({ start, end }) => useCalendarEvents(start, end),
      { initialProps: first },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.events[0].id).toBe("a");
    rerender(second);
    expect(result.current.loading).toBe(true);
    expect(result.current.events).toEqual([]);
    await act(async () => pending.resolve([]));
    rerender(first);
    expect(result.current.loading).toBe(false);
    expect(result.current.events[0].id).toBe("a");
    expect(fetchCalendarEvents).toHaveBeenCalledTimes(2);
  });
  it("reaproveita a resposta do mês para uma semana inteiramente contida nele", async () => {
    vi.mocked(fetchCalendarEvents).mockResolvedValue([event("a")]);
    const { result, rerender } = renderHook(
      ({ start, end }) => useCalendarEvents(start, end),
      {
        initialProps: {
          start: new Date(2026, 9, 26),
          end: new Date(2026, 11, 6),
        },
      },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender(first);
    expect(result.current.events[0].id).toBe("a");
    expect(fetchCalendarEvents).toHaveBeenCalledTimes(1);
  });
  it("descarta respostas antigas que chegam depois da troca de período", async () => {
    const old = deferred<AgendaEvent[]>(),
      recent = deferred<AgendaEvent[]>();
    vi.mocked(fetchCalendarEvents)
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(recent.promise);
    const { result, rerender } = renderHook(
      ({ start, end }) => useCalendarEvents(start, end),
      { initialProps: first },
    );
    rerender(second);
    await act(async () => recent.resolve([event("recent", 31)]));
    await act(async () => old.resolve([event("old")]));
    expect(result.current.events.map((item) => item.id)).toEqual(["recent"]);
    expect(vi.mocked(fetchCalendarEvents).mock.calls[0][2]?.aborted).toBe(true);
  });
  it.each([
    {
      label: "conta",
      next: { id: "user-b", escritorio_id: "office-b", role: "GESTOR" },
    },
    {
      label: "escritório",
      next: { id: "user-a", escritorio_id: "office-b", role: "GESTOR" },
    },
    {
      label: "perfil",
      next: { id: "user-a", escritorio_id: "office-a", role: "ADVOGADO" },
    },
  ])(
    "isola o cache ao mudar $label e limpa os dados antigos imediatamente",
    async ({ next }) => {
      const pending = deferred<AgendaEvent[]>();
      vi.mocked(fetchCalendarEvents)
        .mockResolvedValueOnce([event("private")])
        .mockReturnValueOnce(pending.promise);
      const { result, rerender } = renderHook(() =>
        useCalendarEvents(first.start, first.end),
      );
      await waitFor(() => expect(result.current.loading).toBe(false));
      auth.user = next;
      rerender();
      expect(result.current.events).toEqual([]);
      expect(result.current.loading).toBe(true);
      await act(async () => pending.resolve([]));
      expect(result.current.events).toEqual([]);
      expect(fetchCalendarEvents).toHaveBeenCalledTimes(2);
    },
  );
  it("aplica somente a criação confirmada sem refazer a leitura da agenda", async () => {
    vi.mocked(fetchCalendarEvents).mockResolvedValue([event("existing")]);
    const { result } = renderHook(() =>
      useCalendarEvents(first.start, first.end),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    const input = {
      titulo: "new",
      tipo_evento: EventType.REUNIAO,
      data_inicio: event("new", 25).data_inicio,
      data_fim: event("new", 25).data_fim,
      dia_inteiro: false,
    };
    vi.mocked(createCalendarEvent).mockRejectedValueOnce(
      new Error("Falha de escrita"),
    );
    await act(async () => {
      await expect(result.current.create(input)).rejects.toThrow(
        "Falha de escrita",
      );
    });
    expect(result.current.events).toHaveLength(1);
    vi.mocked(createCalendarEvent).mockResolvedValueOnce(event("new", 25));
    await act(async () => {
      await result.current.create(input);
    });
    expect(result.current.events.map((item) => item.id)).toEqual([
      "existing",
      "new",
    ]);
    expect(fetchCalendarEvents).toHaveBeenCalledTimes(1);
  });
});

it("atualiza e remove somente após confirmação, preservando dados em falhas", async () => {
  vi.mocked(fetchCalendarEvents).mockResolvedValue([event("existing")]);
  const { result } = renderHook(() =>
    useCalendarEvents(first.start, first.end),
  );
  await waitFor(() => expect(result.current.loading).toBe(false));
  const changed = { ...event("existing"), titulo: "Reunião revisada" };
  vi.mocked(updateCalendarEvent).mockRejectedValueOnce(new Error("Sem acesso"));
  await act(async () => {
    await expect(result.current.update(changed.id, changed)).rejects.toThrow(
      "Sem acesso",
    );
  });
  expect(result.current.events[0].titulo).toBe("existing");
  vi.mocked(updateCalendarEvent).mockResolvedValueOnce(changed);
  await act(async () => {
    await result.current.update(changed.id, changed);
  });
  expect(result.current.events[0].titulo).toBe("Reunião revisada");
  vi.mocked(deleteCalendarEvent).mockRejectedValueOnce(new Error("Sem acesso"));
  await act(async () => {
    await expect(result.current.remove(changed.id)).rejects.toThrow(
      "Sem acesso",
    );
  });
  expect(result.current.events).toHaveLength(1);
  vi.mocked(deleteCalendarEvent).mockResolvedValueOnce(undefined);
  await act(async () => {
    await result.current.remove(changed.id);
  });
  expect(result.current.events).toEqual([]);
  expect(fetchCalendarEvents).toHaveBeenCalledTimes(1);
});
