import * as SecureStore from 'expo-secure-store';

/**
 * The password kept for biometric replay. Unlike the packhouse app's plain
 * AsyncStorage, this is the OS keychain/keystore (encrypted at rest) and is
 * only written after the user proves the password to enable fingerprint unlock.
 */
export type BiometricCredentials = { email: string; password: string };

const KEY = 'wayfarer_biometric_credentials';

async function available(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

export const biometricCredentials = {
  async get(): Promise<BiometricCredentials | null> {
    if (!(await available())) return null;
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<BiometricCredentials>;
      if (typeof parsed.email === 'string' && parsed.email && typeof parsed.password === 'string' && parsed.password) {
        return { email: parsed.email, password: parsed.password };
      }
      return null;
    } catch {
      return null;
    }
  },

  async set(credentials: BiometricCredentials): Promise<void> {
    if (!(await available())) {
      throw new Error('Secure storage is not available on this device.');
    }
    await SecureStore.setItemAsync(KEY, JSON.stringify(credentials));
  },

  async clear(): Promise<void> {
    if (!(await available())) return;
    try {
      await SecureStore.deleteItemAsync(KEY);
    } catch {
      // Nothing to clear.
    }
  },
};

/** The stored account email only, for prefilling the login screen. */
export async function storedBiometricEmail(): Promise<string | null> {
  const credentials = await biometricCredentials.get();
  return credentials?.email ?? null;
}
