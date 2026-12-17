import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '@/src/core/auth/store';
import { Button } from '@/src/core/ui/Button';
import { useToast } from '@/src/core/ui/Toast';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';
import { homeRouteForRole, resolveRole } from '@/src/tenants/wayfarer/navigation';

/** Shown at the top of Home while a System Manager is viewing as another user. */
export function ImpersonationBanner() {
  const toast = useToast();
  const impersonating = useAuthStore((s) => s.impersonating);
  const impersonatedBy = useAuthStore((s) => s.impersonatedBy);
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
  const [busy, setBusy] = useState(false);

  if (!impersonating) return null;

  const stop = async () => {
    setBusy(true);
    const result = await useAuthStore.getState().stopImpersonation();
    setBusy(false);
    if (!result.ok) {
      toast.showError(result.error);
      return;
    }
    toast.showSuccess(`Returned to ${result.fullName}.`);
    router.replace(homeRouteForRole(resolveRole(result.roles)) as never);
  };

  return (
    <View style={s.banner}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.title} numberOfLines={1}>
          Viewing as {fullName || email || 'user'}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          Admin session: {impersonatedBy || 'Administrator'}
        </Text>
      </View>
      <Button
        label="Return to admin"
        size="sm"
        loading={busy}
        onPress={() => void stop()}
      />
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    backgroundColor: COLORS.warnContainer,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: COLORS.warn,
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  sub: {
    color: COLORS.warn,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
});
