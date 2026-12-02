import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
}

/** Material 3 segmented button. */
export function Segmented<T extends string>({ value, options, onChange }: SegmentedProps<T>) {
  return (
    <View style={s.container}>
      {options.map((opt, index) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            android_ripple={{ color: COLORS.primaryContainer, borderless: false }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              s.btn,
              index > 0 && s.btnDivider,
              active && s.btnActive,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={[s.label, active && s.labelActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: COLORS.outline,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  btn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  btnDivider: { borderLeftWidth: 1, borderLeftColor: COLORS.outline },
  btnActive: { backgroundColor: COLORS.secondaryContainer },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  labelActive: { color: COLORS.onSecondaryContainer },
});
