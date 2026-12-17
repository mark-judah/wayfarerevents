import { ScrollView, Pressable, StyleSheet, Text } from 'react-native';
import { COLORS, fontFamily, radius } from '@/src/core/theme';

export interface FilterPillOption<T extends string> {
  value: T;
  label: string;
}

/** Compact horizontal status filter pills from Ink & Spring Operations. */
export function FilterPills<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly FilterPillOption<T>[];
  onChange: (next: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={s.track}
      contentContainerStyle={s.row}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              s.pill,
              { backgroundColor: active ? COLORS.ink : COLORS.soft },
              pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null,
            ]}
          >
            <Text style={[s.label, { color: active ? COLORS.onPrimary : COLORS.text }]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  track: { flexGrow: 0, marginBottom: 12 },
  row: { gap: 8, paddingBottom: 4, paddingRight: 8 },
  pill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
});
