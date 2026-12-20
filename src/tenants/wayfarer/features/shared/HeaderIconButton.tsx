import { Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, radius } from '@/src/core/theme';

export function HeaderIconButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [s.btn, pressed ? { opacity: 0.85 } : null]}
    >
      <Ionicons name={icon} size={20} color={COLORS.text} />
    </Pressable>
  );
}

export function SettingsButton() {
  const router = useRouter();
  return (
    <HeaderIconButton
      icon="settings-outline"
      label="Settings"
      onPress={() => router.push('/settings')}
    />
  );
}

const s = StyleSheet.create({
  btn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
