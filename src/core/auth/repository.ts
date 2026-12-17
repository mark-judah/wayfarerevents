import { mapAxiosError } from '@/src/core/api/client';
import { callScript } from '@/src/core/api/script-result';
import { storage, StorageKeys } from '@/src/core/storage';
import {
  loginRequest,
  impersonateRequest,
  fetchCurrentUserRoles,
  fetchRealFullName,
  logoutRequest,
} from './api';
import {
  extractSidCookie,
  extractSidPair,
  loginError,
  needsRealName,
  normalizeLoginCredentials,
  parseRoles,
} from './helpers';

export type LoginOutcome =
  | { ok: true; fullName: string; roles: string[]; mustChangePassword: boolean }
  | { ok: false; error: string };

export type StoredSession = {
  hasSession: boolean;
  roles: string[];
  fullName: string | null;
  email: string | null;
  mustChangePassword: boolean;
  impersonatingBy: string | null;
};

export type ImpersonationOutcome =
  | {
      ok: true;
      fullName: string;
      email: string;
      roles: string[];
      mustChangePassword: boolean;
      impersonatedBy?: string;
    }
  | { ok: false; error: string };

function storedRoles(raw: string | null): string[] {
  if (!raw) return [];
  try {
    return parseRoles(JSON.parse(raw));
  } catch {
    return [];
  }
}

