import { Pressable, StyleSheet, Text } from 'react-native';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

type Props = {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress?: () => void;
};

/** Material filter chip used for attendance decisions. */
export function DecisionChip({ label, selected, disabled, onPress }: Props) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      android_ripple={{ color: COLORS.primaryContainer, borderless: false }}
      style={({ pressed }) => [
        s.chip,
        selected ? s.chipSelected : null,
        disabled ? s.chipDisabled : null,
        pressed && !disabled && { opacity: 0.85 },
      ]}
    >
      <Text style={[s.label, selected ? s.labelSelected : null]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: COLORS.outline,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: 48,
    overflow: 'hidden',
  },
  chipSelected: {
    borderColor: COLORS.secondaryContainer,
    backgroundColor: COLORS.secondaryContainer,
  },
  chipDisabled: { opacity: 0.38 },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  labelSelected: { color: COLORS.onSecondaryContainer },
});
