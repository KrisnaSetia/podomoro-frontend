import { supabase } from "@/src/services/supabaseClient";

const rawBaseUrl =
  typeof import.meta !== "undefined" && import.meta.env
    ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    : undefined;

export const API_BASE_URL = (
  rawBaseUrl?.trim() || "http://localhost:4000"
).replace(/\/+$/, "");

const APP_TOKEN_KEY = "podomoro_auth_token";
const DEVICE_TOKEN_KEY = "purnakas_device_token";

export type ApiAuthMode = "app" | "device" | "supabase" | "none";

export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(APP_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(APP_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(APP_TOKEN_KEY);
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

export function getDeviceToken(): string | null {
  try {
    return window.localStorage.getItem(DEVICE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setDeviceToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(DEVICE_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(DEVICE_TOKEN_KEY);
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

type AuthErrorListener = (code: "DEVICE_REVOKED" | "UNAUTHORIZED") => void;
let authErrorListener: AuthErrorListener | null = null;

export function registerAuthErrorHandler(
  listener: AuthErrorListener | null,
): void {
  authErrorListener = listener;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  authMode?: ApiAuthMode;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: ApiRequestOptions["query"]): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  let url = `${API_BASE_URL}${normalizedPath}`;

  if (query) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== "") {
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
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const {
    method = "GET",
    body,
    query,
    headers = {},
    authMode = "app",
    timeoutMs = 15_000,
    signal,
  } = options;

  const sessionToken = getAuthToken();
  const deviceToken = getDeviceToken();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", onExternalAbort);

  try {
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;
    const mergedHeaders: Record<string, string> = {
      Accept: "application/json",
      ...headers,
    };

    if (body !== undefined && !isFormData) {
      mergedHeaders["Content-Type"] = "application/json";
    }

    if (authMode === "app") {
      const token = getAuthToken();
      if (token) mergedHeaders.Authorization = `Bearer ${token}`;
    } else if (authMode === "device") {
      const deviceToken = getDeviceToken();
      if (deviceToken) mergedHeaders["X-Device-Token"] = deviceToken;
    } else if (authMode === "supabase") {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) mergedHeaders.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(buildUrl(path, query), {
      method,
      headers: mergedHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
      signal: controller.signal,
    });

    const isJson = response.headers
      .get("content-type")
      ?.includes("application/json");
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const errObj =
        typeof payload === "object" && payload !== null && "error" in payload
          ? (
              payload as {
                error?: { code?: string; message?: string; details?: unknown };
              }
            ).error
          : undefined;
      const code = errObj?.code;
      const details = Array.isArray(errObj?.details)
        ? errObj.details[0]
        : undefined;
      const message =
        details?.field && details?.message
          ? details.field + " · " + details.message
          : (errObj?.message ?? `Permintaan API gagal (${response.status})`);

      if (
        response.status === 401 &&
        code === "DEVICE_REVOKED" &&
        getDeviceToken() === deviceToken
      ) {
        setAuthToken(null);
        setDeviceToken(null);
        authErrorListener?.("DEVICE_REVOKED");
      } else if (
        response.status === 401 &&
        authMode === "app" &&
        sessionToken === getAuthToken() &&
        (code === "UNAUTHORIZED" || code === "ACCOUNT_DISABLED")
      ) {
        setAuthToken(null);
        authErrorListener?.("UNAUTHORIZED");
      }

      throw new ApiClientError(
        message,
        response.status,
        code,
        errObj?.details ?? payload,
      );
    }

    if (
      typeof payload === "object" &&
      payload !== null &&
      "ok" in payload &&
      "data" in payload
    ) {
      return (payload as { ok: true; data: TResponse }).data;
    }

    return payload as TResponse;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiClientError(
        "Koneksi ke server melebihi batas waktu (timeout).",
        408,
        "TIMEOUT",
      );
    }
    throw new ApiClientError(
      "Gagal terhubung ke server",
      0,
      "NETWORK_ERROR",
      error,
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}
