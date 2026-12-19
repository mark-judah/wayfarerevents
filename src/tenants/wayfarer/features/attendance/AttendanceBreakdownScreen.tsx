import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { DateRangeFilter } from '@/src/core/ui/DateRangeFilter';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Spinner } from '@/src/core/ui/Spinner';
import { formatDateRange, formatDateShort, todayISO } from '@/src/core/date';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  fetchAttendanceBreakdown,
  type AttendanceBreakdown,
  type AttendanceBreakdownPerson,
  type AttendanceBucket,
} from '@/src/tenants/wayfarer/api/attendance-api';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';

type CategoryFilter = 'all' | 'casual' | 'permanent';
type ShiftFilter = 'all' | 'Day' | 'Night';

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'casual', label: 'Casual' },
  { value: 'permanent', label: 'Permanent' },
];

const SHIFT_OPTIONS: { value: ShiftFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'Day', label: 'Day' },
  { value: 'Night', label: 'Night' },
];

function firstOfMonth(): string {
  return `${todayISO().slice(0, 8)}01`;
}

function Counts({ bucket }: { bucket: AttendanceBucket }) {
  return (
    <Text style={s.counts} numberOfLines={2}>
      {bucket.present} present · {bucket.half} half · {bucket.absent} absent
    </Text>
  );
}

function SummaryCell({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <View style={s.summaryCell}>
      <Text style={[s.summaryValue, { color: tone }]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </View>
  );
}

export function AttendanceBreakdownScreen() {
  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(todayISO());
  const [eventId, setEventId] = useState('all');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [shift, setShift] = useState<ShiftFilter>('all');
  const [events, setEvents] = useState<{ value: string; label: string }[]>([
    { value: 'all', label: 'All events' },
  ]);
  const [data, setData] = useState<AttendanceBreakdown | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<
    AttendanceBreakdown['byEvent'][number] | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchEventList({ status: 'All', limit: 200 })
      .then((page) => {
        if (!active) return;
        setEvents([
          { value: 'all', label: 'All events' },
          ...page.data.map((event) => ({ value: event.id, label: event.name ?? event.id })),
        ]);
      })
      .catch(() => {
        // The breakdown still works with All events if the event picker fails.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchAttendanceBreakdown({
      fromDate,
      toDate,
      event: eventId,
      category,
      shift,
    })
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(mapAxiosError(err).message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fromDate, toDate, eventId, category, shift]);

  return (
    <Screen title="Attendance breakdown" back>
      <DateRangeFilter
        fromDate={fromDate}
        toDate={toDate}
        onChangeFrom={setFromDate}
        onChangeTo={setToDate}
        maxDate={todayISO()}
      />
      <Dropdown
        label="Event"
        value={eventId}
        options={events}
        placeholder="All events"
        onChange={(value) => setEventId(value)}
      />
      <Dropdown
        label="Category"
        value={category}
        options={CATEGORY_OPTIONS}
        searchable={false}
        onChange={(value) => setCategory(value as CategoryFilter)}
      />
      <Dropdown
        label="Shift"
        value={shift}
        options={SHIFT_OPTIONS}
        searchable={false}
        onChange={(value) => setShift(value as ShiftFilter)}
      />

      {error ? <Alert tone="danger">{error}</Alert> : null}

      {loading && !data ? (
        <Spinner label="Building attendance breakdown…" />
      ) : data ? (
        <>
          <View style={s.summary}>
            <SummaryCell label="Present" value={data.overall.present} tone={COLORS.success} />
            <View style={s.divider} />
            <SummaryCell label="Half" value={data.overall.half} tone={COLORS.warn} />
            <View style={s.divider} />
            <SummaryCell label="Absent" value={data.overall.absent} tone={COLORS.danger} />
            <View style={s.divider} />
            <SummaryCell label="Total" value={data.overall.total} tone={COLORS.text} />
          </View>
          <Text style={s.rangeNote}>
            {formatDateShort(data.fromDate)} – {formatDateShort(data.toDate)}
          </Text>

          <Card title="By category">
            {data.byCategory.map((row) => (
              <View key={row.key} style={s.row}>
                <Text style={s.rowLabel}>{row.label}</Text>
                <Counts bucket={row} />
              </View>
            ))}
          </Card>

          <Card title="By shift">
            {data.byShift.map((row) => (
              <View key={row.key} style={s.row}>
                <Text style={s.rowLabel}>{row.label}</Text>
                <Counts bucket={row} />
              </View>
            ))}
          </Card>

          <Card title={`By event (${data.byEvent.length})`}>
            {data.byEvent.length === 0 ? (
              <EmptyState
                icon="calendar-outline"
                title="No attendance in this range"
                body="Change the dates or filters, or mark attendance for an event first."
              />
            ) : (
              data.byEvent.map((item, index) => (
                <Pressable
                  key={item.event.id}
                  onPress={() => setSelectedEvent(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`See who attended ${item.event.name}`}
                  style={({ pressed }) => [s.eventRow, index > 0 && s.eventDivider, pressed ? { opacity: 0.8 } : null]}
                >
                  <Text style={s.eventName} numberOfLines={2}>{item.event.name}</Text>
                  <Text style={s.eventMeta} numberOfLines={1}>
                    {formatDateRange(item.event.startDate, item.event.endDate)}
                  </Text>
                  <Counts bucket={item.summary} />
                  <Text style={s.eventBreak} numberOfLines={2}>
                    Casual: {item.casual.total} ({item.casual.present} present) · Permanent:{' '}
                    {item.permanent.total} ({item.permanent.present} present)
                  </Text>
                  <Text style={s.eventBreak} numberOfLines={1}>
                    Day: {item.day.total} ({item.day.present} present) · Night: {item.night.total}{' '}
                    ({item.night.present} present)
                  </Text>
                  <Text style={s.tapHint}>Tap to see who attended</Text>
                </Pressable>
              ))
            )}
          </Card>
        </>
      ) : null}

      <Dialog
        visible={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        closeButton
        align="left"
        title={selectedEvent?.event.name ?? 'Attendance'}
        subtitle={
          selectedEvent
            ? `${selectedEvent.summary.present} present · ${selectedEvent.summary.half} half · ${selectedEvent.summary.absent} absent`
            : undefined
        }
        actions={
          <Button label="Close" size="sm" variant="outline" onPress={() => setSelectedEvent(null)} />
        }
      >
        {selectedEvent ? (
          selectedEvent.people.length === 0 ? (
            <Text style={s.dialogEmpty}>No individual attendance rows in this range.</Text>
          ) : (
            <DialogList>
              {selectedEvent.people.map((person: AttendanceBreakdownPerson) => (
                <DialogRow
                  key={person.id}
                  label={person.name}
                  value={[
                    person.status ?? '—',
                    person.shift,
                    person.date ? formatDateShort(person.date) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              ))}
            </DialogList>
          )
        ) : null}
      </Dialog>
    </Screen>
  );
}

const s = StyleSheet.create({
  filterLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.md,
  },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 20,
    lineHeight: 26,
  },
  summaryLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: COLORS.divider,
  },
  rangeNote: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  rowLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: COLORS.text,
  },
  counts: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    textAlign: 'right',
  },
  eventRow: { paddingVertical: spacing.md },
  eventDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  eventName: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: COLORS.text,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  eventBreak: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  tapHint: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xs,
    color: COLORS.primary,
    marginTop: 6,
  },
  dialogEmpty: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    paddingVertical: spacing.sm,
  },
});
