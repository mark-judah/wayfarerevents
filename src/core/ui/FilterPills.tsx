import { ScrollView, Pressable, StyleSheet, Text } from 'react-native';
import { COLORS, fontFamily } from '@/src/core/theme';

export interface FilterPillOption<T extends string> {
  value: T;
  label: string;
}

/** Compact filter pills: active deep green, inactive white with a soft border. */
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
              active ? s.pillActive : null,
              pressed ? { opacity: 0.85 } : null,
            ]}
          >
            <Text style={[s.label, active ? s.labelActive : null]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  track: { flexGrow: 0, marginBottom: 20 },
  row: { gap: 8, paddingBottom: 2, paddingRight: 8 },
  pill: {
    minHeight: 34,
    paddingHorizontal: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  label: { fontFamily: fontFamily.semiBold, fontSize: 13, lineHeight: 18, color: COLORS.text },
  labelActive: { color: COLORS.onPrimary },
});
