/**
 * Camada de integração com a API para Notificações, Mensagens e Modelos.
 *
 * Siga as instruções numeradas abaixo para implementar cada requisição.
 * Para testar ou referenciar, compare com o padrão implementado em `src/features/financial/api.ts`.
 *
 * ============================================================================
 * TODO — SUBSTITUIÇÕES FUTURAS (PALIATIVOS E RESPOSTAS FAKE)
 * ============================================================================
 * 1. [Auth/JWT] Remover `getCurrentUserId()` e os query params paliativos
 *    `?rcp=` (notificações) e `?rmtnt=` (mensagens) quando o token JWT de
 *    sessão estiver integrado; enviar `Authorization: Bearer <token>` em
 *    `fetchWithFallback`.
 * 2. [Req. 4 - API/Serializers] Substituir os fallbacks fake de
 *    `destinatario_detalhes`, `fatura_detalhes` e `documento_detalhes` em
 *    `diafanis-api/mensagens/serializers.py` pelos serializers oficiais de
 *    Cliente, Fatura e Documento/Processo após o merge das demais branches.
 * 3. [Catálogos] Substituir `listarFaturasMensagens()`,
 *    `listarProcessosMensagens()` e `listarDatasAudiencias()` (mocks) pelos
 *    endpoints reais da API quando estiverem disponíveis.
 * 4. [Req. 8 - Envio] Substituir o fluxo fake de `POST /api/mensagens/:id/enviar/`
 *    pela integração real com o bot de mensageria/e-mail.
 * ============================================================================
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
} from './types';
import {
  mapClientFromAPI,
  mapMessageFromAPI,
  mapNotificationFromAPI,
  mapTemplateFromAPI,
} from './utils';

export { getApiBaseUrl };

// ============================================================================
// CONFIGURAÇÃO BASE DE URL, USUÁRIO E VALIDAÇÕES
// ============================================================================

const DEFAULT_USER_ID = '51a03fca-9084-4a12-ad90-2c5faa89040e';

/** Limite máximo de caracteres para o campo `titulo` na API Django (max_length=50). */
export const MAX_TITLE_LENGTH = 50;

/**
 * Retorna o UUID padrão de fallback apenas para testes/ambientes sem sessão autenticada.
 */
export function getCurrentUserId(): string {
  const envUserId = import.meta.env?.VITE_DEFAULT_USER_ID;
  return typeof envUserId === 'string' && envUserId.trim().length > 0
    ? envUserId.trim()
    : DEFAULT_USER_ID;
}

/**
 * Normaliza o título respeitando o limite máximo aceito pela API (50 caracteres).
 */
