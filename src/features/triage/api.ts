import { apiFetch, getApiBaseUrl, parseApiError } from '@/shared/api-client';
import {
  Cliente,
  ClienteAPIResponse,
  Documento,
  DocumentoAPIResponse,
  DocumentoActionAPIResponse,
  DocumentStatusAPI,
  HistoricoTriagemAPIResponse,
  HistoricoTriagemEvent,
  Processo,
  ProcessoAPIResponse,
  SessaoTriagemAPIResponse,
  TriageCase,
} from './types';
import {
  mapClienteFromAPI,
  mapDocumentoFromAPI,
  mapHistoricoTriagemFromAPI,
  mapProcessoFromAPI,
  mapTriageCaseFromAPI,
} from './utils';

async function fetchPaginatedList<T>(
  initialPath: string,
  expectedPathname: string,
  signal?: AbortSignal
): Promise<T[]> {
  let path: string | null = initialPath;
  const items: T[] = [];
  const visited = new Set<string>();
  while (path) {
    if (visited.has(path)) {
      throw new Error('Paginação inválida retornada pela API.');
    }
    visited.add(path);
    const response = await apiFetch(path, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      throw await parseApiError(response);
    }
    const data = await response.json();
    const pageItems = Array.isArray(data) ? data : data?.results;
    if (!Array.isArray(pageItems)) {
      throw new Error('A API retornou um formato de lista inválido.');
    }
    items.push(...(pageItems as T[]));
    if (!Array.isArray(data) && data.next) {
      const next = new URL(data.next, getApiBaseUrl());
      if (
        next.origin !== new URL(getApiBaseUrl()).origin ||
        next.pathname !== expectedPathname
      ) {
        throw new Error('Paginação inválida retornada pela API.');
      }
      path = next.pathname + next.search;
    } else {
      path = null;
    }
  }
  return items;
}

export interface ListarDocumentosFilters {
  cliente?: string;
  status?: DocumentStatusAPI;
  processo?: string;
  triagem?: string;
}

export interface CriarTriagemPayload {
  cliente: string;
  processo?: string | null;
  area_motivo: string;
  documentos_solicitados: string[];
  motivo_relatado?: string;
  disparar_whatsapp?: boolean;
}

export interface CriarClientePayload {
  nome: string;
  telefone_whatsapp: string;
  cpf?: string | null;
  data_nascimento?: string | null;
}

export interface CriarProcessoPayload {
  numero_processo: string;
  cliente: string;
  vara?: string;
  status?: string;
}

export async function listarTriagens(signal?: AbortSignal): Promise<TriageCase[]> {
  const data = await fetchPaginatedList<SessaoTriagemAPIResponse>(
    '/api/triagens/',
    '/api/triagens/',
    signal
  );
  return data.map(mapTriageCaseFromAPI);
}

export async function listarDocumentos(
  filters: ListarDocumentosFilters = {},
  signal?: AbortSignal
): Promise<Documento[]> {
  const params = new URLSearchParams();
  if (filters.cliente) params.set('cliente', filters.cliente);
  if (filters.status) params.set('status', filters.status);
  if (filters.processo) params.set('processo', filters.processo);
  if (filters.triagem) params.set('triagem', filters.triagem);
  const query = params.toString();
  const path = query ? `/api/documentos/?${query}` : '/api/documentos/';
  const data = await fetchPaginatedList<DocumentoAPIResponse>(
    path,
    '/api/documentos/',
    signal
  );
  return data.map(mapDocumentoFromAPI);
}

export async function listarHistoricoTriagem(
  caseId: string,
  signal?: AbortSignal
): Promise<HistoricoTriagemEvent[]> {
  const response = await apiFetch(
    `/api/triagens/${encodeURIComponent(caseId)}/historico/`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    }
  );
  if (!response.ok) {
    throw await parseApiError(response);
  }
  const data: HistoricoTriagemAPIResponse[] = await response.json();
  return (Array.isArray(data) ? data : []).map(mapHistoricoTriagemFromAPI);
}

export async function criarTriagem(
  payload: CriarTriagemPayload
): Promise<TriageCase> {
  const response = await apiFetch('/api/triagens/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: SessaoTriagemAPIResponse = await response.json();
  return mapTriageCaseFromAPI(data);
}

export async function vincularProcessoTriagem(
  caseId: string,
  processoId: string
): Promise<TriageCase> {
  const response = await apiFetch(`/api/triagens/${caseId}/vincular-processo/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ processo: processoId }),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: SessaoTriagemAPIResponse = await response.json();
  return mapTriageCaseFromAPI(data);
}

export async function alternarBotTriagem(
  caseId: string,
  botPausado: boolean,
  motivo?: string
): Promise<TriageCase> {
  const response = await apiFetch(`/api/triagens/${caseId}/alternar-bot/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ bot_pausado: botPausado, motivo: motivo || '' }),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: SessaoTriagemAPIResponse = await response.json();
  return mapTriageCaseFromAPI(data);
}

