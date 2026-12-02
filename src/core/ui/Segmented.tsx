import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { borderRadius, COLORS, fontFamily, spacing } from '@/src/core/theme';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
}

/** Heritage option cards: rectangular, hairline border, green active frame. */
export function Segmented<T extends string>({ value, options, onChange }: SegmentedProps<T>) {
  return (
    <View style={s.container}>
      {options.map((opt) => {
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
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  btn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: borderRadius.md,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  btnActive: {
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: spacing.sm - 1,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
  },
  labelActive: { fontFamily: fontFamily.bold, color: COLORS.primary },
});