export function normalizeTitle(title: string | undefined, fallback = ''): string {
  const cleaned = (title ?? '').trim() || fallback;
  return cleaned.slice(0, MAX_TITLE_LENGTH);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Retorna o ID apenas se for um UUID válido; caso contrário retorna `null`.
 * Evita erro 400 na API enquanto catálogos mock (faturas/documentos) ainda usam IDs fictícios.
 */
export function toValidUuidOrNull(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Converte uma string de data/hora (`YYYY-MM-DDTHH:mm` ou ISO) para ISO-8601 UTC aceito pelo DRF.
 */
export function formatDateTimeForAPI(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

/**
 * Função utilitária para requisições autenticadas via cliente compartilhado (`apiFetch`),
 * com cookies HttpOnly (`credentials: 'include'`), header anti-CSRF e proxy relativo do Vite.
 */
export async function fetchWithFallback(path: string, options?: RequestInit): Promise<Response> {
  return apiFetch(path, options);
}

export async function parseErrorMessage(response: Response): Promise<string> {
  const err = await parseApiError(response);
  return err.message;
}

// ============================================================================
// REQUISIÇÕES PARA VOCÊ IMPLEMENTAR (NUMERADAS DE 1 A 13)
// ============================================================================

// ----------------------------------------------------------------------------
// ABA 1: NOTIFICAÇÕES INTERNAS
// ----------------------------------------------------------------------------

/**
 * [REQUISIÇÃO 1] Listar Notificações
 * Método: GET
 * Endpoint: /api/notificacoes/
 * Retorno: Promise<NotificationItem[]>
 * Dica:
 *  - Use `fetchWithFallback('/api/notificacoes/', { method: 'GET', headers: { Accept: 'application/json' } })`
 *  - Se response.ok: faça `const data: NotificationAPIResponse[] = await response.json();`
 *  - Retorne `data.map(mapNotificationFromAPI)`
 *  - Em caso de erro, faça fallback para `initialNotifications` ou dispare erro formatado com `parseErrorMessage`.
 */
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

/**
 * [REQUISIÇÃO 2] Alternar Status de Leitura da Notificação (Marcar/Desmarcar como Lida)
 * Método: PATCH
 * Endpoint: /api/notificacoes/:id/alternar-lida/
 * Retorno: Promise<{ id: string; isRead: boolean }>
 */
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

/**
 * [REQUISIÇÃO 3] Marcar Todas as Notificações como Lidas
 * Método: PATCH
 * Endpoint: /api/notificacoes/marcar-todas-lidas/?rcp=<uuid>
 * Retorno: Promise<void>
 */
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
// ABA 2: MENSAGENS
// ----------------------------------------------------------------------------

/**
 * [REQUISIÇÃO 4] Listar Mensagens
 * Método: GET
 * Endpoint: /api/mensagens/
 * Retorno: Promise<MessageItem[]>
 *
 * Consome `destinatario_detalhes`, `fatura_detalhes` e `documento_detalhes`
 * retornados pela API (com fallback opcional para `context`).
 */
export async function listarMensagens(context?: {
  clientesMap?: Record<string, ClientRecipient>;
  faturasMap?: Record<string, FinancialOption>;
  documentosMap?: Record<string, LawsuitOption>;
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

/**
 * [REQUISIÇÃO 5] Criar Nova Mensagem
 * Método: POST
 * Endpoint: /api/mensagens/
 * Body: MensagemAPIPayload
 * Retorno: Promise<MessageItem>
 */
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

  // `remetente` é preenchido automaticamente no backend pelo usuário autenticado (RLS).
  // TODO [Catálogos]: `toValidUuidOrNull` ignora IDs mock de fatura/documento até os catálogos reais entrarem.
  const body: Record<string, unknown> = {
    titulo: normalizeTitle(payload.title, 'Nova Mensagem'),
    texto,
    urgente: Boolean(payload.hasAlert),
    destinatario: destinatarioId,
    fatura: toValidUuidOrNull(payload.selectedFinancial?.id),
    documento: toValidUuidOrNull(payload.selectedLawsuit?.id),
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

/**
 * [REQUISIÇÃO 6] Atualizar Mensagem (Edição geral ou agendamento)
 * Método: PATCH
 * Endpoint: /api/mensagens/:id/
 * Body: Partial<MensagemAPIPayload>
 * Retorno: Promise<MessageItem>
 */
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
    const destinatarioId = toValidUuidOrNull(payload.clients[0]?.id);
    if (destinatarioId) {
      body.destinatario = destinatarioId;
    }
  }
  if (payload.selectedFinancial !== undefined) {
    // TODO [Catálogos]: `toValidUuidOrNull` ignora IDs mock até o catálogo real de faturas entrar.
    body.fatura = toValidUuidOrNull(payload.selectedFinancial?.id);
  }
  if (payload.selectedLawsuit !== undefined) {
    // TODO [Catálogos]: `toValidUuidOrNull` ignora IDs mock até o catálogo real de documentos entrar.
    body.documento = toValidUuidOrNull(payload.selectedLawsuit?.id);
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

/**
 * [REQUISIÇÃO 7] Alternar Status de Urgência da Mensagem
 * Método: PATCH
 * Endpoint: /api/mensagens/:id/alternar-urgencia/
 * Retorno: Promise<{ id: string; hasAlert: boolean }>
 */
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

/**
 * [REQUISIÇÃO 8] Enviar / Disparar Mensagem (fluxo simulado na API)
 * Método: POST
 * Endpoint: /api/mensagens/:id/enviar/
 * Retorno: Promise<void>
 */
export async function enviarMensagem(id: string): Promise<void> {
  const response = await fetchWithFallback(`/api/mensagens/${id}/enviar/`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
}

/**
 * [REQUISIÇÃO 9] Excluir Mensagem Individual
 * Método: DELETE
 * Endpoint: /api/mensagens/:id/
 * Retorno: Promise<void>
 */
export async function deletarMensagem(id: string): Promise<void> {
  const response = await fetchWithFallback(`/api/mensagens/${id}/`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok && response.status !== 204) {
    throw new Error(await parseErrorMessage(response));
  }
}

/**
 * [REQUISIÇÃO 10] Ações em Massa no Grid de Mensagens (Urgência, Enviar ou Excluir)
 * Executa as requisições individuais em paralelo via Promise.all.
 * Retorno: Promise<void>
 */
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
// ABA 3: MODELOS DE DISPARO
// ----------------------------------------------------------------------------

/**
 * [REQUISIÇÃO 11] Listar Modelos de Disparo
 * Método: GET
 * Endpoint: /api/mensagens/modelos/
 * Retorno: Promise<TemplateItem[]>
 */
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

/**
 * [REQUISIÇÃO 12] Criar Novo Modelo
 * Método: POST
 * Endpoint: /api/mensagens/modelos/
 * Body: ModeloMensagemAPIPayload
 * Retorno: Promise<TemplateItem>
 */
export async function criarModelo(payload: TemplatePayload): Promise<TemplateItem> {
  const texto = (payload.content ?? '').trim();
  if (!texto) {
    throw new Error('O texto do modelo deve conter ao menos um caractere.');
  }

  // `criador` é preenchido automaticamente no backend pelo usuário autenticado (RLS).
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

/**
 * [REQUISIÇÃO 13] Atualizar Modelo Existente
 * Método: PATCH
 * Endpoint: /api/mensagens/modelos/:id/
 * Body: Partial<ModeloMensagemAPIPayload>
 * Retorno: Promise<TemplateItem>
 */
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

/**
 * [REQUISIÇÃO EXTRA] Usar Modelo para Criar Mensagens em Lote
 * Método: POST
 * Endpoint: /api/mensagens/usar-modelo/
 * Body: UsarModeloAPIPayload
 * Retorno: Promise<MessageItem[]>
 */
export async function usarModelo(params: {
  modeloId: string;
  titulo?: string;
  incluirNomeCliente?: boolean;
  remetenteId?: string;
  faturaId?: string | null;
  documentoId?: string | null;
  destinatarios: Array<{
    client: ClientRecipient;
    scheduledAt?: string | null;
  }>;
}): Promise<MessageItem[]> {
  const modeloUuid = toValidUuidOrNull(params.modeloId);
  if (!modeloUuid) {
    throw new Error('Modelo inválido para criação em lote.');
  }
  if (!params.destinatarios.length) {
    throw new Error('Selecione ao menos um destinatário para usar o modelo.');
  }

  let remetente = params.remetenteId;
  if (!remetente) {
    try {
      const currentUser = await fetchCurrentUser();
      remetente = currentUser.id;
    } catch {
      remetente = getCurrentUserId();
    }
  }

  const defaultFutureDate = new Date(Date.now() + 60_000).toISOString();
  const dest_e_data = params.destinatarios.map(({ client, scheduledAt }) => ({
    destinatario: client.id,
    data_disparo: formatDateTimeForAPI(scheduledAt) ?? defaultFutureDate,
  }));

  // TODO [Catálogos]: `toValidUuidOrNull` ignora IDs mock até os catálogos reais entrarem.
  const body: Record<string, unknown> = {
    modelo: modeloUuid,
    remetente,
    fatura: toValidUuidOrNull(params.faturaId),
    documento: toValidUuidOrNull(params.documentoId),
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
// DADOS DE CATÁLOGO / APOIO (CLIENTES, PROCESSOS, FATURAS, DATAS)
// ----------------------------------------------------------------------------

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

export async function listarProcessosMensagens(): Promise<LawsuitOption[]> {
  return [];
}

export async function listarFaturasMensagens(): Promise<FinancialOption[]> {
  return [];
}

export async function listarDatasAudiencias(): Promise<HearingDateOption[]> {
  return [];
}
