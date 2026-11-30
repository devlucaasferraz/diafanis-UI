import { apiFetch, parseApiError } from '@/shared/api-client';
import {
  Cliente,
  ClienteAPIResponse,
  Documento,
  DocumentoActionAPIResponse,
  Processo,
  ProcessoAPIResponse,
  SessaoTriagemAPIResponse,
  TriageCase,
} from './types';
import {
  mapClienteFromAPI,
  mapDocumentoFromAPI,
  mapProcessoFromAPI,
  mapTriageCaseFromAPI,
} from './utils';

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

export async function listarTriagens(): Promise<TriageCase[]> {
  const response = await apiFetch('/api/triagens/', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: SessaoTriagemAPIResponse[] = await response.json();
  return data.map(mapTriageCaseFromAPI);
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

export async function listarClientes(): Promise<Cliente[]> {
  const response = await apiFetch('/api/clientes/', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: ClienteAPIResponse[] = await response.json();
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

export async function listarProcessos(): Promise<Processo[]> {
  const response = await apiFetch('/api/processos/', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  const data: ProcessoAPIResponse[] = await response.json();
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
