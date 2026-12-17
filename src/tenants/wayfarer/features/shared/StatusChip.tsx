import { StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily, radius } from '@/src/core/theme';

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

const TONES: Record<ChipTone, { bg: string; fg: string; dot?: string }> = {
  live: { bg: COLORS.successContainer, fg: COLORS.forest, dot: COLORS.spring },
  open: { bg: COLORS.softMid, fg: COLORS.textSecondary },
  completed: { bg: COLORS.soft, fg: COLORS.textSecondary },
  cancelled: { bg: COLORS.errorContainer, fg: COLORS.onErrorContainer },
  warn: { bg: COLORS.warnContainer, fg: COLORS.warn },
  info: { bg: COLORS.softMid, fg: COLORS.textSecondary },
  success: { bg: COLORS.successContainer, fg: COLORS.forest },
  danger: { bg: COLORS.errorContainer, fg: COLORS.onErrorContainer },
  neutral: { bg: COLORS.soft, fg: COLORS.textSecondary },
};

/** Ink & Spring status pill. */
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
  const c = TONES[tone];
  return (
    <View style={[s.chip, { backgroundColor: inverse ? 'rgba(255,255,255,0.16)' : c.bg }]}>
      {dot ? <View style={[s.dot, { backgroundColor: inverse ? COLORS.heroText : (c.dot ?? c.fg) }]} /> : null}
      <Text style={[s.label, { color: inverse ? COLORS.heroText : c.fg }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: radius.full },
  label: { fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
});
