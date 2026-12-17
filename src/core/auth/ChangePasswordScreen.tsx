import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Input } from '@/src/core/ui/Input';
import { Button } from '@/src/core/ui/Button';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { ackPasswordChanged, changePassword } from './password-api';

const MIN_LENGTH = 8;

export function ChangePasswordScreen() {
  const toast = useToast();
  const biometricEnabled = useAuthStore((s) => s.biometricEnabled);
  const setBiometricEnabled = useAuthStore((s) => s.setBiometricEnabled);
  const markPasswordChanged = useAuthStore((s) => s.markPasswordChanged);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!current) {
      setError('Enter your current password.');
      return;
    }
    if (next.length < MIN_LENGTH) {
      setError(`The new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError('The new passwords do not match.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await changePassword(current, next);
      await markPasswordChanged().catch(() => {});
      await ackPasswordChanged().catch(() => {});
      if (biometricEnabled) {
        // The stored password is now stale; make the user re-enable with the new one.
        await setBiometricEnabled(false).catch(() => {});
        toast.showSuccess(
          'Password changed. Fingerprint unlock was turned off; enable it again with the new password.',
        );
      } else {
        toast.showSuccess('Password changed. Other devices were signed out.');
      }
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Change password"
      back
      footer={<Button label="Update password" onPress={submit} loading={saving} />}
    >
      <Card>
        <Input
          label="Current password"
          value={current}
          onChangeText={(v) => {
            setCurrent(v);
            if (error) setError(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          placeholder="Your current password"
        />
        <Input
          label="New password"
          value={next}
          onChangeText={(v) => {
            setNext(v);
            if (error) setError(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          placeholder={`At least ${MIN_LENGTH} characters`}
        />
        <Input
          label="Confirm new password"
          value={confirm}
          onChangeText={(v) => {
            setConfirm(v);
            if (error) setError(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          placeholder="Repeat the new password"
          onSubmitEditing={submit}
        />
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        You stay signed in on this device. Every other session for your account is
        signed out.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
