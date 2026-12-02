import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Spinner } from '@/src/core/ui/Spinner';
import { formatDateRange, todayISO } from '@/src/core/date';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import type { AttendanceOverviewItem } from '@/src/tenants/wayfarer/api/attendance-api';
import { useAttendanceOverviewStore } from '@/src/tenants/wayfarer/state/attendance-overview-store';
import { StatusChip } from '../shared/StatusChip';

function Count({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <View style={s.count}>
      <Text style={[s.countValue, tone ? { color: tone } : null]}>{value}</Text>
      <Text style={s.countLabel}>{label}</Text>
    </View>
  );
}

function EventRow({
  item,
  date,
}: {
  item: AttendanceOverviewItem;
  date: string;
}) {
  const unmarked = item.summary.unmarked;
  const tone = item.complete ? 'success' : item.live ? 'warn' : 'info';
  const statusLabel = item.complete
    ? 'Complete'
    : unmarked === item.crewCount
      ? 'Not started'
      : `${unmarked} left`;

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/attendance/[id]',
          params: { id: item.event.id, date },
        })
      }
      android_ripple={{ color: COLORS.primaryContainer }}
      style={({ pressed }) => [s.eventRow, pressed && { opacity: 0.82 }]}
      accessibilityRole="button"
      accessibilityLabel={`Mark attendance for ${item.event.name}`}
    >
      <View style={s.eventTop}>
        <View style={s.eventBody}>
          <View style={s.eventTitleRow}>
            {item.live ? <View style={s.liveDot} /> : null}
            <Text style={s.eventName} numberOfLines={2}>{item.event.name}</Text>
          </View>
          <Text style={s.eventMeta} numberOfLines={1}>
            {formatDateRange(item.event.startDate, item.event.endDate)}
            {' / '}
            {item.crewCount} {item.crewCount === 1 ? 'crew member' : 'crew members'}
          </Text>
        </View>
        <StatusChip label={statusLabel} tone={tone} />
      </View>

      <View style={s.countsRow}>
        <Count label="Present" value={item.summary.present} tone={COLORS.success} />
        <View style={s.countDivider} />
        <Count label="Half" value={item.summary.half} tone={COLORS.warn} />
        <View style={s.countDivider} />
        <Count label="Absent" value={item.summary.absent} tone={COLORS.danger} />
        <View style={s.countDivider} />
        <Count label="Unmarked" value={unmarked} tone={COLORS.textSecondary} />
        <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} style={s.chevron} />
      </View>
    </Pressable>
  );
}

export function AttendanceOverviewScreen() {
  const date = useAttendanceOverviewStore((s) => s.date);
  const items = useAttendanceOverviewStore((s) => s.items);
  const summary = useAttendanceOverviewStore((s) => s.summary);
  const loading = useAttendanceOverviewStore((s) => s.loading);
  const error = useAttendanceOverviewStore((s) => s.error);
  const load = useAttendanceOverviewStore((s) => s.load);
  const refresh = useAttendanceOverviewStore((s) => s.refresh);

  const [selectedDate, setSelectedDate] = useState(todayISO());

  useFocusEffect(
    useCallback(() => {
      void load(selectedDate);
    }, [load, selectedDate]),
  );

  const showLoading = loading && items.length === 0;

  return (
    <Screen
      title="Attendance"
      back
      onRefresh={refresh}
      error={error && items.length === 0 ? error : null}
      onRetry={() => load(selectedDate)}
    >
      <DateSelector
        label="Attendance date"
        value={selectedDate}
        onChange={setSelectedDate}
        maxDate={todayISO()}
      />

      <View style={s.summary}>
        <Count label="Present" value={summary.present} tone={COLORS.success} />
        <View style={s.countDivider} />
        <Count label="Half day" value={summary.half} tone={COLORS.warn} />
        <View style={s.countDivider} />
        <Count label="Absent" value={summary.absent} tone={COLORS.danger} />
        <View style={s.countDivider} />
        <Count label="Unmarked" value={summary.unmarked} tone={COLORS.textSecondary} />
      </View>

      {error && items.length > 0 ? <Text style={s.inlineError}>{error}</Text> : null}

      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>Events on this date</Text>
        <Text style={s.sectionMeta}>
          {items.length} {items.length === 1 ? 'event' : 'events'}
        </Text>
      </View>

      {showLoading ? (
        <Spinner label="Loading attendance…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon="calendar-clear-outline"
          title="No events on this date"
          body="Pick another date, or add crew to an event that is running that day."
        />
      ) : (
        items.map((item) => (
          <EventRow key={item.event.id} item={item} date={date || selectedDate} />
        ))
      )}

      <Text style={s.note}>
        Counts cover everyone on each event&apos;s crew. Tap an event to mark its
        crew, or mark everyone present in one action.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.lg,
  },
  count: { flex: 1, alignItems: 'center' },
  countValue: {
    fontFamily: fontFamily.serif,
    fontSize: 20,
    color: COLORS.text,
    lineHeight: 25,
  },
  countLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 9,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  countDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: COLORS.divider,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  sectionMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  eventRow: {
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  eventTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  eventBody: { flex: 1 },
  eventTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  eventName: {
    flex: 1,
    fontFamily: fontFamily.serifBold,
    fontSize: 17,
    lineHeight: 22,
    color: COLORS.text,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  countsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  chevron: { marginLeft: spacing.xs },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.sm,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: spacing.lg,
    paddingBottom: spacing.md,
  },
});
