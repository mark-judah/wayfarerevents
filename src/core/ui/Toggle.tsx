import { Pressable, StyleSheet, View } from 'react-native';
import { COLORS, radius } from '@/src/core/theme';

export function Toggle({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange?: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={() => { if (!disabled) onValueChange?.(!value); }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [
        s.hit,
        { opacity: disabled ? 0.36 : pressed ? 0.85 : 1, transform: [{ scale: pressed && !disabled ? 0.97 : 1 }] },
      ]}
    >
      <View style={[s.track, { backgroundColor: value ? COLORS.forest : COLORS.softHigh }]}>
        <View style={[s.thumb, { alignSelf: value ? 'flex-end' : 'flex-start' }]} />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hit: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  track: { width: 48, height: 28, borderRadius: radius.full, padding: 3, justifyContent: 'center' },
  thumb: { width: 22, height: 22, borderRadius: radius.full, backgroundColor: COLORS.surface },
});
