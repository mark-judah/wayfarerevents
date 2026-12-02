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

/** Heritage search field: muted paper fill, green focus ring, clear action. */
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
        size={21}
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
          <Ionicons name="close-circle" size={21} color={COLORS.textSecondary} />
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
    minHeight: 48,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingHorizontal: spacing.md - 2,
    marginBottom: spacing.lg,
  },
  wrapFocused: { borderColor: COLORS.primary },
  input: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    paddingVertical: spacing.sm + 2,
  },
  action: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.3,
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
});
