import { apiFetch, parseApiError } from '@/shared/api-client';
import type { AuthSessionResponse, AuthUser, LoginPayload, RegisterTrialPayload } from './types';

export interface EmailChallengeResponse {
  challenge_id: string;
  expires_in: number;
  resend_after: number;
}

export type EmailPurpose = 'email' | 'password-reset';

export async function requestEmailCode(email: string, purpose: EmailPurpose = 'email'): Promise<EmailChallengeResponse> {
  return emailRequest(`/api/auth/${purpose}/start/`, { email });
}

export async function confirmEmailCode(challengeId: string, code: string, purpose: EmailPurpose = 'email'): Promise<string> {
  const result = await emailRequest<{ verification_token: string }>(`/api/auth/${purpose}/confirm/`, {
    challenge_id: challengeId, code,
  });
  return result.verification_token;
}

export async function completePasswordReset(email: string, verificationToken: string, password: string): Promise<void> {
  await emailRequest('/api/auth/password-reset/complete/', {
    email, verification_token: verificationToken, password,
  });
}

async function emailRequest<T>(path: string, payload: object): Promise<T> {
  const response = await apiFetch(path, {
    method: 'POST', attachAuth: false, notifyAuthErrors: false,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  if (!response.ok) throw await parseApiError(response, false);
  return response.json();
}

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
