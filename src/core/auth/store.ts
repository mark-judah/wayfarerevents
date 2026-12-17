import { create } from 'zustand';
import * as Biometric from '@/src/core/biometric';
import { useServerFeatures } from '@/src/core/api/server-features';
import { storage, StorageKeys } from '@/src/core/storage';
import { biometricCredentials } from '@/src/core/storage/secure';
import { authRepository, type ImpersonationOutcome } from './repository';

export type BiometricOutcome =
  | { ok: true }
  | {
      ok: false;
      reason: 'cancelled' | 'unavailable' | 'no_credentials' | 'auth_failed';
      message?: string;
    };

type AuthState = {
  status: 'idle' | 'loading' | 'success' | 'error';
  error: string | null;
  fullName: string | null;
  email: string | null;
  hasSession: boolean;
  hydrated: boolean;
  roles: string[];
  mustChangePassword: boolean;
  biometricEnabled: boolean;
  biometricLocked: boolean;
  /** True while a System Manager is viewing the app as another user. */
  impersonating: boolean;
  impersonatedBy: string | null;

  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  impersonate: (userId: string) => Promise<ImpersonationOutcome>;
  stopImpersonation: () => Promise<ImpersonationOutcome>;
  biometricLogin: () => Promise<BiometricOutcome>;
  setBiometricEnabled: (on: boolean, password?: string) => Promise<void>;
  unlock: () => void;
  logout: () => Promise<void>;
  forgetDevice: () => Promise<void>;
  clearError: () => void;
  hasRole: (role: string) => boolean;
  markPasswordChanged: () => Promise<void>;
};

const initial = {
  status: 'idle' as const,
  error: null,
  fullName: null,
  email: null,
  hasSession: false,
  roles: [] as string[],
};

