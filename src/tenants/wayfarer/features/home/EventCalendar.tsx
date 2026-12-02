import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatDateLong, formatDayLabel, todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import { StatusChip } from '../shared/StatusChip';
import {
  addMonths,
  CALENDAR_WEEKDAYS,
  eventOccursOn,
  eventsInMonth,
  eventsOnDay,
  firstEventDay,
  monthCells,
  monthLabel,
  startOfMonth,
} from './calendar';

export function EventCalendar({ events }: { events: EventSummary[] }) {
  const today = todayISO();
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(todayISO()));
  const [selectedDate, setSelectedDate] = useState(() => todayISO());

  // The dashboard calendar is forward-looking: completed and cancelled events
  // belong in the Events list, not on the field schedule.
  const openEvents = useMemo(() => events.filter((event) => event.status === 'Open'), [events]);
  const cells = useMemo(() => monthCells(visibleMonth), [visibleMonth]);
  const dayEvents = useMemo(
    () => eventsOnDay(openEvents, selectedDate),
    [openEvents, selectedDate],
  );
  const monthEvents = useMemo(
    () => eventsInMonth(openEvents, visibleMonth),
    [openEvents, visibleMonth],
  );
  const eventsByDay = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cell of cells) {
      if (!cell) continue;
      const count = openEvents.filter((event) => eventOccursOn(event, cell)).length;
      if (count > 0) counts.set(cell, count);
    }
    return counts;
  }, [cells, openEvents]);

  const isCurrentMonth = visibleMonth === startOfMonth(today);
  const showToday = !isCurrentMonth || selectedDate !== today;

  const goToMonth = (delta: number) => {
    const next = addMonths(visibleMonth, delta);
    const nextIsCurrent = next === startOfMonth(today);
    setVisibleMonth(next);
    setSelectedDate(nextIsCurrent ? today : firstEventDay(openEvents, next) ?? next);
  };

  const jumpToToday = () => {
    setVisibleMonth(startOfMonth(today));
    setSelectedDate(today);
  };

  return (
    <View>
      <View style={s.header}>
        <View style={s.headerBody}>
          <Text style={s.month}>{monthLabel(visibleMonth)}</Text>
          <Text style={s.monthMeta}>
            {monthEvents.length === 0
              ? 'No events this month'
              : `${monthEvents.length} ${monthEvents.length === 1 ? 'event' : 'events'} this month`}
          </Text>
        </View>
        <View style={s.nav}>
          {showToday ? (
            <Pressable
              onPress={jumpToToday}
              hitSlop={4}
              android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
              style={s.navBtn}
            >
              <Text style={s.todayLink}>Today</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => goToMonth(-1)}
            hitSlop={8}
            android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
            style={s.navBtn}
            accessibilityLabel="Previous month"
          >
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </Pressable>
          <Pressable
            onPress={() => goToMonth(1)}
            hitSlop={8}
            android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
            style={s.navBtn}
            accessibilityLabel="Next month"
          >
            <Ionicons name="chevron-forward" size={24} color={COLORS.text} />
          </Pressable>
        </View>
      </View>

      <View style={s.weekdays}>
        {CALENDAR_WEEKDAYS.map((day) => (
          <Text key={day} style={s.weekday}>{day}</Text>
        ))}
      </View>

      <View style={s.grid}>
        {cells.map((day, index) => {
          if (!day) return <View key={`blank-${index}`} style={s.dayCell} />;

          const selected = day === selectedDate;
          const isToday = day === today;
          const eventCount = eventsByDay.get(day) ?? 0;

          return (
            <Pressable
              key={day}
              onPress={() => setSelectedDate(day)}
              android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
              style={s.dayCell}
              accessibilityRole="button"
              accessibilityLabel={`${formatDateLong(day)}${
                eventCount > 0
                  ? `, ${eventCount} ${eventCount === 1 ? 'event' : 'events'}`
                  : ''
              }`}
              accessibilityState={{ selected }}
            >
              <View
                style={[
                  s.dayBubble,
                  isToday && !selected ? s.dayBubbleToday : null,
                  selected ? s.dayBubbleSelected : null,
                ]}
              >
                <Text
                  style={[
                    s.dayNumber,
                    isToday && !selected ? s.dayNumberToday : null,
                    selected ? s.dayNumberSelected : null,
                  ]}
                >
                  {Number(day.slice(8, 10))}
                </Text>
              </View>
              <View style={s.dots}>
                {eventCount > 0 ? (
                  Array.from({ length: Math.min(eventCount, 3) }, (_, dotIndex) => (
                    <View key={dotIndex} style={s.eventDotOn} />
                  ))
                ) : (
                  <View style={s.eventDot} />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={s.agenda}>
        <View style={s.agendaHeader}>
          <Text style={s.agendaTitle}>{formatDayLabel(selectedDate)}</Text>
          {dayEvents.length > 0 ? (
            <Text style={s.agendaCount}>
              {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
            </Text>
          ) : null}
        </View>

        {dayEvents.length === 0 ? (
          <Text style={s.empty}>Nothing on this day.</Text>
        ) : (
          dayEvents.map((event) => (
            <Pressable
              key={event.id}
              onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
              android_ripple={{ color: COLORS.primaryContainer }}
              style={({ pressed }) => [s.eventRow, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel={`Open ${event.name}`}
            >
              <View style={s.eventBody}>
                <Text style={s.eventName} numberOfLines={1}>{event.name}</Text>
                <Text style={s.eventMeta} numberOfLines={1}>
                  {event.venue ? `${event.dateRange} / ${event.venue}` : event.dateRange}
                </Text>
              </View>
              {event.live ? <StatusChip label="Live" tone="live" /> : null}
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </Pressable>
          ))
        )}
      </View>
    </View>
  );
}

const hairline = StyleSheet.hairlineWidth;

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headerBody: { flex: 1 },
  month: { fontFamily: fontFamily.serifBold, fontSize: 20, lineHeight: 25, color: COLORS.text },
  monthMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  todayLink: { fontFamily: fontFamily.bold, fontSize: 11, letterSpacing: 0.4, color: COLORS.primary },
  navBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  weekdays: {
    flexDirection: 'row',
    paddingTop: spacing.sm,
  },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.xs },
  dayCell: {
    width: '14.2857%',
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBubble: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBubbleToday: { borderColor: COLORS.primary },
  dayBubbleSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  dayNumber: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.text },
  dayNumberToday: { color: COLORS.primary, fontFamily: fontFamily.medium },
  dayNumberSelected: { color: COLORS.onPrimary, fontFamily: fontFamily.medium },
  dots: {
    flexDirection: 'row',
    gap: 2,
    height: 4,
    marginTop: 2,
  },
  eventDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  eventDotOn: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.primary },
  agenda: {
    borderTopWidth: hairline,
    borderTopColor: COLORS.divider,
    marginTop: spacing.sm,
    paddingTop: spacing.lg,
  },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  agendaTitle: { fontFamily: fontFamily.serifBold, fontSize: 16, color: COLORS.text },
  agendaCount: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  empty: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    paddingVertical: spacing.md,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    paddingVertical: spacing.md,
    borderBottomWidth: hairline,
    borderBottomColor: COLORS.divider,
  },
  eventBody: { flex: 1 },
  eventName: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: COLORS.text,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
});
