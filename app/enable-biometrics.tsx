import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Input } from '@/src/core/ui/Input';
import { Button } from '@/src/core/ui/Button';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { verifyPassword } from '@/src/core/auth/password-api';
import { useAuthStore } from '@/src/core/auth/store';
import * as Biometric from '@/src/core/biometric';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

export default function EnableBiometricsScreen() {
  const toast = useToast();
  const setBiometricEnabled = useAuthStore((s) => s.setBiometricEnabled);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Biometric.isAvailable().then((value) => {
      if (active) setAvailable(value);
    });
    return () => { active = false; };
  }, []);

  const submit = async () => {
    if (!password) {
      setError('Enter your current password.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      // This checks the signed-in user's password only; it cannot switch accounts.
      await verifyPassword(password);
      await setBiometricEnabled(true, password);
      toast.showSuccess('Fingerprint unlock enabled.');
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Fingerprint unlock"
      back
      footer={
        <Button
          label="Enable fingerprint unlock"
          onPress={submit}
          loading={saving}
          disabled={available !== true}
        />
      }
    >
      <Card>
        <Text style={s.intro}>
          Confirm your password once. It is kept in this device&apos;s secure
          keychain/keystore and only used to refresh your session after a fingerprint
          or face check.
        </Text>
        <Input
          label="Current password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (error) setError(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          placeholder="Your current password"
          onSubmitEditing={submit}
        />
      </Card>

      {available === false ? (
        <Alert tone="warn">
          Fingerprint or face unlock is not available. Enrol a fingerprint or face in
          the device settings, then try again.
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        You can turn this off at any time from More. “Forget this device” removes the
        saved password.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  intro: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
