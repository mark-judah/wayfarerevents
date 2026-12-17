import axios from 'axios';
import { requireApiUrl } from '@/src/core/config';
import { api } from '@/src/core/api/client';
import { storage, StorageKeys } from '@/src/core/storage';
import { recordNetwork } from '@/src/core/debug/debugLogStore';
import { callScript } from '@/src/core/api/script-result';
import { attachStartTime, elapsed, logError, logRequest, logResponse, type LoggableConfig } from '@/src/core/api/log';
import { parseFullName } from './helpers';

export type LoginRawResponse = {
  status: number;
  body: { full_name?: string; message?: string };
  setCookie: string | null;
};

/** POST /api/method/login, form-encoded. The password is never logged or stored. */
export async function loginRequest(email: string, password: string): Promise<LoginRawResponse> {
  const baseUrl = requireApiUrl();
  const form = new URLSearchParams();
  form.append('usr', email);
  form.append('pwd', password);

  const config: LoggableConfig = attachStartTime({
    method: 'POST',
    url: `${baseUrl}/api/method/login`,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: { usr: email, pwd: '<redacted>' },
  });
  logRequest(config);

  try {
    const res = await axios.post(`${baseUrl}/api/method/login`, form.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 30000,
      validateStatus: () => true,
    });
    const duration = elapsed(config);
    logResponse({ ...res, config: { ...res.config, ...config } } as never, duration);
    recordNetwork({
      status: res.status >= 200 && res.status < 300 ? 'success' : 'error',
      method: 'POST',
      url: '/api/method/login',
      httpStatus: res.status,
      durationMs: duration,
      // Never the password, and never the Set-Cookie header.
      payload: { usr: email },
      response: res.data ?? {},
    });
    const setCookie =
      (res.headers['set-cookie'] as string[] | string | undefined) ?? null;
    const cookieHeader = Array.isArray(setCookie) ? setCookie.join('; ') : setCookie;
    return { status: res.status, body: res.data ?? {}, setCookie: cookieHeader };
  } catch (err) {
    const duration = elapsed(config);
    logError(err as never, duration);
    const e = err as { message?: string };
    recordNetwork({
      status: 'error',
      method: 'POST',
      url: '/api/method/login',
      durationMs: duration,
      payload: { usr: email },
      response: e.message ?? 'Network error',
    });
    return { status: 0, body: { message: e.message ?? 'Network error' }, setCookie: null };
  }
}


export type ImpersonationUser = {
  id: string;
  fullName: string;
  email: string;
  isCurrent: boolean;
};

/** Enabled System Users available for the impersonation menu. */
export async function listImpersonationUsers(query?: string): Promise<ImpersonationUser[]> {
  const { data } = await callScript<ImpersonationUser[]>({
    method: 'GET',
    url: '/api/method/listImpersonationUsers',
    params: query && query.trim() ? { q: query.trim() } : {},
  });
  return Array.isArray(data) ? data : [];
}

/** Sign in as another user through Frappe's built-in impersonation endpoint.
 *  The response carries a fresh session cookie for that user; the caller saves
 *  the current administrator cookie first so it can return later. */
export async function impersonateRequest(
  user: string,
  reason: string,
): Promise<LoginRawResponse> {
  const baseUrl = requireApiUrl();
  const cookie = await storage.get(StorageKeys.cookie);
  if (!cookie) return { status: 401, body: { message: 'Not signed in.' }, setCookie: null };
  try {
    const res = await axios.post(
      `${baseUrl}/api/method/frappe.core.doctype.user.user.impersonate`,
      { user, reason },
      {
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        timeout: 30000,
        validateStatus: () => true,
      },
    );
    const rawCookie =
      (res.headers['set-cookie'] as string[] | string | undefined) ?? null;
    const setCookie = Array.isArray(rawCookie) ? rawCookie.join('; ') : rawCookie;
    return { status: res.status, body: res.data ?? {}, setCookie };
  } catch (err) {
    const e = err as { message?: string };
    return { status: 0, body: { message: e.message ?? 'Network error' }, setCookie: null };
  }
}

export type RolesPayload = {
  user: string;
  fullName: string;
  roles: string[];
  mustChangePassword?: boolean;
};

/** Session roles from the deployed getCurrentUserRoles Server Script. */
export async function fetchCurrentUserRoles(): Promise<RolesPayload> {
  const { data } = await callScript<RolesPayload>({
    method: 'POST',
    url: '/api/method/getCurrentUserRoles',
  });
  return data;
}

/** The User doctype's own full_name, for accounts whose login body is blank. */
export async function fetchRealFullName(email: string): Promise<string | null> {
  const body = await api<unknown>({
    method: 'GET',
    url: '/api/method/frappe.client.get_value',
    params: {
      doctype: 'User',
      filters: JSON.stringify({ name: email }),
      fieldname: JSON.stringify(['full_name']),
    },
  });
  return parseFullName(body);
}

/** Best-effort server-side logout; the local cookie is dropped regardless. */
export async function logoutRequest(): Promise<void> {
  await api({ method: 'POST', url: '/api/method/logout' });
}
