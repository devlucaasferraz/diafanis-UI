import type { EscritorioSummary, OfficeRole } from '@/features/auth/types';
import { apiFetch, parseApiError } from '@/shared/api-client';

export interface Collaborator {
  id: string;
  escritorio_id: string | null;
  nome: string;
  email: string;
  reg_oab: string;
  role: OfficeRole;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateCollaboratorPayload {
  nome: string;
  email: string;
  password: string;
  role: OfficeRole;
  reg_oab?: string;
  escritorio?: string;
}

export interface UpdateCollaboratorPayload {
  nome?: string;
  reg_oab?: string;
  role?: OfficeRole;
  is_active?: boolean;
  password?: string;
}

export type OfficeInviteStatus = 'DISPONIVEL' | 'UTILIZADO' | 'EXPIRADO' | 'REVOGADO';

export interface OfficeInvite {
  id: string;
  escritorio_id: string;
  escritorio_nome: string;
  codigo: string;
  role: OfficeRole;
  email_destino: string;
  status: OfficeInviteStatus;
  is_valid: boolean;
  expires_at: string;
  used_at: string | null;
  used_by_nome: string;
  used_by_email: string;
  revogado: boolean;
  criado_por_nome: string;
  created_at: string;
}

export interface CreateOfficeInvitePayload {
  role: OfficeRole;
  email_destino?: string;
  validade_dias?: number;
  escritorio?: string;
}

export async function fetchCollaborators(escritorioId?: string, signal?: AbortSignal): Promise<Collaborator[]> {
  const query = escritorioId ? `?escritorio=${encodeURIComponent(escritorioId)}` : '';
  const response = await apiFetch(`/api/auth/colaboradores/${query}`, {
    method: 'GET',
    signal,
    attachAuth: true,
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function createCollaborator(
  payload: CreateCollaboratorPayload
): Promise<Collaborator> {
  const response = await apiFetch('/api/auth/colaboradores/', {
    method: 'POST',
    attachAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function updateCollaborator(
  id: string,
  payload: UpdateCollaboratorPayload
): Promise<Collaborator> {
  const response = await apiFetch(`/api/auth/colaboradores/${encodeURIComponent(id)}/`, {
    method: 'PATCH',
    attachAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function deactivateCollaborator(id: string): Promise<Collaborator> {
  const response = await apiFetch(`/api/auth/colaboradores/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
    attachAuth: true,
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function fetchAdminEscritorios(): Promise<EscritorioSummary[]> {
  const response = await apiFetch('/api/auth/escritorios/', {
    method: 'GET',
    attachAuth: true,
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function fetchOfficeInvites(escritorioId?: string): Promise<OfficeInvite[]> {
  const query = escritorioId ? `?escritorio=${encodeURIComponent(escritorioId)}` : '';
  const response = await apiFetch(`/api/auth/convites/${query}`, {
    method: 'GET',
    attachAuth: true,
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function createOfficeInvite(
  payload: CreateOfficeInvitePayload
): Promise<OfficeInvite> {
  const response = await apiFetch('/api/auth/convites/', {
    method: 'POST',
    attachAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}

export async function revokeOfficeInvite(id: string): Promise<OfficeInvite> {
  const response = await apiFetch(`/api/auth/convites/${encodeURIComponent(id)}/`, {
    method: 'DELETE',
    attachAuth: true,
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}