export async function concluirTriagem(caseId: string): Promise<TriageCase> {
  const response = await apiFetch(`/api/triagens/${caseId}/concluir/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: SessaoTriagemAPIResponse = await response.json();
  return mapTriageCaseFromAPI(data);
}

export async function aprovarDocumento(
  documentId: string
): Promise<{ documento: Documento; triagem: TriageCase | null }> {
  const response = await apiFetch(`/api/documentos/${documentId}/aprovar/`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: DocumentoActionAPIResponse = await response.json();
  return {
    documento: mapDocumentoFromAPI(data.documento),
    triagem: data.triagem ? mapTriageCaseFromAPI(data.triagem) : null,
  };
}

export async function reprovarDocumento(
  documentId: string,
  motivoReprovacao: string,
  notificarWhatsApp: boolean
): Promise<{ documento: Documento; triagem: TriageCase | null }> {
  const response = await apiFetch(`/api/documentos/${documentId}/reprovar/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      motivo_reprovacao: motivoReprovacao,
      notificar_whatsapp: notificarWhatsApp,
    }),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: DocumentoActionAPIResponse = await response.json();
  return {
    documento: mapDocumentoFromAPI(data.documento),
    triagem: data.triagem ? mapTriageCaseFromAPI(data.triagem) : null,
  };
}

export interface CriarDocumentoManualPayload {
  cliente: string;
  tipo_documento: string;
  arquivo: File;
  processo?: string | null;
  triagem?: string | null;
  status?: DocumentStatusAPI;
}

export async function criarDocumentoManual(
  payload: CriarDocumentoManualPayload
): Promise<Documento> {
  const formData = new FormData();
  const isImage =
    payload.arquivo.type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp)$/i.test(payload.arquivo.name);
  const bytes = payload.arquivo.size;
  const tamanho =
    bytes > 0
      ? bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
      : '';

  formData.append('cliente', payload.cliente);
  formData.append('tipo_documento', payload.tipo_documento.trim());
  formData.append('nome', payload.arquivo.name);
  formData.append('arquivo', payload.arquivo);
  formData.append('formato', isImage ? 'image' : 'pdf');
  formData.append('status', payload.status ?? 'APROVADO');
  if (tamanho) formData.append('tamanho', tamanho);
  if (payload.processo) formData.append('processo', payload.processo);
  if (payload.triagem) formData.append('triagem', payload.triagem);

  const response = await apiFetch('/api/documentos/', {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: formData,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: DocumentoAPIResponse = await response.json();
  const mapped = mapDocumentoFromAPI(data);
  if (!mapped.url_arquivo) {
    mapped.url_arquivo = `/api/documentos/${mapped.id}/download/`;
  }
  return mapped;
}

export async function uploadDocumento(
  documentId: string,
  file: File
): Promise<{ documento: Documento; triagem: TriageCase | null }> {
  const formData = new FormData();
  formData.append('arquivo', file);

  const response = await apiFetch(`/api/documentos/${documentId}/upload/`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: formData,
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: DocumentoActionAPIResponse = await response.json();
  return {
    documento: mapDocumentoFromAPI(data.documento),
    triagem: data.triagem ? mapTriageCaseFromAPI(data.triagem) : null,
  };
}

export async function listarClientes(signal?: AbortSignal): Promise<Cliente[]> {
  const data = await fetchPaginatedList<ClienteAPIResponse>(
    '/api/clientes/',
    '/api/clientes/',
    signal
  );
  return data.map(mapClienteFromAPI);
}

export async function criarCliente(
  payload: CriarClientePayload
): Promise<Cliente> {
  const response = await apiFetch('/api/clientes/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      nome: payload.nome,
      telefone_whatsapp: payload.telefone_whatsapp,
      cpf: payload.cpf ? payload.cpf : null,
      data_nascimento: payload.data_nascimento || null,
    }),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: ClienteAPIResponse = await response.json();
  return mapClienteFromAPI(data);
}

export async function listarProcessos(signal?: AbortSignal): Promise<Processo[]> {
  const data = await fetchPaginatedList<ProcessoAPIResponse>(
    '/api/processos/',
    '/api/processos/',
    signal
  );
  return data.map(mapProcessoFromAPI);
}

export async function criarProcesso(
  payload: CriarProcessoPayload
): Promise<Processo> {
  const response = await apiFetch('/api/processos/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: ProcessoAPIResponse = await response.json();
  return mapProcessoFromAPI(data);
}

export async function obterArquivoDocumento(documentId: string, signal?: AbortSignal): Promise<Blob> {
  const response = await apiFetch(`/api/documentos/${encodeURIComponent(documentId)}/download/`, {
    method: 'GET', signal,
  });
  if (!response.ok) throw await parseApiError(response);
  const arquivo = await response.blob();
  if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
    throw new Error('O arquivo recebido não é um PDF ou imagem compatível.');
  }
  return arquivo;
}
