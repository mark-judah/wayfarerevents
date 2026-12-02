import { StyleSheet, Text, View } from 'react-native';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

export type ChipTone =
  | 'live'
  | 'open'
  | 'completed'
  | 'cancelled'
  | 'warn'
  | 'info'
  | 'success'
  | 'danger'
  | 'neutral';

const TONES: Record<ChipTone, { bg: string; fg: string; dot: string }> = {
  live: {
    bg: COLORS.successContainer,
    fg: COLORS.onSuccessContainer,
    dot: COLORS.success,
  },
  open: {
    bg: COLORS.primaryContainer,
    fg: COLORS.onPrimaryContainer,
    dot: COLORS.primary,
  },
  completed: {
    bg: COLORS.surfaceVariant,
    fg: COLORS.onSurfaceVariant,
    dot: COLORS.outline,
  },
  cancelled: {
    bg: COLORS.errorContainer,
    fg: COLORS.onErrorContainer,
    dot: COLORS.error,
  },
  warn: {
    bg: COLORS.warnContainer,
    fg: COLORS.onWarnContainer,
    dot: COLORS.warn,
  },
  info: {
    bg: COLORS.infoContainer,
    fg: COLORS.onInfoContainer,
    dot: COLORS.info,
  },
  success: {
    bg: COLORS.successContainer,
    fg: COLORS.onSuccessContainer,
    dot: COLORS.success,
  },
  danger: {
    bg: COLORS.errorContainer,
    fg: COLORS.onErrorContainer,
    dot: COLORS.error,
  },
  neutral: {
    bg: COLORS.surfaceVariant,
    fg: COLORS.onSurfaceVariant,
    dot: COLORS.outline,
  },
};

/** Material tonal status chip. `inverse` is for the purple hero cards. */
export function StatusChip({
  label,
  tone = 'neutral',
  dot = true,
  inverse = false,
}: {
  label: string;
  tone?: ChipTone;
  dot?: boolean;
  inverse?: boolean;
}) {
  const colors = TONES[tone];
  return (
    <View
      style={[
        s.chip,
        { backgroundColor: inverse ? 'rgba(255, 255, 255, 0.16)' : colors.bg },
      ]}
    >
      {dot ? (
        <View
          style={[s.dot, { backgroundColor: inverse ? COLORS.onPrimary : colors.dot }]}
        />
      ) : null}
      <Text
        style={[s.label, { color: inverse ? COLORS.onPrimary : colors.fg }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
});
