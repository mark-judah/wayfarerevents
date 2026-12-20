import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily } from '@/src/core/theme';

type Props = {
  label: string;
  onPress?: () => void;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'ghost' | 'gold' | 'ink';
  iconLeft?: keyof typeof Ionicons.glyphMap;
  style?: object;
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  singleLine?: boolean;
};

/** Field Operations button: lime primary, deep-green ink, bordered outline. */
export function Button({
  label,
  onPress,
  color,
  disabled,
  loading,
  variant = 'primary',
  iconLeft,
  style,
  size = 'md',
  fullWidth = false,
}: Props) {
  const sm = size === 'sm';
  const isDisabled = !!disabled || !!loading;
  const danger = color === COLORS.danger || color === COLORS.error;
  const isOutline = variant === 'outline';
  const isGhost = variant === 'ghost';
  const isGold = variant === 'gold';
  const isInk = variant === 'ink';
  const bg = isOutline
    ? COLORS.surface
    : isGhost
      ? 'transparent'
      : isInk
        ? COLORS.forest
        : isGold
          ? COLORS.successContainer
          : danger
            ? COLORS.error
            : COLORS.lime;
  const fg = isOutline
    ? danger
      ? COLORS.error
      : COLORS.text
    : isGhost
      ? danger
        ? COLORS.error
        : COLORS.forest
      : isInk
        ? COLORS.onPrimary
        : isGold
          ? COLORS.forest
          : danger
            ? COLORS.onError
            : COLORS.text;
  const minHeight = sm ? 44 : 48;

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      style={({ pressed }) => [
        s.btn,
        {
          minHeight,
          paddingHorizontal: sm ? 15 : 18,
          backgroundColor: bg,
          borderColor: isOutline
            ? danger
              ? COLORS.error
              : COLORS.border
            : 'transparent',
          borderWidth: isOutline ? 1 : 0,
          alignSelf: fullWidth ? 'stretch' : undefined,
          width: fullWidth ? '100%' : undefined,
          opacity: isDisabled ? 0.45 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={[s.inner, { gap: sm ? 6 : 8 }]}>
          {iconLeft ? <Ionicons name={iconLeft} size={sm ? 17 : 18} color={fg} /> : null}
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fontFamily.bold,
              fontSize: sm ? 14 : 14,
              lineHeight: sm ? 18 : 20,
              color: fg,
              flexShrink: 1,
            }}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
});
