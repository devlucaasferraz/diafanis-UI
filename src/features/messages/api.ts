/**
 * Camada de integração com a API para Notificações, Mensagens, Modelos e catálogos de apoio.
 */

import { apiFetch, getApiBaseUrl, parseApiError } from '@/shared/api-client';
import { fetchCurrentUser } from '@/features/auth/api';
import {
  NotificationItem,
  MessageItem,
  TemplateItem,
  ClientRecipient,
  ClienteAPIResponse,
  LawsuitOption,
  FinancialOption,
  HearingDateOption,
  MessagePayload,
  TemplatePayload,
  NotificationAPIResponse,
  MessageAPIResponse,
  TemplateAPIResponse,
  FaturaResumoAPIResponse,
  ProcessoResumoAPIResponse,
  EventoAPIResponse,
} from './types';
import {
  mapClientFromAPI,
  mapFinancialFromAPI,
  mapHearingDateFromAPI,
  mapMessageFromAPI,
  mapNotificationFromAPI,
  mapProcessoFromAPI,
  mapTemplateFromAPI,
} from './utils';

export { getApiBaseUrl };

/** Limite máximo de caracteres do campo `titulo` na API (max_length=50). */
export const MAX_TITLE_LENGTH = 50;

/** Normaliza o título respeitando o limite máximo aceito pela API. */
export function normalizeTitle(title: string | undefined, fallback = ''): string {
  const cleaned = (title ?? '').trim() || fallback;
  return cleaned.slice(0, MAX_TITLE_LENGTH);
}

