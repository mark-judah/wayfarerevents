import type { AxiosRequestConfig } from 'axios';
import { api } from './client';

/**
 * Server Scripts of type API publish `frappe.flags.result`, and Frappe wraps the
 * whole flags dict: `{ message: { result: { ok, data, meta } } }`. Older or
 * hand-written replies may be a bare message or a bare result object; accept
 * all three so a shape change never breaks a screen silently.
 */
export type ScriptPayload<T> = {
  ok: boolean;
  data: T;
  meta?: Record<string, unknown>;
};

type AnyRecord = Record<string, unknown>;

function isRecord(value: unknown): value is AnyRecord {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function unwrapNode(body: unknown): unknown {
  let node = body;
  // A few wrappers deep at most: message -> result.
  for (let depth = 0; depth < 3; depth += 1) {
    if (!isRecord(node)) return node;
    if (isRecord(node.message)) {
      node = node.message;
      continue;
    }
    if (isRecord(node.result)) {
      node = node.result;
      continue;
    }
    return node;
  }
  return node;
}

function failureMessage(node: AnyRecord, body: unknown): string {
  const candidates = [node.error, node.message, (body as AnyRecord | null)?.message];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return 'The server could not complete the request.';
}

export function readScriptResult<T>(body: unknown): ScriptPayload<T> {
  const node = unwrapNode(body);
  if (!isRecord(node)) {
    throw new Error('Unexpected response from the server.');
  }
  // A failed script may omit `data`; report its own message first.
  if (node.ok === false) throw new Error(failureMessage(node, body));
  if (!('data' in node)) {
    throw new Error('Unexpected response from the server.');
  }
  return {
    ok: node.ok !== false,
    data: node.data as T,
    meta: isRecord(node.meta) ? node.meta : undefined,
  };
}

export function unwrapScriptResult<T>(body: unknown): T {
  return readScriptResult<T>(body).data;
}

/** GET/POST a Server Script API and return its unwrapped data + meta. */
export async function callScript<T>(config: AxiosRequestConfig): Promise<ScriptPayload<T>> {
  return readScriptResult<T>(await api<unknown>(config));
}
