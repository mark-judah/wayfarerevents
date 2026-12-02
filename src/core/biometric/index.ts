import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

/** Biometrics are a native convenience; the web build has no OS prompt. */
export function isModuleAvailable(): boolean {
  return Platform.OS !== 'web';
}

export async function isAvailable(): Promise<boolean> {
  if (!isModuleAvailable()) return false;
  try {
    const hardware = await LocalAuthentication.hasHardwareAsync();
    if (!hardware) return false;
    return await LocalAuthentication.isEnrolledAsync();
  } catch {
    return false;
  }
}

export type BiometricAuthResult = { success: boolean; error?: string };

export async function authenticate(opts: {
  promptMessage?: string;
  cancelLabel?: string;
  fallbackLabel?: string;
} = {}): Promise<BiometricAuthResult> {
  if (!isModuleAvailable()) return { success: false, error: 'biometric_unavailable' };
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: opts.promptMessage ?? 'Unlock Wayfarer Field',
      cancelLabel: opts.cancelLabel ?? 'Cancel',
      fallbackLabel: opts.fallbackLabel ?? 'Use password',
      disableDeviceFallback: false,
    });
    if (result.success) return { success: true };
    return { success: false, error: result.error };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'auth_failed' };
  }
}
