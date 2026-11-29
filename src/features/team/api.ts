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

export async function fetchCollaborators(escritorioId?: string): Promise<Collaborator[]> {
  const query = escritorioId ? `?escritorio=${encodeURIComponent(escritorioId)}` : '';
  const response = await apiFetch(`/api/auth/colaboradores/${query}`, {
    method: 'GET',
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

export async function regenerateInviteCode(escritorioId?: string): Promise<EscritorioSummary> {
  const response = await apiFetch('/api/auth/escritorio/regenerar-convite/', {
    method: 'POST',
    attachAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(escritorioId ? { escritorio: escritorioId } : {}),
  });
  if (!response.ok) {
    throw await parseApiError(response, false);
  }
  return response.json();
}
