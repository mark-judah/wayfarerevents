import { type ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, radius, spacing } from '@/src/core/theme';

/** Soft tonal container from Ink & Spring Operations. */
export function Card({
  title,
  action,
  children,
  style,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[s.card, style]}>
      {title || action ? (
        <View style={s.header}>
          {title ? <Text style={s.title}>{title}</Text> : <View style={s.flex} />}
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type AlertTone = 'info' | 'success' | 'warn' | 'danger';

export function Alert({ tone = 'info', children }: { tone?: AlertTone; children: ReactNode }) {
  const map = {
    info: { bg: COLORS.soft, fg: COLORS.textSecondary, icon: 'information-circle-outline' as const },
    success: { bg: COLORS.successContainer, fg: COLORS.forest, icon: 'checkmark-circle-outline' as const },
    warn: { bg: COLORS.warnContainer, fg: COLORS.warn, icon: 'warning-outline' as const },
    danger: { bg: COLORS.errorContainer, fg: COLORS.onErrorContainer, icon: 'alert-circle-outline' as const },
  };
  const toneColors = map[tone];
  return (
    <View style={[s.alert, { backgroundColor: toneColors.bg }]}>
      <Ionicons name={toneColors.icon} size={18} color={toneColors.fg} style={{ marginTop: 1 }} />
      <Text style={[s.alertText, { color: toneColors.fg }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: COLORS.soft,
    borderRadius: radius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  title: {
    flexShrink: 1,
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.text,
  },
  flex: { flex: 1 },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  alertText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
});
