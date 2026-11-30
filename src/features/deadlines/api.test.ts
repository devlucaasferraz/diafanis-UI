import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchCourts,
  saveDeadline,
  simulateDeadline,
  UnconfirmedDeadlineError,
  type Calculation,
} from "./api";
import { ApiError } from "@/shared/api-client";
const id = "00000000-0000-4000-8000-000000000001";
const court = {
  id,
  nome: "Petrolina",
  uf: "PE",
  tribunal: "TJPE",
  ativo: true,
};
const input = {
  comarca: id,
  data_intimacao: "2026-11-24",
  quantidade_dias: 5,
  tipo_contagem: "DIAS_UTEIS" as const,
};
const result = {
  data_inicio_contagem: "2026-11-25",
  data_vencimento: "2026-12-01",
  memoria_calculo: {
    ...input,
    comarca: "Petrolina/PE",
    feriados_considerados: [],
  },
};
const calculation: Calculation = { input, court, result };
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
afterEach(() => vi.unstubAllGlobals());
describe("Contrato de prazos", () => {
  it("carrega todas as páginas e restringe os tribunais da primeira entrega", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        reply({ results: [court], next: "/api/comarcas/?page=2" }),
      )
      .mockResolvedValueOnce(
        reply({
          results: [
            {
              ...court,
              id: "00000000-0000-4000-8000-000000000002",
              tribunal: "TRT6",
            },
          ],
          next: null,
        }),
      );
    vi.stubGlobal("fetch", fetch);
    expect(await fetchCourts()).toEqual([court]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
    expect(fetch.mock.calls[0][1].headers.get("X-Requested-With")).toBe(
      "XMLHttpRequest",
    );
  });
  it("recusa paginação externa", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          reply({
            results: [court],
            next: "https://outro.example/api/comarcas/",
          }),
        ),
    );
    await expect(fetchCourts()).rejects.toThrow("Paginação inválida");
  });
  it("encaminha simulação sem IDs ou feriados locais inventados", async () => {
    const fetch = vi.fn().mockResolvedValue(reply(result));
    vi.stubGlobal("fetch", fetch);
    expect(await simulateDeadline(input)).toMatchObject(result);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(input);
  });
  it("preserva 403 insufficient_scope e erros de campo", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          reply(
            { detail: "Escopo insuficiente.", code: "insufficient_scope" },
            403,
          ),
        ),
    );
    await expect(simulateDeadline(input)).rejects.toMatchObject({
      status: 403,
      code: "insufficient_scope",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(reply({ titulo: ["Título inválido."] }, 400)),
    );
    await expect(saveDeadline(calculation, "a")).rejects.toBeInstanceOf(
      ApiError,
    );
  });
  it("recusa cálculo de outra entrada e datas impossíveis", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          reply({
            ...result,
            memoria_calculo: { ...result.memoria_calculo, quantidade_dias: 15 },
          }),
        ),
    );
    await expect(simulateDeadline(input)).rejects.toThrow("incompatível");
    await expect(
      simulateDeadline({ ...input, data_intimacao: "2026-02-30" }),
    ).rejects.toThrow();
  });
  it("cria prazo pelo contrato de domínio, nunca evento avulso", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        reply({ id, evento: id, data_vencimento: "2026-12-01" }, 201),
      );
    vi.stubGlobal("fetch", fetch);
    expect(await saveDeadline(calculation, " Contestação ")).toMatchObject({
      id,
      evento: id,
    });
    expect(fetch.mock.calls[0][0]).toContain("/api/prazos/");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      ...input,
      titulo: "Contestação",
    });
  });
  it("envia a descrição para o evento vinculado ao prazo", async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ id, evento: id, data_vencimento: "2026-12-01", evento_descricao: "Protocolar a peça" }, 201));
    vi.stubGlobal("fetch", fetch);
    await saveDeadline(calculation, "Contestação", " Protocolar a peça ");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ ...input, titulo: "Contestação", descricao_evento: "Protocolar a peça" });
  });
  it("não confirma uma descrição ignorada por uma API antiga", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ id, evento: id, data_vencimento: "2026-12-01" }, 201)));
    await expect(saveDeadline(calculation, "Contestação", "Descrição")).rejects.toThrow("descrição não foi confirmada");
  });
  it("não repete POST em erro de rede e trata resultado como incerto", async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError("network"));
    vi.stubGlobal("fetch", fetch);
    await expect(
      saveDeadline(calculation, "Contestação"),
    ).rejects.toBeInstanceOf(UnconfirmedDeadlineError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("não confirma evento ausente, resposta inválida ou erro 500", async () => {
    for (const response of [
      reply({ id, evento: null, data_vencimento: "2026-12-01" }, 201),
      new Response("inválido"),
      reply({}, 500),
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      await expect(
        saveDeadline(calculation, "Contestação"),
      ).rejects.toBeInstanceOf(UnconfirmedDeadlineError);
    }
  });
});
