import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/src/core/auth/store';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';

const MARK = require('@/assets/wayfarer-mark.png');

export default function BiometricLockScreen() {
  const biometricLogin = useAuthStore((s) => s.biometricLogin);
  const forgetDevice = useAuthStore((s) => s.forgetDevice);
  const email = useAuthStore((s) => s.email);
  const fullName = useAuthStore((s) => s.fullName);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prompted = useRef(false);

  const tryUnlock = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await biometricLogin();
    setBusy(false);
    if (result.ok) {
      router.replace('/(tabs)/home');
      return;
    }
    if (result.reason === 'cancelled') return;
    if (result.reason === 'unavailable') {
      setError('Fingerprint unlock is not available on this device. Use your password.');
      return;
    }
    if (result.reason === 'no_credentials') {
      setError('No saved fingerprint credentials. Use your password to sign in again.');
      return;
    }
    setError(result.message ?? "Couldn't verify. Try again or use your password.");
  }, [busy, biometricLogin]);

  // Prompt as soon as the lock screen appears, once per visit.
  useEffect(() => {
    if (prompted.current) return;
    prompted.current = true;
    tryUnlock();
  }, [tryUnlock]);

  const usePassword = async () => {
    // Clears the saved fingerprint credentials so the password path cannot be
    // looped back into a lock the device can no longer satisfy.
    await forgetDevice();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.content}>
        <View style={s.markWrap}>
          <Image source={MARK} style={s.mark} resizeMode="contain" />
        </View>
        <Text style={s.title}>{fullName ?? email ?? 'Welcome back'}</Text>
        <Text style={s.subtitle}>Unlock Wayfarer Field with your fingerprint or face.</Text>

        <Pressable
          onPress={tryUnlock}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Unlock with fingerprint"
          style={({ pressed }) => [s.unlock, { opacity: busy ? 0.6 : pressed ? 0.85 : 1 }]}
        >
          {busy ? (
            <ActivityIndicator color={COLORS.onPrimaryContainer} />
          ) : (
            <Ionicons name="finger-print" size={40} color={COLORS.onPrimaryContainer} />
          )}
        </Pressable>

        {error ? (
          <View style={s.errorBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable onPress={usePassword} hitSlop={8} style={s.linkBtn}>
          <Text style={s.linkText}>Use password instead</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  markWrap: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: 72, height: 72 },
  title: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.text,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  unlock: {
    marginTop: spacing.lg,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.md,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: COLORS.errorContainer,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    maxWidth: 320,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.onErrorContainer,
  },
  linkBtn: { marginTop: spacing.md, padding: spacing.md },
  linkText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.primary,
  },
});
