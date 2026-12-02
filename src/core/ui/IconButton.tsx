import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/core/theme';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  iconColor?: string;
};

/** A bare icon action, with no chip or circle behind it. */
export function IconButton({
  icon,
  label,
  onPress,
  iconColor = COLORS.onSurface,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
      style={s.btn}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={iconColor} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    width: 36,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
