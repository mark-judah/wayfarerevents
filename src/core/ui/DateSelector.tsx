import { Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDayLabel, shiftISO, todayISO } from '@/src/core/date';
import { useTokens } from '@/src/core/theme';

/** Day stepper for picking a date. Value/onChange use YYYY-MM-DD. */
export function DateSelector({
  value,
  onChange,
  label = 'Date',
  maxDate = todayISO(),
  resetTo,
  resetLabel = 'Today',
  compact = false,
  showDate = false,
}: {
  value: string;
  onChange: (iso: string) => void;
  label?: string;
  maxDate?: string | null;
  resetTo?: string;
  resetLabel?: string;
  compact?: boolean;
  showDate?: boolean;
}) {
  const t = useTokens();
  const reset = resetTo ?? todayISO();
  const atMax = maxDate != null && value >= maxDate;

  return (
    <View style={{ marginBottom: compact ? t.spacing[1] : t.spacing[4] }}>
      {compact ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.spacing[2] }}>
          <Text style={{ color: t.colors.textSecondary, ...t.typography.labelSmall }}>
            {label}
          </Text>
          {value !== reset ? (
            <Pressable
              onPress={() => onChange(reset)}
              hitSlop={8}
              style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
            >
              <Text style={{ color: t.colors.textInteractiveTertiary, ...t.typography.labelSmall }}>
                {resetLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing[1],
          backgroundColor: t.colors.surfaceInput,
          borderRadius: t.radii.md,
          borderWidth: 1,
          borderColor: t.colors.borderPrimary,
          paddingHorizontal: t.spacing[1],
          minHeight: 48,
        }}
      >
        <Pressable
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: t.radii.full,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
          onPress={() => onChange(shiftISO(value, -1))}
          accessibilityLabel="Previous day"
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color={t.colors.textPrimary} />
        </Pressable>

        <View style={{ flex: 1, alignItems: 'center' }}>
          {compact ? (
            <Text style={{ color: t.colors.textPrimary, ...t.typography.bodyMedium, fontFamily: t.fontFamilies.sans600 }} numberOfLines={1}>
              {label} · {formatDayLabel(value)}
            </Text>
          ) : (
            <>
              <Text style={{ color: t.colors.textPrimary, ...t.typography.bodyMedium, fontFamily: t.fontFamilies.sans600 }} numberOfLines={1}>
                {formatDayLabel(value)}
                {showDate && formatDayLabel(value) !== value ? ` · ${value}` : ''}
              </Text>
              <Text style={{ color: t.colors.textSecondary, fontFamily: t.fontFamilies.mono, fontSize: 11, marginTop: 1 }}>
                {value}
              </Text>
            </>
          )}
        </View>

        <Pressable
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: t.radii.full,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: atMax ? 0.36 : pressed ? 0.85 : 1,
            transform: [{ scale: pressed && !atMax ? 0.97 : 1 }],
          })}
          disabled={atMax}
          onPress={() => onChange(shiftISO(value, 1))}
          accessibilityLabel="Next day"
        >
          <MaterialCommunityIcons name="chevron-right" size={22} color={atMax ? t.colors.textMuted : t.colors.textPrimary} />
        </Pressable>

        {compact && value !== reset ? (
          <Pressable
            style={{ height: 44, paddingHorizontal: t.spacing[3], alignItems: 'center', justifyContent: 'center' }}
            onPress={() => onChange(reset)}
            hitSlop={6}
          >
            <Text style={{ color: t.colors.textInteractiveTertiary, ...t.typography.labelSmall }}>
              {resetLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
