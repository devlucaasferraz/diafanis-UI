export type UserRole = 'ADMIN' | 'CLIENTE';

export interface AuthUser {
  id: string;
  nome: string;
  email: string;
  reg_oab: string;
  role: UserRole;
  is_active: boolean;
  is_mock: boolean;
  is_admin: boolean;
  trial_started_at: string | null;
  trial_expires_at: string | null;
  trial_days_remaining: number | null;
  is_trial_expired: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_at: string;
  user: AuthUser;
}

export interface RegisterTrialPayload {
  nome: string;
  email: string;
  password: string;
  reg_oab?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}
