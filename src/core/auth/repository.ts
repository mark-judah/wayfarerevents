import { mapAxiosError } from '@/src/core/api/client';
import { callScript } from '@/src/core/api/script-result';
import { storage, StorageKeys } from '@/src/core/storage';
import { loginRequest, fetchCurrentUserRoles, fetchRealFullName, logoutRequest } from './api';
import { extractSidCookie, loginError, needsRealName, parseRoles } from './helpers';

export type LoginOutcome =
  | { ok: true; fullName: string; roles: string[] }
  | { ok: false; error: string };

export type StoredSession = {
  hasSession: boolean;
  roles: string[];
  fullName: string | null;
  email: string | null;
};

function storedRoles(raw: string | null): string[] {
  if (!raw) return [];
  try {
    return parseRoles(JSON.parse(raw));
  } catch {
    return [];
  }
}

export const authRepository = {
  async login(email: string, password: string): Promise<LoginOutcome> {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Email and password are required.' };
    }

    let res: Awaited<ReturnType<typeof loginRequest>>;
    try {
      res = await loginRequest(cleanEmail, password);
    } catch (err) {
      // A missing app config throws before the request; never leave the button spinning.
      return { ok: false, error: mapAxiosError(err).message };
    }
    if (res.status !== 200) {
      return { ok: false, error: loginError(res.status, res.body) };
    }

    const cookie = extractSidCookie(res.setCookie);
    if (!cookie) {
      return { ok: false, error: 'Login succeeded but no session cookie was returned.' };
    }
    // The cookie is the session. Nothing else is needed to call the API.
    await Promise.all([
      storage.set(StorageKeys.cookie, cookie),
      storage.set(StorageKeys.email, cleanEmail),
    ]);

    let roles: string[] = [];
    let fullName = (res.body.full_name ?? '').trim() || cleanEmail;

    try {
      const payload = await fetchCurrentUserRoles();
      roles = parseRoles(payload.roles);
      if (payload.fullName && payload.fullName.trim()) fullName = payload.fullName.trim();
      await storage.set(StorageKeys.userRoles, JSON.stringify(roles));
    } catch (err) {
      // A missing roles method must not block a valid session; the tab resolver
      // then falls back to the safe default. A rejected session does.
      if (mapAxiosError(err).status === 401) {
        await storage.clearSession();
        return { ok: false, error: 'The server rejected the session. Please sign in again.' };
      }
    }

    // The login body's full_name is often blank or the email; get_current_user_roles
    // normally supplies the real one, with the User doctype as the last fallback.
    if (needsRealName(fullName)) {
      const real = await fetchRealFullName(cleanEmail).catch(() => null);
      if (real && !needsRealName(real)) fullName = real;
    }
    await storage.set(StorageKeys.fullName, fullName);

    return { ok: true, fullName, roles };
  },

  async logout(): Promise<void> {
    // Best effort: a dead session is still a session the device should forget.
    await logoutRequest().catch(() => {});
    await storage.clearSession();
  },

  async loadSession(): Promise<StoredSession> {
    const [cookie, roles, fullName, email] = await Promise.all([
      storage.get(StorageKeys.cookie),
      storage.get(StorageKeys.userRoles),
      storage.get(StorageKeys.fullName),
      storage.get(StorageKeys.email),
    ]);
    return { hasSession: !!cookie, roles: storedRoles(roles), fullName, email };
  },

  async loadRoles(): Promise<string[]> {
    return storedRoles(await storage.get(StorageKeys.userRoles));
  },

  /** Ask the site whether the stored cookie still names a signed-in user.
   *  Used only after a 403, to tell "session expired" from "you may not do that". */
  async validateSession(): Promise<boolean> {
    try {
      const { data } = await callScript<{ user?: string }>({
        method: 'GET',
        url: '/api/method/healthCheck',
      });
      return typeof data?.user === 'string' && data.user !== 'Guest';
    } catch {
      return false;
    }
  },
};

/**
 * 401 always means the session is gone. A 403 may be an expired cookie or a
 * legitimate permission refusal, so ask healthCheck before signing the user out.
 */
export async function isSessionExpired(status: number): Promise<boolean> {
  if (status === 401) return true;
  if (status !== 403) return false;
  return !(await authRepository.validateSession());
}
