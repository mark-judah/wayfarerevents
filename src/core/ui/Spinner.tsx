import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { BrandLoader } from './BrandLoader';

interface SpinnerProps {
  label?: string;
  size?: 'small' | 'large';
  inline?: boolean;
  color?: string;
}

export function Spinner({ label, size = 'small', inline, color }: SpinnerProps) {
  const tint = color ?? COLORS.textSecondary;
  if (inline) {
    return (
      <View style={s.inline}>
        <ActivityIndicator size={size} color={tint} />
        {label ? <Text style={s.inlineLabel}>{label}</Text> : null}
      </View>
    );
  }
  return (
    <View style={s.block}>
      <BrandLoader size={56} />
      {label ? <Text style={s.label}>{label}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  block: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  label: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.textMuted },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inlineLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.textMuted },
});
