import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';
import { formatDateShort, todayISO } from '@/src/core/date';
import { DateSelector } from './DateSelector';
import { Button } from './Button';

/** Compact one-line date range filter. Opens a sheet with the two date steps. */
export function DateRangeFilter({
  fromDate,
  toDate,
  onChangeFrom,
  onChangeTo,
  maxDate = todayISO(),
}: {
  fromDate: string;
  toDate: string;
  onChangeFrom: (iso: string) => void;
  onChangeTo: (iso: string) => void;
  maxDate?: string | null;
}) {
  const t = useTokens();
  const [open, setOpen] = useState(false);

  const setFrom = (value: string) => {
    onChangeFrom(value);
    if (value > toDate) onChangeTo(value);
  };
  const setTo = (value: string) => {
    onChangeTo(value);
    if (fromDate > value) onChangeFrom(value);
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Change date range"
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing[2],
          minHeight: 48,
          paddingHorizontal: t.spacing[4],
          borderRadius: t.radii.md,
          backgroundColor: t.colors.surfaceInput,
          borderWidth: 1,
          borderColor: t.colors.borderPrimary,
          marginBottom: t.spacing[4],
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <Ionicons name="calendar-outline" size={18} color={t.colors.textMuted} />
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: t.colors.textPrimary,
            fontFamily: t.fontFamilies.mono,
            fontSize: 14,
          }}
        >
          {formatDateShort(fromDate)} – {formatDateShort(toDate)}
        </Text>
        <Ionicons name="chevron-down" size={18} color={t.colors.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.surfaceOverlay }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={{
              backgroundColor: t.colors.surfaceElevated,
              borderTopLeftRadius: t.radii.xl,
              borderTopRightRadius: t.radii.xl,
              paddingHorizontal: t.spacing[5],
              paddingTop: t.spacing[3],
              paddingBottom: t.spacing[6],
              gap: t.spacing[2],
            }}
          >
            <View style={{ width: 36, height: 4, borderRadius: t.radii.full, backgroundColor: t.colors.borderPrimary, alignSelf: 'center', marginBottom: t.spacing[2] }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.spacing[2] }}>
              <Text
                style={{
                  color: t.colors.textPrimary,
                  ...t.typography.headingLargeEmphasized,
                }}
              >
                Date range
              </Text>
              <Pressable
                onPress={() => {
                  const today = todayISO();
                  onChangeFrom(`${today.slice(0, 8)}01`);
                  onChangeTo(today);
                }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.spacing[2] }}
              >
                <Text style={{ color: t.colors.textInteractiveTertiary, fontFamily: t.fontFamilies.sans600, fontSize: 14 }}>
                  This month
                </Text>
              </Pressable>
            </View>
            <DateSelector label="From date" value={fromDate} onChange={setFrom} maxDate={maxDate} />
            <DateSelector
              label="To date"
              value={toDate}
              onChange={setTo}
              maxDate={maxDate}
              resetTo={maxDate ?? todayISO()}
              resetLabel="Latest"
            />
            <Button label="Done" onPress={() => setOpen(false)} style={{ width: '100%' }} />
          </View>
        </View>
      </Modal>
    </>
  );
}
