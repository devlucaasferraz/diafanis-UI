import { apiFetch, parseApiError } from '@/shared/api-client';
import type { AuthSessionResponse, AuthUser, LoginPayload, RegisterTrialPayload } from './types';

export async function loginWithEmail(payload: LoginPayload): Promise<AuthSessionResponse> {
  const response = await apiFetch('/api/auth/login/', {
    method: 'POST',
    attachAuth: false,
    notifyAuthErrors: false,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseApiError(response, false);
  }

  return response.json();
}

export async function registerTrialAccount(
  payload: RegisterTrialPayload
): Promise<AuthSessionResponse> {
  const response = await apiFetch('/api/auth/register/', {
    method: 'POST',
    attachAuth: false,
    notifyAuthErrors: false,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseApiError(response, false);
  }

  return response.json();
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const response = await apiFetch('/api/auth/me/', {
    method: 'GET',
    attachAuth: true,
    notifyAuthErrors: false,
  });

  if (!response.ok) {
    throw await parseApiError(response, false);
  }

  return response.json();
}

export async function logoutSession(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout/', {
      method: 'POST',
      attachAuth: true,
      notifyAuthErrors: false,
    });
  } catch {
    // Mesmo em falha de rede, a sessão local será limpa pelo AuthContext
  }
}
