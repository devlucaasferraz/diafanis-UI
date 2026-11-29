export type UserRole = 'ADMIN' | 'GESTOR' | 'ADVOGADO' | 'ASSISTENTE';
export type OfficeRole = Exclude<UserRole, 'ADMIN'>;

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  GESTOR: 'Gestor',
  ADVOGADO: 'Advogado',
  ASSISTENTE: 'Assistente',
};

export interface EscritorioSummary {
  id: string;
  nome: string;
  cnpj: string | null;
  telefone?: string;
  cep?: string;
  endereco?: string;
  cidade?: string;
  uf?: string;
  ativo: boolean;
  is_mock: boolean;
  trial_started_at: string | null;
  trial_expires_at: string | null;
  trial_days_remaining: number | null;
  is_trial_expired: boolean;
  max_colaboradores: number;
  colaboradores_ativos_count: number;
}

export interface UserPermissions {
  can_access_financial: boolean;
  can_manage_team: boolean;
  can_manage_plans: boolean;
  can_delete_records: boolean;
}

export interface AuthUser {
  id: string;
  escritorio_id: string | null;
  escritorio: EscritorioSummary | null;
  nome: string;
  email: string;
  reg_oab: string;
  role: UserRole;
  is_active: boolean;
  is_mock: boolean;
  email_verified?: boolean;
  is_admin: boolean;
  is_gestor: boolean;
  permissions: UserPermissions;
  trial_started_at: string | null;
  trial_expires_at: string | null;
  trial_days_remaining: number | null;
  is_trial_expired: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AuthSessionResponse {
  access_token: string;
  refresh_token?: string;
  token_type: 'Bearer';
  expires_in?: number;
  expires_at: string;
  scope?: string;
  user: AuthUser;
}

export interface RegisterTrialPayload {
  email_verification_token: string;
  nome: string;
  email: string;
  password: string;
  role?: OfficeRole;
  reg_oab?: string;
  escritorio_nome?: string;
  cnpj?: string;
  telefone?: string;
  cep?: string;
  endereco?: string;
  cidade?: string;
  uf?: string;
  codigo_convite?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}