/** Converte data/hora (`YYYY-MM-DDTHH:mm` ou ISO) para ISO-8601 UTC. */
export function formatDateTimeForAPI(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

/** Executa requisições autenticadas via cliente compartilhado (`apiFetch`). */
export async function fetchWithFallback(path: string, options?: RequestInit): Promise<Response> {
  return apiFetch(path, options);
}

/** Extrai a mensagem de erro formatada a partir da resposta HTTP da API. */
export async function parseErrorMessage(response: Response): Promise<string> {
  const err = await parseApiError(response);
  return err.message;
}

// ----------------------------------------------------------------------------
// NOTIFICAÇÕES INTERNAS
// ----------------------------------------------------------------------------

/** Lista as notificações internas do usuário/escritório autenticado (`GET /api/notificacoes/`). */
export async function listarNotificacoes(): Promise<NotificationItem[]> {
  const response = await fetchWithFallback('/api/notificacoes/', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  const list: NotificationAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
  return list.map(mapNotificationFromAPI);
}

/** Alterna o status de leitura de uma notificação (`PATCH /api/notificacoes/:id/alternar-lida/`). */
export async function alternarLeituraNotificacao(
  id: string,
  _isRead?: boolean
): Promise<{ id: string; isRead: boolean }> {
  const response = await fetchWithFallback(`/api/notificacoes/${id}/alternar-lida/`, {
    method: 'PATCH',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: { id: string | number; lida: boolean } = await response.json();
  return {
    id: String(data.id),
    isRead: Boolean(data.lida),
  };
}

/** Marca todas as notificações não lidas como lidas (`PATCH /api/notificacoes/marcar-todas-lidas/`). */
export async function marcarTodasNotificacoesLidas(): Promise<void> {
  const response = await fetchWithFallback('/api/notificacoes/marcar-todas-lidas/', {
    method: 'PATCH',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
}

// ----------------------------------------------------------------------------
// MENSAGENS
// ----------------------------------------------------------------------------

/** Lista as mensagens do escritório autenticado (`GET /api/mensagens/`). */
export async function listarMensagens(context?: {
  clientesMap?: Record<string, ClientRecipient>;
  faturasMap?: Record<string, FinancialOption>;
  processosMap?: Record<string, LawsuitOption>;
}): Promise<MessageItem[]> {
  const response = await fetchWithFallback('/api/mensagens/', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  const list: MessageAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
  return list.map((item) => mapMessageFromAPI(item, context));
}

/** Cria uma nova mensagem (`POST /api/mensagens/`). */
export async function criarMensagem(payload: MessagePayload): Promise<MessageItem> {
  const destinatarioId = payload.clients?.[0]?.id;
  if (!destinatarioId) {
    throw new Error('Selecione ao menos um cliente destinatário para criar a mensagem.');
  }

  const texto = (payload.content ?? '').trim();
  if (!texto) {
    throw new Error('O texto da mensagem deve conter ao menos um caractere.');
  }

  const dataDisparo = formatDateTimeForAPI(payload.scheduledAt);
  const body: Record<string, unknown> = {
    titulo: normalizeTitle(payload.title, 'Nova Mensagem'),
    texto,
    urgente: Boolean(payload.hasAlert),
    destinatario: destinatarioId,
    fatura: payload.selectedFinancial?.id || null,
    processo: payload.selectedLawsuit?.id || null,
  };

  if (dataDisparo) {
    body.data_disparo = dataDisparo;
  }

  const response = await fetchWithFallback('/api/mensagens/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: MessageAPIResponse = await response.json();
  const clientesMap: Record<string, ClientRecipient> = Object.fromEntries(
    (payload.clients || []).map((c) => [c.id, c])
  );
  return mapMessageFromAPI(data, { clientesMap });
}

/** Atualiza parcialmente uma mensagem existente (`PATCH /api/mensagens/:id/`). */
export async function atualizarMensagem(
  id: string,
  payload: Partial<MessagePayload>
): Promise<MessageItem> {
  const body: Record<string, unknown> = {};

  if (payload.title !== undefined) {
    body.titulo = normalizeTitle(payload.title, 'Mensagem');
  }
  if (payload.content !== undefined) {
    const texto = payload.content.trim();
    if (!texto) {
      throw new Error('O texto da mensagem deve conter ao menos um caractere.');
    }
    body.texto = texto;
  }
  if (payload.hasAlert !== undefined) {
    body.urgente = Boolean(payload.hasAlert);
  }
  if (payload.scheduledAt !== undefined) {
    const dataDisparo = formatDateTimeForAPI(payload.scheduledAt);
    if (dataDisparo) {
      body.data_disparo = dataDisparo;
    }
  }
  if (payload.clients !== undefined && payload.clients.length > 0) {
    const destinatarioId = payload.clients[0]?.id?.trim();
    if (destinatarioId) {
      body.destinatario = destinatarioId;
    }
  }
  if (payload.selectedFinancial !== undefined) {
    body.fatura = payload.selectedFinancial?.id || null;
  }
  if (payload.selectedLawsuit !== undefined) {
    body.processo = payload.selectedLawsuit?.id || null;
  }

  const response = await fetchWithFallback(`/api/mensagens/${id}/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: MessageAPIResponse = await response.json();
  const clientesMap: Record<string, ClientRecipient> = Object.fromEntries(
    (payload.clients || []).map((c) => [c.id, c])
  );
  return mapMessageFromAPI(data, { clientesMap });
}

/** Alterna ou define o indicador de urgência de uma mensagem (`PATCH /api/mensagens/:id/alternar-urgencia/`). */
export async function alternarUrgenciaMensagem(
  id: string,
  hasAlert?: boolean
): Promise<{ id: string; hasAlert: boolean }> {
  const hasExplicitValue = typeof hasAlert === 'boolean';
  const response = await fetchWithFallback(`/api/mensagens/${id}/alternar-urgencia/`, {
    method: 'PATCH',
    headers: hasExplicitValue
      ? { 'Content-Type': 'application/json', Accept: 'application/json' }
      : { Accept: 'application/json' },
    ...(hasExplicitValue ? { body: JSON.stringify({ urgente: hasAlert }) } : {}),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: { id: string | number; urgente: boolean } = await response.json();
  return {
    id: String(data.id),
    hasAlert: Boolean(data.urgente),
  };
}

/** Registra o disparo de uma mensagem (`POST /api/mensagens/:id/enviar/`). */
export async function enviarMensagem(id: string): Promise<void> {
  const response = await fetchWithFallback(`/api/mensagens/${id}/enviar/`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
}

/** Exclui uma mensagem (`DELETE /api/mensagens/:id/`). */
export async function deletarMensagem(id: string): Promise<void> {
  const response = await fetchWithFallback(`/api/mensagens/${id}/`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok && response.status !== 204) {
    throw new Error(await parseErrorMessage(response));
  }
}

/** Executa em paralelo ações em massa (`urgencia`, `enviar` ou `excluir`) sobre uma lista de mensagens. */
export async function executarAcaoEmMassaMensagens(
  ids: string[],
  acao: 'urgencia' | 'enviar' | 'excluir',
  hasAlert?: boolean
): Promise<void> {
  if (ids.length === 0) return;

  if (acao === 'urgencia') {
    await Promise.all(ids.map((id) => alternarUrgenciaMensagem(id, hasAlert)));
    return;
  }

  if (acao === 'enviar') {
    await Promise.all(ids.map((id) => enviarMensagem(id)));
    return;
  }

  if (acao === 'excluir') {
    await Promise.all(ids.map((id) => deletarMensagem(id)));
  }
}

// ----------------------------------------------------------------------------
// MODELOS DE DISPARO
// ----------------------------------------------------------------------------

/** Lista os modelos de disparo do escritório (`GET /api/mensagens/modelos/`). */
export async function listarModelos(): Promise<TemplateItem[]> {
  const response = await fetchWithFallback('/api/mensagens/modelos/', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  const list: TemplateAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
  return list.map(mapTemplateFromAPI);
}

/** Cria um novo modelo de disparo (`POST /api/mensagens/modelos/`). */
export async function criarModelo(payload: TemplatePayload): Promise<TemplateItem> {
  const texto = (payload.content ?? '').trim();
  if (!texto) {
    throw new Error('O texto do modelo deve conter ao menos um caractere.');
  }

  const body = {
    titulo: normalizeTitle(payload.title, 'Novo Modelo'),
    texto,
  };

  const response = await fetchWithFallback('/api/mensagens/modelos/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: TemplateAPIResponse = await response.json();
  return {
    ...mapTemplateFromAPI(data),
    requiresLawsuit: Boolean(payload.requiresLawsuit),
    requiresFinancial: Boolean(payload.requiresFinancial),
    requiresDate: Boolean(payload.requiresDate),
  };
}

/** Atualiza um modelo de disparo existente (`PATCH /api/mensagens/modelos/:id/`). */
export async function atualizarModelo(
  id: string,
  payload: Partial<TemplatePayload>
): Promise<TemplateItem> {
  const body: Record<string, unknown> = {};

  if (payload.title !== undefined) {
    body.titulo = normalizeTitle(payload.title, 'Modelo');
  }
  if (payload.content !== undefined) {
    const texto = payload.content.trim();
    if (!texto) {
      throw new Error('O texto da mensagem deve conter ao menos um caractere.');
    }
    body.texto = texto;
  }

  const response = await fetchWithFallback(`/api/mensagens/modelos/${id}/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: TemplateAPIResponse = await response.json();
  const mapped = mapTemplateFromAPI(data);
  return {
    ...mapped,
    ...(payload.requiresLawsuit !== undefined ? { requiresLawsuit: Boolean(payload.requiresLawsuit) } : {}),
    ...(payload.requiresFinancial !== undefined ? { requiresFinancial: Boolean(payload.requiresFinancial) } : {}),
    ...(payload.requiresDate !== undefined ? { requiresDate: Boolean(payload.requiresDate) } : {}),
  };
}

/** Cria mensagens em lote a partir de um modelo (`POST /api/mensagens/usar-modelo/`). */
export async function usarModelo(params: {
  modeloId: string;
  titulo?: string;
  incluirNomeCliente?: boolean;
  remetenteId?: string;
  faturaId?: string | null;
  processoId?: string | null;
  destinatarios: Array<{
    client: ClientRecipient;
    scheduledAt?: string | null;
  }>;
}): Promise<MessageItem[]> {
  const modeloId = params.modeloId?.trim();
  if (!modeloId) {
    throw new Error('Modelo inválido para criação em lote.');
  }
  if (!params.destinatarios.length) {
    throw new Error('Selecione ao menos um destinatário para usar o modelo.');
  }

  let remetente = params.remetenteId;
  if (!remetente) {
    const currentUser = await fetchCurrentUser();
    remetente = currentUser.id;
  }

  const defaultFutureDate = new Date(Date.now() + 60_000).toISOString();
  const dest_e_data = params.destinatarios.map(({ client, scheduledAt }) => ({
    destinatario: client.id,
    data_disparo: formatDateTimeForAPI(scheduledAt) ?? defaultFutureDate,
  }));

  const body: Record<string, unknown> = {
    modelo: modeloId,
    remetente,
    fatura: params.faturaId || null,
    processo: params.processoId || null,
    incluir_nome_cliente: params.incluirNomeCliente ?? true,
    dest_e_data,
  };

  if (params.titulo && params.titulo.trim()) {
    body.titulo = normalizeTitle(params.titulo);
  }

  const response = await fetchWithFallback('/api/mensagens/usar-modelo/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data: MessageAPIResponse[] = await response.json();
  const clientesMap: Record<string, ClientRecipient> = Object.fromEntries(
    params.destinatarios.map(({ client }) => [client.id, client])
  );
  return data.map((item) => mapMessageFromAPI(item, { clientesMap }));
}

// ----------------------------------------------------------------------------
// CATÁLOGOS DE APOIO
// ----------------------------------------------------------------------------

/** Lista os clientes disponíveis para seleção de destinatários (`GET /api/clientes/`). */
export async function listarClientesMensagens(): Promise<ClientRecipient[]> {
  try {
    const response = await fetchWithFallback('/api/clientes/', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = await response.json();
      const list: ClienteAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
      return list.map(mapClientFromAPI);
    }
  } catch (err) {
    console.warn('Falha ao buscar clientes da API:', err);
  }

  return [];
}

/** Lista os processos disponíveis para vínculo em mensagens (`GET /api/processos/`). */
export async function listarProcessosMensagens(): Promise<LawsuitOption[]> {
  try {
    const response = await fetchWithFallback('/api/processos/', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = await response.json();
      const list: ProcessoResumoAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
      return list.map(mapProcessoFromAPI);
    }
  } catch (err) {
    console.warn('Falha ao buscar processos da API:', err);
  }

  return [];
}

/** Lista as faturas disponíveis para vínculo em mensagens (`GET /api/faturas/`). */
export async function listarFaturasMensagens(): Promise<FinancialOption[]> {
  try {
    const response = await fetchWithFallback('/api/faturas/', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = await response.json();
      const list: FaturaResumoAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
      return list.map(mapFinancialFromAPI);
    }
  } catch (err) {
    console.warn('Falha ao buscar faturas da API:', err);
  }

  return [];
}

/** Lista os eventos/audiências disponíveis para referência em mensagens (`GET /api/eventos/`). */
export async function listarDatasAudiencias(): Promise<HearingDateOption[]> {
  try {
    const response = await fetchWithFallback('/api/eventos/', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = await response.json();
      const list: EventoAPIResponse[] = Array.isArray(data) ? data : data?.results || [];
      return list.map(mapHearingDateFromAPI);
    }
  } catch (err) {
    console.warn('Falha ao buscar eventos/audiências da API:', err);
  }

  return [];
}
