import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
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
            {item.crewCount} {item.crewCount === 1 ? 'team member' : 'team members'}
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

export function AttendanceOverviewScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const date = useAttendanceOverviewStore((s) => s.date);
  const items = useAttendanceOverviewStore((s) => s.items);
  const summary = useAttendanceOverviewStore((s) => s.summary);
  const loading = useAttendanceOverviewStore((s) => s.loading);
  const error = useAttendanceOverviewStore((s) => s.error);
  const load = useAttendanceOverviewStore((s) => s.load);
  const refresh = useAttendanceOverviewStore((s) => s.refresh);

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void load(selectedDate);
    }, [load, selectedDate]),
  );

  const showLoading = loading && items.length === 0;

  const body = (
    <>
      <DateSelector
        label="Attendance date"
        value={selectedDate}
        onChange={setSelectedDate}
        maxDate={todayISO()}
        compact
      />

      <LinearGradient
        colors={['#284C1C', '#224117', '#1B3810']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <Text style={s.heroLabel}>
          Present today across {items.length} {items.length === 1 ? 'site' : 'sites'}
        </Text>
        <Text style={s.heroValue}>
          {summary.present} / {summary.present + summary.half + summary.absent + summary.unmarked}
        </Text>
        <Text style={s.heroSub}>
          {summary.unmarked > 0
            ? `${summary.unmarked} crew still unmarked · Tap a site to mark`
            : 'Every crew member is marked'}
        </Text>
        <View style={s.heroMetaRow}>
          <Text style={s.heroMeta}>Half {summary.half}</Text>
          <Text style={s.heroMeta}>Absent {summary.absent}</Text>
          <Text style={s.heroMeta}>Unmarked {summary.unmarked}</Text>
        </View>
      </LinearGradient>

      <View style={s.linksRow}>
        <Button
          label="Breakdown"
          iconLeft="bar-chart-outline"
          size="sm"
          variant="outline"
          onPress={() => router.push('/attendance/breakdown')}
        />
      </View>

      {error && items.length > 0 ? <Text style={s.inlineError}>{error}</Text> : null}

      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>Events on this date</Text>
        <Text style={s.sectionMeta}>
          {items.length} {items.length === 1 ? 'event' : 'events'}
        </Text>
      </View>

      {showLoading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="calendar-clear-outline"
          title="No events on this date"
          body="Pick another date, or add people to an event that is running that day."
        />
      ) : (
        items.map((item) => (
          <EventRow key={item.event.id} item={item} date={date || selectedDate} />
        ))
      )}

      <Text style={s.note}>
        Counts cover everyone on each event&apos;s team. Tap an event to mark its
        team, or mark everyone present in one action.
      </Text>
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                await refresh();
              } finally {
                setRefreshing(false);
              }
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {error && items.length === 0 ? (
          <View style={{ paddingTop: 12, alignItems: 'flex-start', gap: 8 }}>
            <Text style={s.inlineError}>{error}</Text>
            <Button label="Retry" size="sm" onPress={() => void load(selectedDate)} />
          </View>
        ) : (
          body
        )}
      </ScrollView>
    );
  }

  return (
    <Screen
      title="Attendance"
      back
      onRefresh={refresh}
      error={error && items.length === 0 ? error : null}
      onRetry={() => load(selectedDate)}
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  linksRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  hero: {
    borderRadius: borderRadius.xl,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginBottom: spacing.md,
  },
  heroLabel: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.86)' },
  heroValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: COLORS.heroText,
    marginTop: 4,
  },
  heroSub: { fontFamily: fontFamily.semiBold, fontSize: 13, lineHeight: 18, color: COLORS.lime, marginTop: 4 },
  heroMetaRow: { flexDirection: 'row', gap: 14, marginTop: 12 },
  heroMeta: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.78)' },
  count: { flex: 1, alignItems: 'center' },
  countValue: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.text,
  },
  countLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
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
    fontSize: 17,
    lineHeight: 22,
    color: COLORS.text,
  },
  sectionMeta: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  eventRow: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: spacing.md,
    marginBottom: spacing.md,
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
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.text,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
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
