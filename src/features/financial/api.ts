import { apiFetch, getApiBaseUrl, parseApiError } from '@/shared/api-client';
import { Cliente, FaturaAPIResponse, FaturaPayload, Invoice } from './types';
import { mapFaturaFromAPI } from './utils';

export { getApiBaseUrl };

export async function listarClientes(): Promise<Cliente[]> {
  const response = await apiFetch('/api/clientes/', {
    method: 'GET',
    allowLegacyFallback: true,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  return response.json();
}

export async function listarFaturas(clientesMap?: Record<string, string>): Promise<Invoice[]> {
  const response = await apiFetch('/api/faturas/', {
    method: 'GET',
    allowLegacyFallback: true,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: FaturaAPIResponse[] = await response.json();
  return data.map((item) => mapFaturaFromAPI(item, clientesMap));
}

export async function obterFaturaPorId(
  id: string,
  clientesMap?: Record<string, string>
): Promise<Invoice> {
  const response = await apiFetch(`/api/faturas/${id}/`, {
    method: 'GET',
    allowLegacyFallback: true,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: FaturaAPIResponse = await response.json();
  return mapFaturaFromAPI(data, clientesMap);
}

export async function criarFatura(
  payload: FaturaPayload,
  clientesMap?: Record<string, string>
): Promise<Invoice> {
  const body = {
    cliente: payload.cliente || null,
    processo: payload.processo || null,
    descricao: payload.descricao ?? '',
    valor: Number(payload.valor).toFixed(2),
    tipo: payload.tipo,
    status: payload.status,
    data_vencimento: payload.data_vencimento,
    data_pagamento: payload.data_pagamento || null,
  };

  const response = await apiFetch('/api/faturas/', {
    method: 'POST',
    allowLegacyFallback: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: FaturaAPIResponse = await response.json();
  return mapFaturaFromAPI(data, clientesMap);
}

export async function atualizarFatura(
  id: string,
  payload: Partial<FaturaPayload>,
  clientesMap?: Record<string, string>
): Promise<Invoice> {
  const body: Record<string, unknown> = { ...payload };
  if (payload.valor !== undefined) {
    body.valor = Number(payload.valor).toFixed(2);
  }

  const response = await apiFetch(`/api/faturas/${id}/`, {
    method: 'PATCH',
    allowLegacyFallback: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: FaturaAPIResponse = await response.json();
  return mapFaturaFromAPI(data, clientesMap);
}

export async function deletarFatura(id: string): Promise<void> {
  const response = await apiFetch(`/api/faturas/${id}/`, {
    method: 'DELETE',
    allowLegacyFallback: true,
  });

  if (!response.ok && response.status !== 204) {
    throw await parseApiError(response);
  }
}
