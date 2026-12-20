import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily } from '@/src/core/theme';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onSubmit?: () => void;
  actionLabel?: string;
  /** The list filters as you type; hide the redundant action button. */
  showAction?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Rounded search field matching the Events / People screens. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  onSubmit,
  actionLabel = 'Search',
  showAction = true,
  style,
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        s.wrap,
        focused ? { borderColor: COLORS.forest, backgroundColor: COLORS.surface } : null,
        style,
      ]}
    >
      <Ionicons name="search-outline" size={19} color={COLORS.textSecondary} />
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
        >
          <Ionicons name="close-circle" size={19} color={COLORS.textMuted} />
        </Pressable>
      ) : null}
      {onSubmit && showAction ? (
        <Pressable onPress={onSubmit} hitSlop={10}>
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
    gap: 10,
    minHeight: 44,
    backgroundColor: COLORS.soft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    color: COLORS.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  action: {
    color: COLORS.forest,
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
  },
});
