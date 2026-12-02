import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/core/theme';

type Props = {
  label: string;
  onPress?: () => void;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'ghost' | 'gold';
  iconLeft?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  size?: 'md' | 'sm';
  singleLine?: boolean;
};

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
  singleLine,
}: Props) {
  const sm = size === 'sm';
  const isDisabled = !!disabled || !!loading;
  const isOutline = variant === 'outline';
  const isGhost = variant === 'ghost';
  const isGold = variant === 'gold';
  const base = isGold ? COLORS.secondary : (color ?? COLORS.primary);
  const bg = isOutline || isGhost ? 'transparent' : base;
  const fg = isOutline || isGhost ? base : isGold ? COLORS.onSecondary : COLORS.onPrimary;
  const borderColor = isGhost ? 'transparent' : base;

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      android_ripple={{
        color: isOutline || isGhost ? COLORS.primaryContainer : 'rgba(255, 255, 255, 0.24)',
        borderless: false,
      }}
      style={({ pressed }) => [
        s.btn,
        sm ? s.btnSm : null,
        {
          backgroundColor: bg,
          borderColor,
          opacity: isDisabled ? 0.38 : pressed ? 0.9 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={s.inner}>
          {iconLeft ? <Ionicons name={iconLeft} size={sm ? 16 : 18} color={fg} /> : null}
          <Text
            style={[s.label, sm ? s.labelSm : null, { color: fg }]}
            numberOfLines={singleLine || sm ? 1 : undefined}
            adjustsFontSizeToFit={singleLine || sm}
            minimumFontScale={0.75}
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
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnSm: { paddingVertical: 6, paddingHorizontal: spacing.md, minHeight: 40, height: 40 },
  inner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: '100%' },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    lineHeight: 20,
    flexShrink: 1,
    textAlign: 'center',
  },
  labelSm: { fontFamily: fontFamily.medium, fontSize: fontSize.xs },
});
