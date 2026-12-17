import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, fontFamily, radius, spacing } from '@/src/core/theme';
import { Button } from '@/src/core/ui/Button';
import { Alert } from '@/src/core/ui/Card';
import { Input } from '@/src/core/ui/Input';
import * as Biometric from '@/src/core/biometric';
import { storedBiometricEmail } from '@/src/core/storage/secure';
import { useAuthStore } from '@/src/core/auth/store';
import { API_URL } from '@/src/core/config';
import { APP_VERSION } from '@/src/core/version';
import { homeRouteForRole, resolveRole } from '@/src/tenants/wayfarer/navigation';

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
      router.replace(homeRouteForRole(resolveRole(useAuthStore.getState().roles)) as never);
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
      setLocalError('Phone number or email and password are required.');
      return;
    }
    setLocalError(null);
    setSubmitting(true);
    const ok = await login(email.trim(), password);
    setSubmitting(false);
    if (ok) router.replace(homeRouteForRole(resolveRole(useAuthStore.getState().roles)) as never);
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAwareScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={40}
      >
        <View style={s.header}>
          <View style={s.monogram}>
            <Text style={s.monogramText}>W</Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text style={s.headline}>Sign in to field operations.</Text>
            <Text style={s.sub}>Use your work email or Kenyan phone number.</Text>
          </View>
        </View>

        <View style={s.form}>
          <Input
            label="Email or phone number"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (localError) setLocalError(null);
              if (error) clearError();
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="default"
            textContentType="username"
            placeholder="07XX XXX XXX or email"
            returnKeyType="next"
          />

          <View style={{ marginBottom: spacing.md }}>
            <Text style={s.label}>Password</Text>
            <View style={[s.passwordField, passwordFocused && s.fieldFocused]}>
              <TextInput
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (localError) setLocalError(null);
                  if (error) clearError();
                }}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                placeholder="••••••••"
                placeholderTextColor={COLORS.textMuted}
                underlineColorAndroid="transparent"
                returnKeyType="go"
                onSubmitEditing={submit}
                style={s.passwordInput}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                style={({ pressed }) => [s.eyeBtn, { opacity: pressed ? 0.85 : 1 }]}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          {message ? <Alert tone="danger">{message}</Alert> : null}

          <View style={{ gap: 8, paddingTop: 8 }}>
            <Button label="Sign in" onPress={submit} loading={busy} fullWidth />
            {bioReady ? (
              <Button
                label="Unlock with fingerprint"
                variant="outline"
                iconLeft="finger-print"
                onPress={onBiometric}
                loading={bioBusy}
                fullWidth
              />
            ) : null}
            {bioReady && storedEmail ? (
              <Text style={s.stored}>Stored account: {storedEmail}</Text>
            ) : null}
          </View>

          <View style={s.infoCard}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.forest} style={{ marginTop: 1 }} />
            <Text style={s.infoText}>
              Casual crew: sign in with your Kenyan phone number. Your initial password is your phone number until changed.
            </Text>
          </View>
        </View>

        <View style={s.footer}>
          <Text style={s.mono}>{siteHost()}</Text>
          <Text style={s.mono}>v{APP_VERSION}</Text>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
  },
  header: {
    gap: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  monogram: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    color: COLORS.spring,
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
  },
  headline: {
    fontFamily: fontFamily.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.25,
    color: COLORS.text,
  },
  sub: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  form: { gap: 16 },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  passwordField: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.soft,
  },
  fieldFocused: { borderColor: COLORS.ink, backgroundColor: COLORS.surface },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 10,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
  },
  eyeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stored: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: COLORS.soft,
    marginTop: 4,
  },
  infoText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mono: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
});
