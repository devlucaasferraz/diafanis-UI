import { z } from "zod";
import { apiFetch, getApiBaseUrl, parseApiError } from "@/shared/api-client";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T12:00:00Z`);
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  });
export const courtSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(1),
  uf: z.string(),
  tribunal: z.string(),
  ativo: z.boolean(),
});
export type Court = z.infer<typeof courtSchema>;
export const deadlineInputSchema = z.object({
  comarca: z.string().uuid("Selecione uma comarca."),
  data_intimacao: isoDate,
  quantidade_dias: z.number().int().min(1).max(366),
  tipo_contagem: z.enum(["DIAS_UTEIS", "DIAS_CORRIDOS"]),
});
export type DeadlineInput = z.infer<typeof deadlineInputSchema>;
const resultSchema = z.object({
  data_inicio_contagem: isoDate,
  data_vencimento: isoDate,
  memoria_calculo: z.object({
    comarca: z.string(),
    tipo_contagem: z.enum(["DIAS_UTEIS", "DIAS_CORRIDOS"]),
    quantidade_dias: z.number().int().positive(),
    data_intimacao: isoDate,
    feriados_considerados: z.array(
      z.object({ data: isoDate, motivo: z.string() }),
    ),
  }),
});
export type DeadlineResult = z.infer<typeof resultSchema>;
export type Calculation = {
  input: DeadlineInput;
  court: Court;
  result: DeadlineResult;
};
const savedSchema = z.object({
  id: z.string().uuid(),
  evento: z.string().uuid(),
  evento_descricao: z.string().optional(),
  data_vencimento: isoDate,
});
export type SavedDeadline = z.infer<typeof savedSchema>;

export async function fetchCourts(signal?: AbortSignal): Promise<Court[]> {
  let path: string | null = "/api/comarcas/?ativo=true";
  const courts: Court[] = [];
  const visited = new Set<string>();
  while (path) {
    if (visited.has(path)) throw new Error("Paginação inválida nas comarcas.");
    visited.add(path);
    const response = await apiFetch(path, { signal });
    if (!response.ok) throw await parseApiError(response);
    const data = await response.json();
    courts.push(
      ...courtSchema.array().parse(Array.isArray(data) ? data : data.results),
    );
    if (!Array.isArray(data) && data.next) {
      const next = new URL(data.next, getApiBaseUrl());
      if (
        next.origin !== new URL(getApiBaseUrl()).origin ||
        next.pathname !== "/api/comarcas/"
      ) {
        throw new Error("Paginação inválida nas comarcas.");
      }
      path = next.pathname + next.search;
    } else path = null;
  }
  return courts.filter(
    (court) =>
      court.ativo &&
      ((court.tribunal.toUpperCase() === "TJPE" &&
        court.nome.toLocaleLowerCase("pt-BR") === "petrolina") ||
        (court.tribunal.toUpperCase() === "TJBA" &&
          court.nome.toLocaleLowerCase("pt-BR") === "juazeiro")),
  );
}

export async function simulateDeadline(
  input: DeadlineInput,
  signal?: AbortSignal,
): Promise<DeadlineResult> {
  const response = await apiFetch("/api/prazos/simular/", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(deadlineInputSchema.parse(input)),
  });
  if (!response.ok) throw await parseApiError(response);
  const result = resultSchema.parse(await response.json());
  const memory = result.memoria_calculo;
  if (
    memory.data_intimacao !== input.data_intimacao ||
    memory.quantidade_dias !== input.quantidade_dias ||
    memory.tipo_contagem !== input.tipo_contagem ||
    result.data_inicio_contagem <= input.data_intimacao ||
    result.data_vencimento < result.data_inicio_contagem
  ) {
    throw new Error(
      "A API retornou um cálculo incompatível com os dados informados.",
    );
  }
  return result;
}

export class UnconfirmedDeadlineError extends Error {}

export async function saveDeadline(
  calculation: Calculation,
  title: string,
  description?: string,
): Promise<SavedDeadline> {
  let response: Response;
  try {
    response = await apiFetch("/api/prazos/", {
      method: "POST",
      retryNetworkErrors: false,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...calculation.input, titulo: title.trim(), ...(description !== undefined ? { descricao_evento: description.trim() } : {}) }),
    });
  } catch {
    throw new UnconfirmedDeadlineError(
      "Não foi possível confirmar o salvamento. Confira a agenda antes de criar outro prazo.",
    );
  }
  if (!response.ok) {
    if (response.status >= 500)
      throw new UnconfirmedDeadlineError(
        "O servidor não confirmou o salvamento. Confira a agenda antes de criar outro prazo.",
      );
    throw await parseApiError(response);
  }
  const data = savedSchema.safeParse(await response.json().catch(() => null));
  if (!data.success)
    throw new UnconfirmedDeadlineError(
      "Não foi possível confirmar o prazo e seu evento. Confira a agenda antes de criar outro prazo.",
    );
  if (description?.trim() && data.data.evento_descricao !== description.trim())
    throw new UnconfirmedDeadlineError(
      "O prazo foi criado, mas a descrição não foi confirmada. Confira o evento no calendário.",
    );
  return data.data;
}