export const authRepository = {
  async login(identifier: string, password: string): Promise<LoginOutcome> {
    if (!identifier.trim() || !password) {
      return { ok: false, error: 'Phone number or email and password are required.' };
    }
    const credentials = normalizeLoginCredentials(identifier, password);
    const cleanEmail = credentials.identifier;

    let res: Awaited<ReturnType<typeof loginRequest>>;
    try {
      res = await loginRequest(cleanEmail, credentials.password);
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
    await storage.clearImpersonation();
    await Promise.all([
      storage.set(StorageKeys.cookie, cookie),
      storage.set(StorageKeys.email, cleanEmail),
    ]);

    let roles: string[] = [];
    let fullName = (res.body.full_name ?? '').trim() || cleanEmail;
    let mustChangePassword = false;

    try {
      const payload = await fetchCurrentUserRoles();
      roles = parseRoles(payload.roles);
      mustChangePassword = payload.mustChangePassword === true;
      if (payload.fullName && payload.fullName.trim()) fullName = payload.fullName.trim();
      await Promise.all([
        storage.set(StorageKeys.userRoles, JSON.stringify(roles)),
        storage.set(StorageKeys.mustChangePassword, mustChangePassword ? '1' : '0'),
      ]);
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
    if (needsRealName(fullName) && cleanEmail.includes('@')) {
      const real = await fetchRealFullName(cleanEmail).catch(() => null);
      if (real && !needsRealName(real)) fullName = real;
    }
    await storage.set(StorageKeys.fullName, fullName);

    return { ok: true, fullName, roles, mustChangePassword };
  },

  async logout(): Promise<void> {
    // Best effort: a dead session is still a session the device should forget.
    await logoutRequest().catch(() => {});
    await storage.clearSession();
  },

  async loadSession(): Promise<StoredSession> {
    const [cookie, roles, fullName, email, mustChange, impersonatingBy] = await Promise.all([
      storage.get(StorageKeys.cookie),
      storage.get(StorageKeys.userRoles),
      storage.get(StorageKeys.fullName),
      storage.get(StorageKeys.email),
      storage.get(StorageKeys.mustChangePassword),
      storage.get(StorageKeys.impersonatedBy),
    ]);
    return {
      hasSession: !!cookie,
      roles: storedRoles(roles),
      fullName,
      email,
      mustChangePassword: mustChange === '1',
      impersonatingBy: impersonatingBy || null,
    };
  },

  /** Sign in as another user while keeping the current administrator session
   *  on the device so "Return to admin" can restore it without a password. */
  async impersonate(userId: string): Promise<ImpersonationOutcome> {
    if (!userId.trim()) return { ok: false, error: 'Choose a user to impersonate.' };
    const [currentCookie, existingImpersonator] = await Promise.all([
      storage.get(StorageKeys.cookie),
      storage.get(StorageKeys.impersonatorCookie),
    ]);
    if (!currentCookie) return { ok: false, error: 'Not signed in.' };
    if (existingImpersonator) {
      return { ok: false, error: 'Return to your admin account before impersonating another user.' };
    }

    const [originalEmail, originalFullName, originalRoles, originalMustChange] = await Promise.all([
      storage.get(StorageKeys.email),
      storage.get(StorageKeys.fullName),
      storage.get(StorageKeys.userRoles),
      storage.get(StorageKeys.mustChangePassword),
    ]);

    const res = await impersonateRequest(userId, 'Viewing the Wayfarer Field app as this user');
    if (res.status !== 200) {
      return { ok: false, error: loginError(res.status, res.body) };
    }
    const cookie = extractSidPair(res.setCookie);
    if (!cookie) {
      return { ok: false, error: 'Impersonation succeeded but no session cookie was returned.' };
    }

    await storage.set(StorageKeys.cookie, cookie);
    try {
      const payload = await fetchCurrentUserRoles();
      const roles = parseRoles(payload.roles);
      const fullName = (payload.fullName || '').trim() || userId;
      const email = payload.user || userId;
      const mustChangePassword = payload.mustChangePassword === true;
      await Promise.all([
        storage.set(StorageKeys.impersonatorCookie, currentCookie),
        storage.set(StorageKeys.impersonatorEmail, originalEmail ?? ''),
        storage.set(StorageKeys.impersonatorFullName, originalFullName ?? ''),
        storage.set(StorageKeys.impersonatorRoles, originalRoles ?? '[]'),
        storage.set(
          StorageKeys.impersonatorMustChangePassword,
          originalMustChange === '1' ? '1' : '0',
        ),
        storage.set(
          StorageKeys.impersonatedBy,
          originalFullName || originalEmail || 'Administrator',
        ),
        storage.set(StorageKeys.email, email),
        storage.set(StorageKeys.fullName, fullName),
        storage.set(StorageKeys.userRoles, JSON.stringify(roles)),
        storage.set(StorageKeys.mustChangePassword, mustChangePassword ? '1' : '0'),
      ]);
      return {
        ok: true,
        fullName,
        email,
        roles,
        mustChangePassword,
        impersonatedBy: originalFullName || originalEmail || 'Administrator',
      };
    } catch (err) {
      await Promise.all([
        storage.set(StorageKeys.cookie, currentCookie),
        storage.set(StorageKeys.email, originalEmail ?? ''),
        storage.set(StorageKeys.fullName, originalFullName ?? ''),
        storage.set(StorageKeys.userRoles, originalRoles ?? '[]'),
        storage.set(StorageKeys.mustChangePassword, originalMustChange === '1' ? '1' : '0'),
      ]);
      return { ok: false, error: mapAxiosError(err).message };
    }
  },

  /** Sign out the impersonated user and restore the saved administrator session. */
  async stopImpersonation(): Promise<ImpersonationOutcome> {
    const [cookie, email, fullName, rolesRaw, mustChange] = await Promise.all([
      storage.get(StorageKeys.impersonatorCookie),
      storage.get(StorageKeys.impersonatorEmail),
      storage.get(StorageKeys.impersonatorFullName),
      storage.get(StorageKeys.impersonatorRoles),
      storage.get(StorageKeys.impersonatorMustChangePassword),
    ]);
    if (!cookie) {
      return { ok: false, error: 'There is no admin session saved to return to.' };
    }

    await logoutRequest().catch(() => {});
    await Promise.all([
      storage.set(StorageKeys.cookie, cookie),
      storage.set(StorageKeys.email, email ?? ''),
      storage.set(StorageKeys.fullName, fullName ?? ''),
      storage.set(StorageKeys.userRoles, rolesRaw ?? '[]'),
      storage.set(StorageKeys.mustChangePassword, mustChange === '1' ? '1' : '0'),
    ]);
    await storage.clearImpersonation();

    let roles = storedRoles(rolesRaw);
    let resolvedName = fullName || email || 'Administrator';
    let resolvedEmail = email ?? '';
    let mustChangePassword = mustChange === '1';
    try {
      const payload = await fetchCurrentUserRoles();
      const freshRoles = parseRoles(payload.roles);
      if (freshRoles.length) roles = freshRoles;
      if (payload.fullName && payload.fullName.trim()) resolvedName = payload.fullName.trim();
      if (payload.user) resolvedEmail = payload.user;
      mustChangePassword = payload.mustChangePassword === true;
      await Promise.all([
        storage.set(StorageKeys.email, resolvedEmail),
        storage.set(StorageKeys.fullName, resolvedName),
        storage.set(StorageKeys.userRoles, JSON.stringify(roles)),
        storage.set(StorageKeys.mustChangePassword, mustChangePassword ? '1' : '0'),
      ]);
    } catch {
      // The saved admin cookie is restored; the next request can refresh roles.
    }
    return {
      ok: true,
      fullName: resolvedName,
      email: resolvedEmail,
      roles,
      mustChangePassword,
    };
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
