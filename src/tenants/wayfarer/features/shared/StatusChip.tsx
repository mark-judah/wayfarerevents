import { StyleSheet, Text, View } from 'react-native';
import { borderRadius, COLORS, fontFamily, spacing } from '@/src/core/theme';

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
    bg: COLORS.primarySoft,
    fg: COLORS.primary,
    dot: COLORS.primary,
  },
  open: {
    bg: COLORS.primarySoft,
    fg: COLORS.primary,
    dot: COLORS.primary,
  },
  completed: {
    bg: COLORS.secondary,
    fg: COLORS.onSecondary,
    dot: COLORS.onSecondary,
  },
  cancelled: {
    bg: COLORS.errorContainer,
    fg: COLORS.error,
    dot: COLORS.error,
  },
  warn: {
    bg: COLORS.warnContainer,
    fg: COLORS.warn,
    dot: COLORS.warn,
  },
  info: {
    bg: COLORS.infoContainer,
    fg: COLORS.info,
    dot: COLORS.info,
  },
  success: {
    bg: COLORS.primarySoft,
    fg: COLORS.primary,
    dot: COLORS.primary,
  },
  danger: {
    bg: COLORS.errorContainer,
    fg: COLORS.error,
    dot: COLORS.error,
  },
  neutral: {
    bg: COLORS.secondary,
    fg: COLORS.onSecondary,
    dot: COLORS.onSecondary,
  },
};

/** Heritage badge pill: tracked uppercase label, champagne/green tonal fill. */
export function StatusChip({
  label,
  tone = 'neutral',
  dot = false,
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
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  dot: { width: 5, height: 5, borderRadius: 3 },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
});
