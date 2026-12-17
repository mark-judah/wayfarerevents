import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';

/** Shared list-card surface — soft tonal Ink & Spring container. */
export function ListCard({
  children,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const t = useTokens();
  const surface = { backgroundColor: t.colors.surfaceCard, borderRadius: 24, padding: 16, marginBottom: 16 };
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [surface, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={surface}>{children}</View>;
}


/** Canonical list row used for grouped lists across the app. */
export function ListRow({
  leading,
  title,
  subtitle,
  value,
  valueTone,
  onPress,
  trailing,
  chevron,
  first,
  accessibilityLabel,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  value?: string;
  valueTone?: 'default' | 'positive' | 'warning' | 'negative';
  onPress?: () => void;
  trailing?: ReactNode;
  chevron?: boolean;
  first?: boolean;
  accessibilityLabel?: string;
}) {
  const t = useTokens();
  const toneColor =
    valueTone === 'positive'
      ? t.colors.feedbackSuccess
      : valueTone === 'warning'
        ? t.colors.feedbackWarning
        : valueTone === 'negative'
          ? t.colors.feedbackError
          : t.colors.textPrimary;
  const content = (
    <>
      {leading ?? null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{
            color: t.colors.textPrimary,
            ...t.typography.headingSmallEmphasized,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[2], marginTop: 4, flexWrap: 'wrap' }}>
            {typeof subtitle === 'string' ? (
              <Text
                numberOfLines={1}
                style={{
                  color: t.colors.textSecondary,
                  ...t.typography.bodySm,
                }}
              >
                {subtitle}
              </Text>
            ) : (
              subtitle
            )}
          </View>
        ) : null}
      </View>
      {value ? (
        <Text
          numberOfLines={1}
          style={{
            color: toneColor,
            fontFamily: t.fontFamilies.mono,
            fontSize: 14,
            textAlign: 'right',
          }}
        >
          {value}
        </Text>
      ) : null}
      {trailing ?? (chevron ? <Ionicons name="chevron-forward" size={16} color={t.colors.textTertiary} /> : null)}
    </>
  );
  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: t.spacing[3],
    minHeight: 56,
    paddingVertical: t.spacing[3],
    borderTopWidth: first ? 0 : 1,
    borderTopColor: t.colors.borderSecondary,
  };
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
      >
        {content}
      </Pressable>
    );
  }
  return <View style={rowStyle}>{content}</View>;
}

export function ListTop({ left, right }: { left: ReactNode; right?: ReactNode }) {
  const t = useTokens();
  return (
    <View style={[s.top, { gap: t.spacing[2] }]}>
      <View style={s.topLeft}>{left}</View>
      {right ?? null}
    </View>
  );
}

export function ListTitle({ children, lines = 2 }: { children: ReactNode; lines?: number }) {
  const t = useTokens();
  return (
    <Text
      numberOfLines={lines}
      style={{
        color: t.colors.textPrimary,
        ...t.typography.headingSmallEmphasized,
      }}
    >
      {children}
    </Text>
  );
}

export function ListMeta({ children, lines = 1 }: { children: ReactNode; lines?: number }) {
  const t = useTokens();
  return (
    <Text
      numberOfLines={lines}
      style={{
        color: t.colors.textSecondary,
        ...t.typography.bodySm,
      }}
    >
      {children}
    </Text>
  );
}

export function ListTrail({
  icon = 'git-commit-outline',
  children,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
}) {
  const t = useTokens();
  return (
    <View style={[s.trail, { gap: t.spacing[1] }]}>
      <Ionicons name={icon} size={13} color={t.colors.textTertiary} />
      <Text
        numberOfLines={1}
        style={{
          color: t.colors.textSecondary,
          ...t.typography.labelSmall,
        }}
      >
        {children}
      </Text>
    </View>
  );
}

export function ListFooter({ children }: { children: ReactNode }) {
  const t = useTokens();
  return (
    <View
      style={[
        s.footer,
        {
          marginTop: t.spacing[3],
          paddingTop: t.spacing[3],
          borderTopColor: t.colors.borderSecondary,
        },
      ]}
    >
      {children}
    </View>
  );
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
  const t = useTokens();
  return (
    <View style={align === 'right' ? s.statRight : s.stat}>
      <Text
        style={{
          color: t.colors.textSecondary,
          ...t.typography.labelSmall,
        }}
      >
        {label}
      </Text>
      <Text
        numberOfLines={1}
        style={{
          color: tone ?? t.colors.textPrimary,
          fontFamily: t.fontFamilies.mono700,
          fontSize: 14,
          lineHeight: 20,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function ListFooterText({ children }: { children: ReactNode }) {
  const t = useTokens();
  return (
    <Text
      numberOfLines={2}
      style={{
        color: t.colors.textSecondary,
        ...t.typography.bodySm,
      }}
    >
      {children}
    </Text>
  );
}

export function ListLink({ label }: { label: string }) {
  const t = useTokens();
  return (
    <View style={[s.link, { gap: t.spacing[1] }]}>
      <Text
        style={{
          color: t.colors.textPrimary,
          ...t.typography.labelSmall,
          fontFamily: t.fontFamilies.sans600,
        }}
      >
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={14} color={t.colors.textTertiary} />
    </View>
  );
}

const s = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  trail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stat: { flex: 1, gap: 2 },
  statRight: { alignItems: 'flex-end', gap: 2 },
  link: { flexDirection: 'row', alignItems: 'center' },
});
