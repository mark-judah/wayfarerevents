import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { borderRadius, COLORS, fontFamily, shadow, spacing } from '@/src/core/theme';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
}

/** Mellow segmented control: a white pill with a dark active thumb. */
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
    padding: 4,
    borderRadius: borderRadius.full,
    backgroundColor: COLORS.surface,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  btn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  btnActive: {
    backgroundColor: COLORS.hero,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
  },
  labelActive: { fontFamily: fontFamily.bold, color: COLORS.onPrimary },
});
