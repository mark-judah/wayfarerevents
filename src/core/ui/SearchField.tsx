import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onSubmit?: () => void;
  actionLabel?: string;
  /** The list filters as you type; hide the redundant action button. */
  showAction?: boolean;
};

/** Material search bar: tonal surface, rounded ends, clear and submit actions. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  onSubmit,
  actionLabel = 'Search',
  showAction = true,
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[s.wrap, focused && s.wrapFocused]}>
      <Ionicons
        name="search"
        size={24}
        color={focused ? COLORS.primary : COLORS.textSecondary}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textMuted}
        underlineColorAndroid="transparent"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={s.input}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityLabel="Clear search"
          android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
        >
          <Ionicons name="close-circle" size={24} color={COLORS.textSecondary} />
        </Pressable>
      ) : null}
      {onSubmit && showAction ? (
        <Pressable
          onPress={onSubmit}
          hitSlop={10}
          android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
        >
          <Text style={s.action}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  wrapFocused: { borderColor: COLORS.primary },
  input: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    color: COLORS.text,
    paddingVertical: spacing.md,
  },
  action: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.primary,
  },
});
