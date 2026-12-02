import type { AxiosError, AxiosResponse } from 'axios';

const TAG = '[API]';

export type LoggableConfig = {
  method?: string;
  url?: string;
  baseURL?: string;
  headers?: unknown;
  params?: unknown;
  data?: unknown;
  _startTime?: number;
};

function fullUrl(config: LoggableConfig): string {
  const base = config.baseURL ?? '';
  const url = config.url ?? '';
  if (!base || /^https?:\/\//.test(url)) return url;
  return base.replace(/\/+$/, '') + '/' + url.replace(/^\/+/, '');
}

/** Fields whose values must never reach the console or the on-device request log. */
const SECRET_KEY =
  /^(password|pwd|old_password|new_password|confirm_password|api_key|api_secret|token|sid|reset_password_key|key)$/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 8) return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEY.test(key) ? '<redacted>' : redact(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Parse a JSON body if needed and redact credential-shaped fields before logging. */
export function safeBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return redact(JSON.parse(body));
    } catch {
      return body;
    }
  }
  return redact(body);
}

function redactHeaders(headers: unknown): Record<string, unknown> | undefined {
  if (!headers || typeof headers !== 'object') return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
    if (k.toLowerCase() === 'cookie' && typeof v === 'string' && v.length) {
      out[k] = '<sid present>';
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function attachStartTime<T extends LoggableConfig>(config: T): T {
  config._startTime = Date.now();
  return config;
}

export function elapsed(config: LoggableConfig | undefined): number {
  if (!config) return 0;
  return config._startTime ? Date.now() - config._startTime : 0;
}

export function logRequest(config: LoggableConfig): void {
  const method = (config.method ?? 'GET').toUpperCase();
  console.log(`${TAG} → ${method} ${fullUrl(config)}`);
  const headers = redactHeaders(config.headers);
  if (headers && Object.keys(headers).length > 0) console.log(`${TAG}   headers:`, headers);
  if (config.params) console.log(`${TAG}   params:`, config.params);
  if (config.data !== undefined) console.log(`${TAG}   body:`, safeBody(config.data));
}

export function logResponse(response: AxiosResponse, durationMs: number): void {
  const cfg = response.config as LoggableConfig;
  const method = (cfg.method ?? 'GET').toUpperCase();
  console.log(`${TAG} ← ${response.status} ${method} ${fullUrl(cfg)} (${durationMs}ms)`);
  console.log(`${TAG}   response:`, safeBody(response.data));
}

export function logError(error: AxiosError, durationMs: number): void {
  const cfg = error.config as LoggableConfig | undefined;
  const method = (cfg?.method ?? 'GET').toUpperCase();
  const url = cfg ? fullUrl(cfg) : '(no config)';
  const status = error.response?.status ?? 'no-response';
  console.log(`${TAG} ✗ ${status} ${method} ${url} (${durationMs}ms) — ${error.message}`);
  if (error.response?.data !== undefined) {
    console.log(`${TAG}   error body:`, safeBody(error.response.data));
  }
}
