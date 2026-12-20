import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily } from '@/src/core/theme';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
  /** light: white active tab on tint background; dark: deep-green active tab. */
  variant?: 'light' | 'dark';
}

/** Field Operations segmented control. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  variant = 'light',
}: SegmentedProps<T>) {
  const dark = variant === 'dark';
  return (
    <View style={[s.container, dark ? s.containerDark : null]}>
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
              active ? (dark ? s.btnActiveDark : s.btnActiveLight) : null,
              pressed ? { opacity: 0.85 } : null,
            ]}
          >
            <Text
              style={[
                s.label,
                active ? (dark ? s.labelActiveDark : s.labelActiveLight) : null,
              ]}
              numberOfLines={1}
            >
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
    borderRadius: 14,
    backgroundColor: '#F2F7ED',
    borderWidth: 1,
    borderColor: '#E6EDE0',
    marginBottom: 14,
    gap: 2,
  },
  containerDark: {
    padding: 3,
    backgroundColor: COLORS.soft,
    borderColor: COLORS.soft,
  },
  btn: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: 11,
  },
  btnActiveLight: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnActiveDark: {
    backgroundColor: COLORS.forest,
  },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: '#46543F',
  },
  labelActiveLight: { fontFamily: fontFamily.bold, color: COLORS.text },
  labelActiveDark: { fontFamily: fontFamily.bold, color: COLORS.onPrimary },
});
