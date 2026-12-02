import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDayLabel, shiftISO, todayISO } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';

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
  const reset = resetTo ?? todayISO();
  const atMax = maxDate != null && value >= maxDate;

  return (
    <View style={compact ? s.wrapCompact : s.wrap}>
      {compact ? null : <Text style={s.label}>{label}</Text>}
      <View style={s.row}>
        <Pressable
          style={[s.btn, compact && s.btnCompact]}
          onPress={() => onChange(shiftISO(value, -1))}
          hitSlop={6}
        >
          <MaterialCommunityIcons name="chevron-left" size={24} color={COLORS.text} />
        </Pressable>

        {compact ? (
          <View style={s.center}>
            <Text style={s.labelInline} numberOfLines={1}>{label}</Text>
            <Text style={s.dateTextCompact} numberOfLines={1}>
              {formatDayLabel(value)}
              {showDate && formatDayLabel(value) !== value ? `  ·  ${value}` : ''}
            </Text>
          </View>
        ) : (
          <View style={s.center}>
            <Text style={s.dateText}>{formatDayLabel(value)}</Text>
            <Text style={s.dateSub}>{value}</Text>
          </View>
        )}

        <Pressable
          style={[s.btn, compact && s.btnCompact, atMax && s.btnDisabled]}
          disabled={atMax}
          onPress={() => onChange(shiftISO(value, 1))}
          hitSlop={6}
        >
          <MaterialCommunityIcons
            name="chevron-right"
            size={24}
            color={atMax ? COLORS.textMuted : COLORS.text}
          />
        </Pressable>

        {value !== reset ? (
          <Pressable
            style={[s.todayBtn, compact && s.btnCompactHeight]}
            onPress={() => onChange(reset)}
            hitSlop={6}
          >
            <Text style={s.todayText}>{resetLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  wrapCompact: { marginBottom: spacing.xs },
  labelInline: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textSecondary,
  },
  dateTextCompact: { fontFamily: fontFamily.extraBold, fontSize: 17, lineHeight: 22, color: COLORS.text },
  btnCompact: { width: 32, height: 32 },
  btnCompactHeight: { height: 32 },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 16,
    paddingHorizontal: 4,
    minHeight: 52,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  center: { flex: 1, alignItems: 'center' },
  dateText: { fontFamily: fontFamily.semiBold, fontSize: 15, color: COLORS.text },
  dateSub: { fontFamily: fontFamily.regular, fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  todayBtn: {
    paddingHorizontal: spacing.md,
    height: 34,
    borderRadius: borderRadius.full,
    backgroundColor: COLORS.hero,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  todayText: { fontFamily: fontFamily.bold, fontSize: 11, color: COLORS.onPrimary },
});
