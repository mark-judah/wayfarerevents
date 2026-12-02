import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/core/theme';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
  iconColor?: string;
};

/** A Material tonal icon button for top-app-bar actions. */
export function IconButton({
  icon,
  label,
  onPress,
  color = COLORS.primaryContainer,
  iconColor = COLORS.onPrimaryContainer,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      android_ripple={{ color: COLORS.surfaceVariant, borderless: true }}
      style={[s.btn, { backgroundColor: color }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={24} color={iconColor} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
