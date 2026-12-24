import type { paths } from '@quran/api-contract';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getLocale } from '@/core/i18n';

import { apiBaseUrl } from './base-url';
import { REQUEST_TIMEOUT_MS, requestSignal } from './request-timeout';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code?: string) {
    super(code === undefined ? `HTTP ${status}` : `HTTP ${status} (${code})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type ApiGetOptions = {
  headers?: Record<string, string>;
  /** Values for `{name}` placeholders in the contract path, e.g. `{ id }` for `/fiqh/questions/{id}`. Encoded once. */
  pathParams?: Record<string, string>;
  /** The caller's cancel. It combines with the request timeout: either one aborts the request. */
  signal?: AbortSignal;
  query?: Record<string, string | number | null | undefined>;
  timeoutMs?: number;
};

export async function apiGet(path: keyof paths, options: ApiGetOptions = {}): Promise<Response> {
  const href = requestHref(path, options.query, options.pathParams);

  // The timeout covers the wait for the response headers. A timeout or an unreachable server throws a NetworkError.
  const request = requestSignal(options.timeoutMs ?? REQUEST_TIMEOUT_MS, options.signal);
  try {
    return await fetch(href, {
      headers: requestHeaders(options.headers),
      signal: request.signal,
    });
  } catch (error) {
    throw request.fail(error);
  } finally {
    request.done();
  }
}

type ApiPostOptions = {
  headers?: Record<string, string>;
  /** Values for `{name}` placeholders in the contract path. Encoded once, as in apiGet. */
  pathParams?: Record<string, string>;
  /** The caller's cancel. It combines with the request timeout: either one aborts the request. */
  signal?: AbortSignal;
  timeoutMs?: number;
};

/** A JSON POST to our API. It has the same headers, timeout and NetworkError handling as apiGet. A missing body sends none. */
export async function apiPost(path: keyof paths, body?: unknown, options: ApiPostOptions = {}): Promise<Response> {
  return sendJson('POST', path, body, options);
}

/** A JSON PUT to our API. Same headers, timeout and errors as apiPost. */
export async function apiPut(path: keyof paths, body: unknown, options: ApiPostOptions = {}): Promise<Response> {
  return sendJson('PUT', path, body, options);
}

/** A JSON PATCH to our API. Same headers, timeout and errors as apiPost. */
export async function apiPatch(path: keyof paths, body: unknown, options: ApiPostOptions = {}): Promise<Response> {
  return sendJson('PATCH', path, body, options);
}

/** A JSON DELETE. With a body (the token travels in the body, never in the URL) or without one. Same headers as apiPost. */
export async function apiDelete(path: keyof paths, body?: unknown, options: ApiPostOptions = {}): Promise<Response> {
  return sendJson('DELETE', path, body, options);
}

async function sendJson(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: keyof paths,
  body: unknown,
  options: ApiPostOptions,
): Promise<Response> {
  const href = requestHref(path, undefined, options.pathParams);
  // No body means no JSON Content-Type either: an empty request states no type.
  const json = body === undefined ? undefined : JSON.stringify(body);
  const headers = json === undefined ? options.headers : { 'Content-Type': 'application/json', ...options.headers };

  const request = requestSignal(options.timeoutMs ?? REQUEST_TIMEOUT_MS, options.signal);
  try {
    return await fetch(href, {
      body: json,
      headers: requestHeaders(headers),
      method,
      signal: request.signal,
    });
  } catch (error) {
    throw request.fail(error);
  } finally {
    request.done();
  }
}

function requestHref(path: keyof paths, query?: ApiGetOptions['query'], pathParams?: Record<string, string>): string {
  let resolved: string = path;
  for (const [name, value] of Object.entries(pathParams ?? {})) {
    resolved = resolved.replace(`{${name}}`, encodeURIComponent(value));
  }
  const url = new URL(`${apiBaseUrl()}/api/v1${resolved}`);
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) {
      continue;
    }
    search.set(key, String(value));
  }

  const encoded = search.toString();
  return encoded.length === 0 ? url.href : `${url.href}?${encoded}`;
}

function requestHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    Accept: 'application/json',
    'Accept-Language': getLocale(),
    'X-Platform': appPlatform(),
    'X-App-Version': appVersion(),
    ...extra,
  };
}

export async function apiError(response: Response): Promise<ApiError> {
  return new ApiError(response.status, await problemCode(response));
}

async function problemCode(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null || !('code' in body)) {
      return undefined;
    }
    return typeof body.code === 'string' ? body.code : undefined;
  } catch {
    return undefined;
  }
}

function appPlatform(): 'ios' | 'android' {
  return Platform.OS === 'android' ? 'android' : 'ios';
}

function appVersion(): string {
  const version = Constants.expoConfig?.version;
  return typeof version === 'string' && version.length > 0 ? version : '0.0.0';
}
