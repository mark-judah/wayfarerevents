import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, shadow, spacing } from '@/src/core/theme';

/**
 * One list-card language for Events, Enquiries, Casuals, Claims and the Gate
 * log: compact type, a single white card and a quiet footer rule.
 */
export function ListCard({
  children,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  if (!onPress) return <View style={s.card}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: COLORS.primaryContainer }}
      style={({ pressed }) => [s.card, pressed ? { opacity: 0.82 } : null]}
    >
      {children}
    </Pressable>
  );
}

export function ListTop({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.top}>
      <View style={s.topLeft}>{left}</View>
      {right ?? null}
    </View>
  );
}

export function ListTitle({ children, lines = 2 }: { children: ReactNode; lines?: number }) {
  return <Text style={s.title} numberOfLines={lines}>{children}</Text>;
}

export function ListMeta({ children, lines = 1 }: { children: ReactNode; lines?: number }) {
  return <Text style={s.meta} numberOfLines={lines}>{children}</Text>;
}

export function ListTrail({
  icon = 'git-commit-outline',
  children,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
}) {
  return (
    <View style={s.trail}>
      <Ionicons name={icon} size={13} color={COLORS.textMuted} />
      <Text style={s.trailText} numberOfLines={1}>{children}</Text>
    </View>
  );
}

export function ListFooter({ children }: { children: ReactNode }) {
  return <View style={s.footer}>{children}</View>;
}

export function ListStat({
  label,
  value,
  tone,
  align = 'left',
}: {
  label: string;
  value: string;
  tone?: string;
  align?: 'left' | 'right';
}) {
  return (
    <View style={align === 'right' ? s.statRight : s.stat}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, tone ? { color: tone } : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function ListFooterText({ children }: { children: ReactNode }) {
  return <Text style={s.footerText} numberOfLines={2}>{children}</Text>;
}

export function ListLink({ label }: { label: string }) {
  return (
    <View style={s.link}>
      <Text style={s.linkText}>{label}</Text>
      <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
    overflow: 'hidden',
    ...shadow.sm,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  title: {
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
    color: COLORS.text,
    marginTop: 6,
  },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  trail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  trailText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: 10,
    marginTop: 12,
  },
  stat: { flex: 1 },
  statRight: { alignItems: 'flex-end' },
  statLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 9,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.textMuted,
  },
  statValue: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    lineHeight: 18,
    color: COLORS.text,
    marginTop: 1,
  },
  footerText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 10,
    lineHeight: 14,
    color: COLORS.textMuted,
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  linkText: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
});
