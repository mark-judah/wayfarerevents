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
import { COLORS, borderRadius, fontFamily, shadow, spacing } from '@/src/core/theme';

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
  const base = color ?? (isGold ? COLORS.secondary : COLORS.hero);
  const fg = isOutline
    ? (color ?? COLORS.text)
    : isGhost
      ? (color ?? COLORS.primary)
      : isGold
        ? COLORS.onSecondary
        : COLORS.onPrimary;

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      android_ripple={{
        color: isOutline || isGhost ? COLORS.primaryContainer : 'rgba(255, 255, 255, 0.22)',
        borderless: false,
      }}
      style={({ pressed }) => [
        s.btn,
        sm ? s.btnSm : null,
        isOutline ? s.outline : null,
        isGhost ? s.ghost : null,
        isGold ? s.gold : null,
        !isOutline && !isGhost && !sm ? s.lift : null,
        {
          backgroundColor: isOutline ? COLORS.surface : isGhost ? 'transparent' : base,
          borderColor: isOutline ? (color ?? COLORS.border) : 'transparent',
          opacity: isDisabled ? 0.4 : pressed ? 0.92 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={s.inner}>
          {iconLeft ? <Ionicons name={iconLeft} size={sm ? 18 : 22} color={fg} /> : null}
          <Text
            style={[
              s.label,
              sm ? s.labelSm : isOutline ? s.labelOutline : isGhost ? s.labelGhost : null,
              { color: fg },
            ]}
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
    borderRadius: borderRadius.full,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnSm: {
    borderRadius: borderRadius.full,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    minHeight: 38,
    height: 38,
  },
  lift: shadow.sm,
  outline: { backgroundColor: COLORS.surface },
  ghost: { minHeight: 38, borderWidth: 0, paddingHorizontal: spacing.sm },
  gold: { borderWidth: 0 },
  inner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: '100%' },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 19,
    flexShrink: 1,
    textAlign: 'center',
  },
  labelSm: { fontFamily: fontFamily.bold, fontSize: 12, lineHeight: 16 },
  labelOutline: { fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 18 },
  labelGhost: { fontFamily: fontFamily.bold, fontSize: 12, lineHeight: 16 },
});
