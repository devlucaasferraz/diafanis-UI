import { EventType } from "./event-type.enum";
import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  fetchCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from "./api";
import { apiFetch, parseApiError } from "@/shared/api-client";
vi.mock("@/shared/api-client", () => ({
  apiFetch: vi.fn(),
  parseApiError: vi.fn(async () => new Error("Escopo insuficiente")),
  getApiBaseUrl: () => "https://api.diafanis.app.br",
}));
const item = {
  id: "real-event",
  titulo: "Reunião",
  tipo_evento: EventType.REUNIAO,
  data_inicio: "2026-11-24T12:00:00Z",
  data_fim: "2026-11-24T13:00:00Z",
  dia_inteiro: false,
};
const response = (data: unknown) =>
  new Response(JSON.stringify(data), { status: 200 });
beforeEach(() => vi.clearAllMocks());
describe("Contrato HTTP da agenda", () => {
  it("percorre páginas da API e repassa o cancelamento", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce(
        response({
          results: [item],
          next: "https://api.diafanis.app.br/api/eventos/?page=2",
        }),
      )
      .mockResolvedValueOnce(
        response({ results: [{ ...item, id: "second" }], next: null }),
      );
    const controller = new AbortController();
    const result = await fetchCalendarEvents(
      new Date(2026, 10, 23),
      new Date(2026, 10, 29),
      controller.signal,
    );
    expect(result).toHaveLength(2);
    expect(apiFetch).toHaveBeenLastCalledWith("/api/eventos/?page=2", {
      signal: controller.signal,
    });
  });
  it("recusa páginas externas sem transmitir credenciais", async () => {
    vi.mocked(apiFetch).mockResolvedValue(
      response({ results: [], next: "https://outro.example/api/eventos/" }),
    );
    await expect(fetchCalendarEvents(new Date(), new Date())).rejects.toThrow(
      "Paginação inválida",
    );
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
  it("propaga a negação de acesso sem substituir por demonstrações", async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response("{}", { status: 403 }));
    await expect(fetchCalendarEvents(new Date(), new Date())).rejects.toThrow(
      "Escopo insuficiente",
    );
    expect(parseApiError).toHaveBeenCalled();
  });
  it("envia datas ISO e só confirma criação após resposta válida", async () => {
    vi.mocked(apiFetch).mockResolvedValue(response(item));
    const { id: _id, ...input } = item;
    expect(await createCalendarEvent(input)).toEqual(item);
    expect(apiFetch).toHaveBeenCalledWith(
      "/api/eventos/",
      expect.objectContaining({ method: "POST", body: JSON.stringify(input) }),
    );
    vi.mocked(apiFetch).mockResolvedValue(response({}));
    await expect(createCalendarEvent(input)).rejects.toThrow();
  });
});

describe("Atualização e exclusão HTTP", () => {
  it("confirma a atualização por PATCH e propaga falhas na exclusão", async () => {
    const { id, ...input } = item;
    vi.mocked(apiFetch).mockResolvedValueOnce(response(item));
    expect(await updateCalendarEvent(id, input)).toEqual(item);
    expect(apiFetch).toHaveBeenCalledWith(
      "/api/eventos/real-event/",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify(input) }),
    );
    vi.mocked(apiFetch).mockResolvedValueOnce(
      new Response(null, { status: 403 }),
    );
    await expect(deleteCalendarEvent(id)).rejects.toThrow(
      "Escopo insuficiente",
    );
    vi.mocked(apiFetch).mockResolvedValueOnce(
      new Response(null, { status: 204 }),
    );
    await expect(deleteCalendarEvent(id)).resolves.toBeUndefined();
    expect(apiFetch).toHaveBeenLastCalledWith("/api/eventos/real-event/", {
      method: "DELETE",
    });
  });
});
