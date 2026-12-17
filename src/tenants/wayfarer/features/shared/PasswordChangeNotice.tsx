import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/src/core/auth/store';
import { showDialog } from '@/src/core/ui/DialogHost';
import { COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/core/theme';

let promptedFor: string | null = null;

/** Prompt anyone still signing in with their initial phone-number password to
 *  choose a new one. The banner stays until the password is changed. */
export function PasswordChangeNotice() {
  const mustChange = useAuthStore((s) => s.mustChangePassword);
  const email = useAuthStore((s) => s.email);

  useEffect(() => {
    if (!mustChange) {
      promptedFor = null;
      return;
    }
    const key = email ?? 'unknown';
    if (promptedFor === key) return;
    promptedFor = key;
    showDialog(
      'Change your password',
      'You are still using your phone number as your password. Choose a private password so only you can sign in.',
      [
        { text: 'Later', style: 'cancel' },
        {
          text: 'Change password',
          onPress: () => {
            router.push('/change-password');
          },
        },
      ],
      { name: 'key-outline', tone: 'info' },
    );
  }, [email, mustChange]);

  if (!mustChange) return null;

  return (
    <Pressable
      onPress={() => router.push('/change-password')}
      accessibilityRole="button"
      accessibilityLabel="Change your initial password"
      style={({ pressed }) => [s.card, pressed && { opacity: 0.86 }]}
    >
      <Ionicons name="key-outline" size={18} color={COLORS.onWarnContainer} />
      <View style={s.body}>
        <Text style={s.title}>Change your initial password</Text>
        <Text style={s.detail}>
          Your password is still your phone number. Tap to choose a private password.
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.onWarnContainer} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: COLORS.warnContainer,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  body: { flex: 1 },
  title: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: COLORS.onWarnContainer,
  },
  detail: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 16,
    color: COLORS.onWarnContainer,
    marginTop: 1,
  },
});
