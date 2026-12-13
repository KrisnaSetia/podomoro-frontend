export type DataSourceMode = 'mock' | 'api';

const rawBaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    : undefined;

export const API_BASE_URL = (rawBaseUrl ?? '').replace(/\/+$/, '');

export const DATA_SOURCE_MODE: DataSourceMode = API_BASE_URL ? 'api' : 'mock';

const AUTH_TOKEN_KEY = 'podomoro_auth_token';

export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function buildUrl(
  path: string,
  query?: ApiRequestOptions['query']
): string {
  const base = API_BASE_URL || '';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let url = `${base}${normalizedPath}`;

  if (query) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== '') {
        params.set(key, String(val));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }
  return url;
}

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<TResponse> {
  const {
    method = 'GET',
    body,
    query,
    headers = {},
    timeoutMs = 15_000,
    signal,
  } = options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  try {
    const token = getAuthToken();
    const mergedHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    };

    if (body !== undefined) {
      mergedHeaders['Content-Type'] = 'application/json';
    }
    if (token) {
      mergedHeaders.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(buildUrl(path, query), {
      method,
      headers: mergedHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const isJson = response.headers
      .get('content-type')
      ?.includes('application/json');
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const message =
        typeof payload === 'object' &&
        payload !== null &&
        'message' in payload &&
        typeof (payload as { message?: unknown }).message === 'string'
          ? (payload as { message: string }).message
          : `Permintaan API gagal (${response.status})`;
      const code =
        typeof payload === 'object' &&
        payload !== null &&
        'code' in payload &&
        typeof (payload as { code?: unknown }).code === 'string'
          ? (payload as { code: string }).code
          : undefined;
      throw new ApiClientError(message, response.status, code, payload);
    }

    return payload as TResponse;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError(
        'Koneksi ke server melebihi batas waktu (timeout).',
        408,
        'TIMEOUT'
      );
    }
    throw new ApiClientError(
      'Tidak dapat terhubung ke server backend.',
      0,
      'NETWORK_ERROR',
      error
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
