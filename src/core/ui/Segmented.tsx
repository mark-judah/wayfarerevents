import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily, radius } from '@/src/core/theme';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
}

/** Ink & Spring pill segmented control (ink active thumb). */
export function Segmented<T extends string>({ value, options, onChange }: SegmentedProps<T>) {
  return (
    <View style={s.container}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              s.btn,
              active ? s.btnActive : null,
              pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null,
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
    borderRadius: radius.full,
    backgroundColor: COLORS.soft,
    marginBottom: 16,
    gap: 4,
  },
  btn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radius.full,
  },
  btnActive: { backgroundColor: COLORS.ink },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  labelActive: { color: COLORS.onPrimary },
});