export const useAuthStore = create<AuthState>((set, get) => ({
  ...initial,
  hydrated: false,
  mustChangePassword: false,
  biometricEnabled: false,
  biometricLocked: false,
  impersonating: false,
  impersonatedBy: null,

  hydrate: async () => {
    const session = await authRepository.loadSession();
    const flag = await storage.get(StorageKeys.biometricEnabled);
    let enabled = flag === '1';
    if (enabled) {
      const credentials = await biometricCredentials.get();
      if (!credentials) {
        enabled = false;
      } else if (
        session.hasSession &&
        session.email &&
        credentials.email.toLowerCase() !== session.email.toLowerCase()
      ) {
        // A different account now owns this session; never replay the old one's
        // fingerprint credential into it.
        enabled = false;
        await biometricCredentials.clear().catch(() => {});
        await storage.remove(StorageKeys.biometricEnabled).catch(() => {});
      }
    }
    set({
      hasSession: session.hasSession,
      roles: session.roles,
      fullName: session.fullName,
      email: session.email,
      mustChangePassword: session.mustChangePassword,
      hydrated: true,
      biometricEnabled: enabled,
      // Lock even if the hardware is temporarily unavailable: the lock screen
      // then offers the password path instead of silently opening the session.
      biometricLocked: session.hasSession && enabled,
      impersonating: Boolean(session.impersonatingBy),
      impersonatedBy: session.impersonatingBy,
    });
  },

  login: async (email, password) => {
    set({ status: 'loading', error: null });
    const result = await authRepository.login(email, password);
    if (!result.ok) {
      set({ status: 'error', error: result.error, hasSession: false });
      return false;
    }
    useServerFeatures.getState().reset();

    // Biometric credentials belong to one account. A password login for the
    // same account refreshes the stored password; a different account clears it.
    const cleanEmail = email.trim();
    if (get().biometricEnabled) {
      const stored = await biometricCredentials.get();
      if (!stored || stored.email.toLowerCase() !== cleanEmail.toLowerCase()) {
        await biometricCredentials.clear().catch(() => {});
        await storage.remove(StorageKeys.biometricEnabled).catch(() => {});
        set({ biometricEnabled: false });
      } else {
        await biometricCredentials.set({ email: cleanEmail, password }).catch(() => {});
      }
    }

    set({
      status: 'success',
      error: null,
      email: cleanEmail,
      fullName: result.fullName,
      hasSession: true,
      roles: result.roles,
      mustChangePassword: result.mustChangePassword,
      biometricLocked: false,
      impersonating: false,
      impersonatedBy: null,
    });
    return true;
  },

  impersonate: async (userId) => {
    const result = await authRepository.impersonate(userId);
    if (!result.ok) return result;
    useServerFeatures.getState().reset();
    set({
      status: 'success',
      error: null,
      email: result.email,
      fullName: result.fullName,
      hasSession: true,
      roles: result.roles,
      mustChangePassword: result.mustChangePassword,
      biometricLocked: false,
      impersonating: true,
      impersonatedBy: result.impersonatedBy ?? get().fullName ?? 'Administrator',
    });
    return result;
  },

  stopImpersonation: async () => {
    const result = await authRepository.stopImpersonation();
    if (!result.ok) return result;
    useServerFeatures.getState().reset();
    set({
      status: 'success',
      error: null,
      email: result.email,
      fullName: result.fullName,
      hasSession: true,
      roles: result.roles,
      mustChangePassword: result.mustChangePassword,
      biometricLocked: false,
      impersonating: false,
      impersonatedBy: null,
    });
    return result;
  },

  biometricLogin: async () => {
    if (!(await Biometric.isAvailable())) {
      return { ok: false, reason: 'unavailable' };
    }
    const auth = await Biometric.authenticate({
      promptMessage: 'Unlock Wayfarer Field',
      cancelLabel: 'Cancel',
      fallbackLabel: 'Use password',
    });
    if (!auth.success) {
      if (auth.error === 'user_cancel' || auth.error === 'system_cancel') {
        return { ok: false, reason: 'cancelled' };
      }
      return { ok: false, reason: 'auth_failed', message: auth.error };
    }
    const credentials = await biometricCredentials.get();
    if (!credentials) return { ok: false, reason: 'no_credentials' };

    const result = await authRepository.login(credentials.email, credentials.password);
    if (!result.ok) {
      return { ok: false, reason: 'auth_failed', message: result.error };
    }
    useServerFeatures.getState().reset();
    set({
      status: 'success',
      error: null,
      email: credentials.email,
      fullName: result.fullName,
      hasSession: true,
      roles: result.roles,
      mustChangePassword: result.mustChangePassword,
      hydrated: true,
      biometricLocked: false,
    });
    return { ok: true };
  },

  setBiometricEnabled: async (on, password) => {
    if (on) {
      const email = get().email;
      if (!email) throw new Error('Sign in with a password before enabling fingerprint unlock.');
      if (!password) throw new Error('Enter your current password.');
      await biometricCredentials.set({ email, password });
      await storage.set(StorageKeys.biometricEnabled, '1');
      set({ biometricEnabled: true });
      return;
    }
    await biometricCredentials.clear();
    await storage.remove(StorageKeys.biometricEnabled);
    set({ biometricEnabled: false, biometricLocked: false });
  },

  unlock: () => set({ biometricLocked: false }),

  logout: async () => {
    const biometricEnabled = get().biometricEnabled;
    await authRepository.logout();
    useServerFeatures.getState().reset();
    // A soft sign-out keeps the biometric key so the same device can sign back
    // in with fingerprint; "Forget this device" removes it.
    set({
      ...initial,
      hydrated: true,
      mustChangePassword: false,
      biometricEnabled,
      biometricLocked: false,
      impersonating: false,
      impersonatedBy: null,
    });
  },

  forgetDevice: async () => {
    await authRepository.logout();
    await biometricCredentials.clear();
    await storage.remove(StorageKeys.biometricEnabled);
    useServerFeatures.getState().reset();
    set({
      ...initial,
      hydrated: true,
      mustChangePassword: false,
      biometricEnabled: false,
      biometricLocked: false,
      impersonating: false,
      impersonatedBy: null,
    });
  },

  clearError: () => set({ error: null, status: 'idle' }),

  hasRole: (role) => get().roles.includes(role) || get().roles.includes('Administrator'),

  markPasswordChanged: async () => {
    await storage.set(StorageKeys.mustChangePassword, '0');
    set({ mustChangePassword: false });
  },
}));
