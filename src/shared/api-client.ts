const DEFAULT_API_URL = 'https://api.diafanis.app.br';
export const AUTH_TOKEN_STORAGE_KEY = 'diafanis.auth.token';

export interface ApiErrorPayload {
  erro?: string;
  detail?: string;
  code?: string;
  redirect_to?: string;
  trial_expires_at?: string;
  [field: string]: unknown;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  redirectTo?: string;
  trialExpiresAt?: string;
  fieldErrors: Record<string, string>;

  constructor(
    message: string,
    options: {
      status: number;
      code?: string;
      redirectTo?: string;
      trialExpiresAt?: string;
      fieldErrors?: Record<string, string>;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.redirectTo = options.redirectTo;
    this.trialExpiresAt = options.trialExpiresAt;
    this.fieldErrors = options.fieldErrors ?? {};
  }
}

type AuthSignalListener = () => void;
const unauthorizedListeners = new Set<AuthSignalListener>();
const trialExpiredListeners = new Set<AuthSignalListener>();

export function onApiUnauthorized(listener: AuthSignalListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function onApiTrialExpired(listener: AuthSignalListener): () => void {
  trialExpiredListeners.add(listener);
  return () => {
    trialExpiredListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  unauthorizedListeners.forEach((fn) => fn());
}

function notifyTrialExpired(): void {
  trialExpiredListeners.forEach((fn) => fn());
}

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAccessToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignora falhas de storage (modo privado/quota)
  }
}

export function clearStoredAccessToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignora falhas de storage
  }
}

export function getApiBaseUrl(): string {
  const envUrl = import.meta.env?.VITE_API_URL;
  const base =
    typeof envUrl === 'string' && envUrl.trim().length > 0 ? envUrl.trim() : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

function buildLegacyFallbackPath(path: string): string | null {
  if (path.startsWith('/api/faturas/')) {
    return path.replace('/api/faturas/', '/api/faturasfaturas/');
  }
  if (path.startsWith('/api/clientes/')) {
    return path.replace('/api/clientes/', '/api/clientesclientes/');
  }
  return null;
}

export interface ApiFetchOptions extends RequestInit {
  attachAuth?: boolean;
  allowLegacyFallback?: boolean;
  notifyAuthErrors?: boolean;
}

export async function apiFetch(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const {
    attachAuth = true,
    allowLegacyFallback = false,
    notifyAuthErrors = true,
    headers: rawHeaders,
    ...restOptions
  } = options;

  const headers = new Headers(rawHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (attachAuth && !headers.has('Authorization')) {
    const token = getStoredAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const requestInit: RequestInit = {
    ...restOptions,
    headers,
  };

  const baseUrl = getApiBaseUrl();

  const executeFetch = async (urlPrefix: string): Promise<Response> => {
    const res = await fetch(`${urlPrefix}${path}`, requestInit);
    if (allowLegacyFallback && res.status === 404) {
      const legacyPath = buildLegacyFallbackPath(path);
      if (legacyPath) {
        const legacyRes = await fetch(`${urlPrefix}${legacyPath}`, requestInit);
        if (legacyRes.ok || legacyRes.status !== 404) {
          return legacyRes;
        }
      }
    }
    return res;
  };

  const isBrowserWithProxy =
    typeof window !== 'undefined' &&
    (window.location.hostname.includes('vercel.app') ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  let response: Response;
  if (isBrowserWithProxy) {
    try {
      const proxyRes = await executeFetch('');
      if (proxyRes.status !== 404) {
        response = proxyRes;
      } else {
        response = await executeFetch(baseUrl);
      }
    } catch {
      response = await executeFetch(baseUrl);
    }
  } else {
    try {
      response = await executeFetch(baseUrl);
    } catch (err) {
      if (err instanceof TypeError && baseUrl.startsWith('http')) {
        response = await executeFetch('');
      } else {
        throw err;
      }
    }
  }

  if (notifyAuthErrors && response.status === 401 && attachAuth) {
    notifyUnauthorized();
  }

  return response;
}

export async function parseApiError(response: Response, notifyOnTrial = true): Promise<ApiError> {
  const fieldErrors: Record<string, string> = {};
  let code: string | undefined;
  let redirectTo: string | undefined;
  let trialExpiresAt: string | undefined;
  let message = `Erro na comunicação com a API (HTTP ${response.status})`;

  try {
    const data = (await response.json()) as ApiErrorPayload | null;
    if (typeof data === 'object' && data !== null) {
      if (typeof data.code === 'string') code = data.code;
      if (typeof data.redirect_to === 'string') redirectTo = data.redirect_to;
      if (typeof data.trial_expires_at === 'string') trialExpiresAt = data.trial_expires_at;

      if (notifyOnTrial && response.status === 403 && code === 'trial_expired') {
        notifyTrialExpired();
      }

      if (typeof data.detail === 'string' && data.detail.trim()) {
        message = data.detail;
      } else if (typeof data.erro === 'string' && data.erro.trim()) {
        message = data.erro;
      } else {
        const parts: string[] = [];
        for (const [field, val] of Object.entries(data)) {
          if (field === 'code' || field === 'redirect_to' || field === 'trial_expires_at') continue;
          const text = Array.isArray(val) ? val.join(', ') : String(val);
          if (field !== 'detail' && field !== 'non_field_errors' && field !== 'erro') {
            fieldErrors[field] = text;
            parts.push(`${field}: ${text}`);
          } else {
            parts.push(text);
          }
        }
        if (parts.length > 0) {
          message = parts.join(' | ');
        }
      }
    }
  } catch {
    // Corpo não-JSON ou vazio
  }

  return new ApiError(message, {
    status: response.status,
    code,
    redirectTo,
    trialExpiresAt,
    fieldErrors,
  });
}
