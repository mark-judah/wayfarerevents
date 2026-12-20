import { StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily } from '@/src/core/theme';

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

const GREEN = { bg: COLORS.successContainer, fg: COLORS.forest };
const NEUTRAL = { bg: COLORS.surfaceAlt, fg: COLORS.textSecondary };
const WARN = { bg: COLORS.warnContainer, fg: COLORS.warn };

const TONES: Record<ChipTone, { bg: string; fg: string; dot?: string }> = {
  live: { ...GREEN, dot: COLORS.spring },
  open: GREEN,
  completed: NEUTRAL,
  cancelled: WARN,
  warn: WARN,
  info: NEUTRAL,
  success: GREEN,
  danger: WARN,
  neutral: NEUTRAL,
};

/** Compact status chip from the Field Operations design. */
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
    paddingVertical: 3,
    borderRadius: 7,
    alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontFamily: fontFamily.bold, fontSize: 11, lineHeight: 15 },
});
