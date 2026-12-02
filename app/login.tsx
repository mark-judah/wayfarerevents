import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Biometric from '@/src/core/biometric';
import { storedBiometricEmail } from '@/src/core/storage/secure';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/src/core/ui/Button';
import { useAuthStore } from '@/src/core/auth/store';
import { API_URL } from '@/src/core/config';
import { APP_VERSION } from '@/src/core/version';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';

const APP_ICON = require('@/assets/icon.png');

function siteHost(): string {
  return API_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '') || 'server not configured';
}

export default function Login() {
  const login = useAuthStore((s) => s.login);
  const biometricLogin = useAuthStore((s) => s.biometricLogin);
  const biometricEnabled = useAuthStore((s) => s.biometricEnabled);
  const error = useAuthStore((s) => s.error);
  const status = useAuthStore((s) => s.status);
  const clearError = useAuthStore((s) => s.clearError);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [bioReady, setBioReady] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [storedEmail, setStoredEmail] = useState<string | null>(null);

  const message = localError ?? error;
  const busy = submitting || status === 'loading';

  useEffect(() => {
    let active = true;
    (async () => {
      if (!biometricEnabled) {
        if (active) setBioReady(false);
        return;
      }
      const [available, stored] = await Promise.all([
        Biometric.isAvailable(),
        storedBiometricEmail(),
      ]);
      if (!active) return;
      setBioReady(available && !!stored);
      if (stored) {
        setStoredEmail(stored);
        setEmail((current) => current || stored);
      }
    })();
    return () => {
      active = false;
    };
  }, [biometricEnabled]);

  const onBiometric = async () => {
    setBioBusy(true);
    setLocalError(null);
    const result = await biometricLogin();
    setBioBusy(false);
    if (result.ok) {
      router.replace('/(tabs)/home');
      return;
    }
    if (result.reason === 'cancelled') return;
    if (result.reason === 'no_credentials') {
      setLocalError('No saved fingerprint credentials. Sign in with your password.');
      return;
    }
    setLocalError(result.message ?? 'Fingerprint unlock failed. Use your password.');
  };

  const submit = async () => {
    if (!email.trim() || !password) {
      setLocalError('Email and password are required.');
      return;
    }
    setLocalError(null);
    setSubmitting(true);
    const ok = await login(email.trim(), password);
    setSubmitting(false);
    if (ok) router.replace('/(tabs)/home');
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <LinearGradient
        pointerEvents="none"
        colors={['#FBFCF9', '#F5F7F2']}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAwareScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={40}
      >
        <View style={s.brand}>
          <View style={s.markWrap}>
            <Image source={APP_ICON} style={s.mark} resizeMode="cover" />
          </View>
          <Text style={s.appName}>Wayfarer</Text>
          <Text style={s.tagline}>Field operations, in hand</Text>
        </View>

        <View style={s.card}>
          <Text style={s.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (localError) setLocalError(null);
              if (error) clearError();
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            placeholder="you@wayfarer.co.ke"
            placeholderTextColor={COLORS.textMuted}
            underlineColorAndroid="transparent"
            returnKeyType="next"
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
            style={[
              s.input,
              emailFocused ? s.inputFocused : null,
              { marginBottom: spacing.lg },
            ]}
          />

          <Text style={s.label}>Password</Text>
          <View style={[s.pwRow, passwordFocused ? s.pwRowFocused : null]}>
            <TextInput
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (localError) setLocalError(null);
                if (error) clearError();
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              placeholder="••••••••"
              placeholderTextColor={COLORS.textMuted}
              underlineColorAndroid="transparent"
              returnKeyType="go"
              onSubmitEditing={submit}
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
              style={s.pwInput}
            />
            <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
              <Text style={s.pwToggle}>{showPassword ? 'Hide' : 'Show'}</Text>
            </Pressable>
          </View>
        </View>

        {message ? (
          <View style={s.errBox}>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} style={{ marginTop: 1 }} />
            <Text style={s.errText}>{message}</Text>
          </View>
        ) : null}

        {bioReady ? (
          <>
            <Button
              label="Unlock with fingerprint"
              variant="outline"
              iconLeft="finger-print"
              onPress={onBiometric}
              loading={bioBusy}
              style={{ marginBottom: spacing.md }}
            />
            {storedEmail ? (
              <Text style={s.bioEmail}>Stored account: {storedEmail}</Text>
            ) : null}
          </>
        ) : null}

        <Button label="Sign in" onPress={submit} loading={busy} />

        <View style={s.siteRow}>
          <Ionicons name="server-outline" size={18} color={COLORS.textMuted} />
          <Text style={s.site}>{siteHost()}</Text>
        </View>
        <Text style={s.version}>v{APP_VERSION}</Text>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing.gutter },
  brand: { marginBottom: spacing.xxl },
  markWrap: {
    width: 64,
    height: 64,
    marginBottom: spacing.lg,
  },
  mark: { width: 64, height: 64, borderRadius: 18 },
  appName: {
    fontFamily: fontFamily.display,
    fontSize: 34,
    lineHeight: 39,
    color: COLORS.text,
  },
  tagline: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 28,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 7,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 3,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceAlt,
  },
  inputFocused: { borderColor: COLORS.text, backgroundColor: COLORS.surface },
  pwRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: spacing.md,
  },
  pwRowFocused: { borderColor: COLORS.text, backgroundColor: COLORS.surface },
  pwInput: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: COLORS.text,
    paddingVertical: spacing.md - 3,
  },
  pwToggle: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.bold,
    fontSize: 12,
    padding: spacing.sm,
  },
  errBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: COLORS.errorContainer,
    borderWidth: 1,
    borderColor: COLORS.error,
    marginBottom: spacing.lg,
  },
  errText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    color: COLORS.onErrorContainer,
    lineHeight: 19,
  },
  bioEmail: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  siteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.xxl,
  },
  site: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  version: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});
