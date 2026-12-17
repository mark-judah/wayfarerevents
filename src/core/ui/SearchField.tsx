import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';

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

/** White pill search bar with ink focus border. */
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
  const t = useTokens();

  return (
    <View
      style={[
        s.wrap,
        {
          gap: t.spacing[2],
          minHeight: 48,
          backgroundColor: t.colors.surface,
          borderRadius: t.radii.full,
          paddingLeft: t.spacing[4],
          paddingRight: t.spacing[2],
          marginBottom: t.spacing[4],
          borderWidth: 1,
          borderColor: focused ? t.colors.borderFocus : t.colors.borderPrimary,
        },
        style,
      ]}
    >
      <Ionicons
        name="search"
        size={18}
        color={t.colors.textMuted}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.colors.textMuted}
        underlineColorAndroid="transparent"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[s.input, { color: t.colors.textPrimary, fontFamily: t.fontFamilies.sans, fontSize: 14 }]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityLabel="Clear search"
          
        >
          <Ionicons name="close-circle" size={21} color={t.colors.textSecondary} />
        </Pressable>
      ) : null}
      {onSubmit && showAction ? (
        <Pressable
          onPress={onSubmit}
          hitSlop={10}
          
        >
          <Text style={{ color: t.colors.textPrimary, fontFamily: t.fontFamilies.sans600, fontSize: 12 }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingVertical: 8 },
});
