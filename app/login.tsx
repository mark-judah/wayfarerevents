import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, fontFamily } from '@/src/core/theme';
import { Button } from '@/src/core/ui/Button';
import { Alert } from '@/src/core/ui/Card';
import { HeaderRings } from '@/src/core/ui/HeaderRings';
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
  const insets = useSafeAreaInsets();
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
    <View style={s.screen}>
      <LinearGradient
        colors={['#E6F4D0', '#E8F5D3', '#EBF6D9', '#EEF7E0', '#F0F8E3']}
        locations={[0, 0.3, 0.6, 0.85, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.7, y: 1 }}
        style={s.backdrop}
      >
        <HeaderRings width={250} height={230} style={{ top: -22, right: -30 }} />
      </LinearGradient>

      <KeyboardAwareScrollView
        contentContainerStyle={[
          s.scroll,
          {
            paddingTop: insets.top + 34,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={40}
      >
        <View style={s.brandRow}>
          <View style={s.logo}>
            <Text style={s.logoW}>W</Text>
            <Text style={s.logoText}>WAYFARER</Text>
          </View>
          <Text style={s.eyebrow}>FIELD OPERATIONS</Text>
        </View>

        <Text style={s.headline}>Sign in to field{'\n'}operations.</Text>
        <Text style={s.sub}>Use your work email or Kenyan phone number.</Text>

        <View style={s.form}>
          <Text style={s.label}>Email or phone number</Text>
          <TextInput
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
            placeholderTextColor={COLORS.textMuted}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
            underlineColorAndroid="transparent"
            returnKeyType="next"
            style={[
              s.emailInput,
              emailFocused ? s.inputFocused : null,
            ]}
          />

          <Text style={[s.label, { marginTop: 18 }]}>Password</Text>
          <View style={[s.passwordField, passwordFocused ? s.inputFocused : null]}>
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
              style={({ pressed }) => [s.eyeBtn, { opacity: pressed ? 0.75 : 1 }]}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={22}
                color={COLORS.textSecondary}
              />
            </Pressable>
          </View>

          {message ? (
            <View style={{ marginTop: 14 }}>
              <Alert tone="danger">{message}</Alert>
            </View>
          ) : null}

          <Pressable
            onPress={busy ? undefined : () => void submit()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            style={({ pressed }) => [
              s.signIn,
              { opacity: busy ? 0.7 : pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={s.signInLabel}>Sign in</Text>
            <View style={s.signInArrow}>
              {busy ? (
                <ActivityIndicator size="small" color={COLORS.text} />
              ) : (
                <Ionicons name="arrow-forward" size={20} color={COLORS.text} />
              )}
            </View>
          </Pressable>

          {bioReady ? (
            <Button
              label="Unlock with fingerprint"
              variant="outline"
              iconLeft="finger-print-outline"
              onPress={() => void onBiometric()}
              loading={bioBusy}
              fullWidth
              style={{ marginTop: 12 }}
            />
          ) : null}
          {bioReady && storedEmail ? (
            <Text style={s.stored}>Stored account: {storedEmail}</Text>
          ) : null}

          <View style={s.infoCard}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={COLORS.forest}
              style={{ marginTop: 1 }}
            />
            <Text style={s.infoText}>
              <Text style={s.infoStrong}>Casual crew:</Text> sign in with your Kenyan phone number.
              Your initial password is your phone number until changed.
            </Text>
          </View>
        </View>

        <View style={s.spacer} />

        <View style={s.footer}>
          <Text style={s.mono}>{siteHost()}</Text>
          <Text style={s.mono}>v{APP_VERSION}</Text>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.surface },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 250,
    overflow: 'hidden',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 29,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logo: {
    width: 34,
    height: 34,
    borderRadius: 7,
    backgroundColor: '#0B0E0C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 1,
  },
  logoW: {
    color: COLORS.surface,
    fontFamily: fontFamily.extraBold,
    fontSize: 16.5,
    lineHeight: 17,
    letterSpacing: -0.8,
  },
  logoText: {
    color: COLORS.surface,
    fontFamily: fontFamily.semiBold,
    fontSize: 3.7,
    lineHeight: 5,
    letterSpacing: 0.3,
    marginTop: -1,
  },
  eyebrow: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.7,
    color: '#3F4D39',
  },
  headline: {
    marginTop: 14,
    fontFamily: fontFamily.extraBold,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -0.2,
    color: COLORS.text,
  },
  sub: {
    marginTop: 12,
    fontFamily: fontFamily.regular,
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.textSecondary,
  },
  form: {
    marginTop: 34,
  },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 19,
    color: COLORS.text,
    marginBottom: 5,
  },
  emailInput: {
    minHeight: 53,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#89A165',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    color: COLORS.text,
  },
  passwordField: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.soft,
    paddingLeft: 16,
    paddingRight: 6,
  },
  inputFocused: {
    borderColor: COLORS.forest,
    backgroundColor: COLORS.surface,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    color: COLORS.text,
  },
  eyeBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signIn: {
    marginTop: 24,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 10,
  },
  signInLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 22,
    color: COLORS.text,
  },
  signInArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stored: {
    marginTop: 8,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  infoCard: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.headerTintLight,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  infoText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#46543F',
  },
  infoStrong: {
    fontFamily: fontFamily.bold,
    color: COLORS.text,
  },
  spacer: { flex: 1, minHeight: 28 },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#E5EAE2',
    paddingTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mono: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textMuted,
  },
});
