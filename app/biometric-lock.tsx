import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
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

const APP_ICON = require('@/assets/icon.png');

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
      <LinearGradient
        pointerEvents="none"
        colors={['#FBFCF9', '#F5F7F2']}
        style={StyleSheet.absoluteFill}
      />
      <View style={s.content}>
        <View style={s.markWrap}>
          <Image source={APP_ICON} style={s.mark} resizeMode="cover" />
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
            <ActivityIndicator color={COLORS.onPrimary} />
          ) : (
            <Ionicons name="finger-print" size={40} color={COLORS.onPrimary} />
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
  safe: { flex: 1 },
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
  mark: { width: 72, height: 72, borderRadius: 20 },
  title: {
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 28,
    color: COLORS.text,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  unlock: {
    marginTop: spacing.lg,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.md,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: COLORS.errorContainer,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: COLORS.error,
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
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
});
