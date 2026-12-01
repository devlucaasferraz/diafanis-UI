import { z } from 'zod';
import { apiFetch, getApiBaseUrl, parseApiError } from '@/shared/api-client';
import type {
  Cliente,
  FaturaAPIResponse,
  FaturaPayload,
  Invoice,
  Processo,
} from './types';
import { PaymentMethod } from './payment-method.enum';
import { mapFaturaFromAPI } from './utils';
export { getApiBaseUrl };
const schema = z.object({
  id: z.string().uuid(),
  cliente: z.string().uuid().nullable(),
  processo: z.string().uuid().nullable(),
  descricao: z.string(),
  valor: z
    .union([z.string(), z.number()])
    .refine(
      (v) =>
        Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 99999999.99,
    ),
  tipo: z.enum(['CONTRATUAL', 'SUCUMBENCIAL', 'RECEITA', 'DESPESA']),
  status: z.enum(['PAGO', 'PENDENTE', 'VENCIDO', 'CANCELADO']),
  data_vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  data_pagamento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  forma_pagamento: z.nativeEnum(PaymentMethod).nullable().optional(),
  cliente_nome: z.string().nullish(),
  processo_numero: z.string().nullish(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});
async function list<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  const visited = new Set<string>();
  const root = path;
  while (path) {
    if (visited.has(path)) throw new Error('Paginação inválida.');
    visited.add(path);
    const response = await apiFetch(path, {
      signal,
      allowLegacyFallback: true,
    });
    if (!response.ok) throw await parseApiError(response);
    const data = await response.json();
    const page = Array.isArray(data) ? data : data.results;
    if (!Array.isArray(page))
      throw new Error('A API retornou uma listagem inválida.');
    rows.push(...page);
    if (!Array.isArray(data) && data.next) {
      const next = new URL(data.next, getApiBaseUrl());
      if (
        next.origin !== new URL(getApiBaseUrl()).origin ||
        next.pathname !== root
      )
        throw new Error('Paginação inválida.');
      path = next.pathname + next.search;
    } else path = '';
  }
  return rows;
}
export const listarClientes = (signal?: AbortSignal) =>
  list<Cliente>('/api/clientes/', signal);
export const listarProcessos = (signal?: AbortSignal) =>
  list<Processo>('/api/processos/', signal);
export async function listarFaturas(
  names?: Record<string, string>,
  signal?: AbortSignal,
): Promise<Invoice[]> {
  return (await list<FaturaAPIResponse>('/api/faturas/', signal)).map((row) =>
    mapFaturaFromAPI(schema.parse(row), names),
  );
}
export class UnconfirmedFinancialError extends Error {}
async function mutate(
  path: string,
  method: string,
  payload?: Partial<FaturaPayload>,
  names?: Record<string, string>,
) {
  let response: Response;
  try {
    response = await apiFetch(path, {
      method,
      allowLegacyFallback: true,
      retryNetworkErrors: false,
      headers: { 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch {
    throw new UnconfirmedFinancialError(
      'Não foi possível confirmar a atualização. Confira a cobrança antes de repetir.',
    );
  }
  if (!response.ok) {
    if (response.status >= 500)
      throw new UnconfirmedFinancialError(
        'O servidor não confirmou a atualização. Confira a cobrança antes de repetir.',
      );
    throw await parseApiError(response);
  }
  if (method === 'DELETE') return null;
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    throw new UnconfirmedFinancialError(
      'A API não confirmou os dados da cobrança. Confira antes de repetir.',
    );
  if (
    payload?.forma_pagamento &&
    parsed.data.forma_pagamento !== payload.forma_pagamento
  )
    throw new UnconfirmedFinancialError(
      'O pagamento não foi confirmado com a forma escolhida. Confira a cobrança antes de repetir.',
    );
  if (
    payload?.data_pagamento !== undefined &&
    parsed.data.data_pagamento !== payload.data_pagamento
  )
    throw new UnconfirmedFinancialError(
      'A API não confirmou a data do pagamento. Confira antes de repetir.',
    );
  if (method === 'PATCH' && !path.endsWith(`/${parsed.data.id}/`))
    throw new UnconfirmedFinancialError(
      'A API retornou outra cobrança. Confira antes de repetir.',
    );
  if (payload?.status && parsed.data.status !== payload.status)
    throw new UnconfirmedFinancialError(
      'A API não confirmou a situação da cobrança. Confira antes de repetir.',
    );
  return mapFaturaFromAPI(parsed.data, names);
}
export async function criarFatura(
  payload: FaturaPayload,
  names?: Record<string, string>,
) {
  return (await mutate('/api/faturas/', 'POST', payload, names))!;
}
export async function atualizarFatura(
  id: string,
  payload: Partial<FaturaPayload>,
  names?: Record<string, string>,
) {
  return (await mutate(`/api/faturas/${id}/`, 'PATCH', payload, names))!;
}
export async function deletarFatura(id: string) {
  await mutate(`/api/faturas/${id}/`, 'DELETE');
}
export async function obterFaturaPorId(
  id: string,
  names?: Record<string, string>,
) {
  const response = await apiFetch(`/api/faturas/${id}/`, {
    allowLegacyFallback: true,
  });
  if (!response.ok) throw await parseApiError(response);
  return mapFaturaFromAPI(schema.parse(await response.json()), names);
}
