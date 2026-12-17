import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, radius } from '@/src/core/theme';
import { Button } from '@/src/core/ui/Button';
import { Alert } from '@/src/core/ui/Card';
import { useAuthStore } from '@/src/core/auth/store';
import { API_URL } from '@/src/core/config';
import { homeRouteForRole, resolveRole } from '@/src/tenants/wayfarer/navigation';

function siteHost(): string {
  return API_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '') || '—';
}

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
      router.replace(homeRouteForRole(resolveRole(useAuthStore.getState().roles)) as never);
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

  useEffect(() => {
    if (prompted.current) return;
    prompted.current = true;
    void tryUnlock();
  }, [tryUnlock]);

  const signInWithPassword = async () => {
    await forgetDevice();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={s.top}>
        <View style={s.brand}>
          <View style={s.mark}>
            <Text style={s.markText}>W</Text>
          </View>
          <Text style={s.brandText}>Wayfarer Field</Text>
        </View>
        <Text style={s.locked}>Locked</Text>
      </View>

      <View style={s.main}>
        <View style={s.iconCircle}>
          <Ionicons name="finger-print" size={38} color={COLORS.ink} />
        </View>
        <View style={{ alignItems: 'center', gap: 4, maxWidth: 290 }}>
          <Text style={s.title}>
            Welcome back{fullName ? `, ${String(fullName).split(' ')[0]}` : ''}.
          </Text>
          <Text style={s.sub}>
            Unlock Wayfarer Field to continue{email ? ` as ${email}` : ''}.
          </Text>
        </View>

        {error ? (
          <View style={{ width: '100%', maxWidth: 320 }}>
            <Alert tone="danger">{error}</Alert>
          </View>
        ) : null}

        <View style={{ width: '100%', maxWidth: 320, gap: 8, paddingTop: 8 }}>
          <Button
            label="Unlock with fingerprint"
            iconLeft="finger-print"
            onPress={() => void tryUnlock()}
            loading={busy}
            fullWidth
          />
          <Pressable
            onPress={() => void signInWithPassword()}
            accessibilityRole="button"
            style={({ pressed }) => [s.secondaryBtn, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Text style={s.secondaryText}>Use password instead</Text>
          </Pressable>
        </View>
      </View>

      <Text style={s.footer}>Session protected · {siteHost()}</Text>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas, paddingHorizontal: 20, paddingVertical: 24 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { color: COLORS.spring, fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22 },
  brandText: { color: COLORS.text, fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 20 },
  locked: { color: COLORS.textSecondary, fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16 },
  main: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingVertical: 24,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: radius.pill,
    backgroundColor: COLORS.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.text,
    fontFamily: fontFamily.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.25,
    textAlign: 'center',
  },
  sub: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  secondaryBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  secondaryText: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
});
