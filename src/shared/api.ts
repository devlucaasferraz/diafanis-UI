const DEFAULT_API_URL = 'https://api.diafanis.app.br';

export function getApiBaseUrl(): string {
  const envUrl = import.meta.env?.VITE_API_URL;
  const base =
    typeof envUrl === 'string' && envUrl.trim().length > 0
      ? envUrl.trim()
      : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

export function isBrowserWithProxy(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname.includes('vercel.app') ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  );
}

export async function fetchApi(
  path: string,
  options?: RequestInit
): Promise<Response> {
  const baseUrl = getApiBaseUrl();
  const useProxyFirst = isBrowserWithProxy();

  if (useProxyFirst) {
    try {
      const proxyRes = await fetch(path, options);
      if (proxyRes.status !== 404) {
        return proxyRes;
      }
    } catch {
      // Se o proxy relativo não responder, tenta a URL direta configurada
    }
  }

  try {
    return await fetch(`${baseUrl}${path}`, options);
  } catch (err) {
    if (!useProxyFirst && err instanceof TypeError && baseUrl.startsWith('http')) {
      return await fetch(path, options);
    }
    throw err;
  }
}

export async function parseApiErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data === 'object' && data !== null) {
      const messages = Object.entries(data)
        .map(([field, val]) => {
          const text = Array.isArray(val) ? val.join(', ') : String(val);
          return field === 'detail' ||
            field === 'non_field_errors' ||
            field === 'erro'
            ? text
            : `${field}: ${text}`;
        })
        .join(' | ');
      if (messages) return messages;
    }
  } catch {
    // Ignora falha ao fazer parse do corpo de erro
  }
  return `Erro na comunicação com a API (HTTP ${response.status})`;
}
