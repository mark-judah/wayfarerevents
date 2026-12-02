import { type ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, COLORS, fontFamily, fontSize, shadow, spacing } from '@/src/core/theme';

/** Material 3 elevated card: the unit of grouped content across the app. */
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

const TONE: Record<
  AlertTone,
  { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  info: {
    bg: COLORS.infoContainer,
    fg: COLORS.onInfoContainer,
    icon: 'information-circle-outline',
  },
  success: {
    bg: COLORS.successContainer,
    fg: COLORS.onSuccessContainer,
    icon: 'checkmark-circle-outline',
  },
  warn: {
    bg: COLORS.warnContainer,
    fg: COLORS.onWarnContainer,
    icon: 'warning-outline',
  },
  danger: {
    bg: COLORS.errorContainer,
    fg: COLORS.onErrorContainer,
    icon: 'alert-circle-outline',
  },
};

export function Alert({ tone = 'info', children }: { tone?: AlertTone; children: ReactNode }) {
  const colors = TONE[tone];
  return (
    <View style={[s.alert, { backgroundColor: colors.bg }]}>
      <Ionicons name={colors.icon} size={24} color={colors.fg} style={{ marginTop: 1 }} />
      <Text style={[s.alertText, { color: colors.fg }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.divider,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    flexShrink: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
  },
  flex: { flex: 1 },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  alertText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
});
