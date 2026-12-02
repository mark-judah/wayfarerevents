import { useCallback, useMemo } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FAB } from '@/src/core/ui/FAB';
import { SearchField } from '@/src/core/ui/SearchField';
import { Segmented } from '@/src/core/ui/Segmented';
import { Spinner } from '@/src/core/ui/Spinner';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  spacing,
} from '@/src/core/theme';
import type { CasualGroup } from '@/src/tenants/wayfarer/api/casuals-api';
import {
  filterCasuals,
  type CasualSummary,
} from '@/src/tenants/wayfarer/lib/casual-mappers';
import { formatDays, formatMoney, initials } from '@/src/tenants/wayfarer/lib/format';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';
import { StatusChip } from '../shared/StatusChip';

const GROUP_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'withEvent', label: 'With event' },
  { value: 'noEvent', label: 'No event' },
] as const;

function CasualRow({ casual }: { casual: CasualSummary }) {
  const event = casual.currentEvent;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/casual/[id]', params: { id: casual.id } })}
      style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      android_ripple={{ color: COLORS.surfaceVariant }}
      accessibilityRole="button"
      accessibilityLabel={`Open casual ${casual.name}`}
    >
      <View style={s.topRow}>
        <View style={s.identity}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials(casual.name)}</Text>
          </View>
          <View style={s.identityBody}>
            <Text style={s.name} numberOfLines={1}>{casual.name}</Text>
            <Text style={s.meta} numberOfLines={1}>
              {casual.idNumber ? `ID ${casual.idNumber}` : casual.id}
              {casual.location ? ` / ${casual.location}` : ''}
              {casual.designation ? ` / ${casual.designation}` : ''}
            </Text>
          </View>
        </View>
        <StatusChip label={casual.status} tone={casual.statusTone} />
      </View>

      {event ? (
        <View style={s.eventBlock}>
          <Text style={s.eventLabel}>
            {event.status.toLowerCase() === 'open' ? 'Current event' : 'Latest event'}
          </Text>
          <Text style={s.eventName} numberOfLines={1}>{event.name}</Text>
          <Text style={s.eventMeta} numberOfLines={1}>
            {event.dateRange} / {event.role} / {formatDays(event.days)} / {formatMoney(event.rate)}/day
          </Text>
          <Text style={s.attendanceLine}>
            {event.attendance.presentDays} present / {event.attendance.halfDays} half /{' '}
            {event.attendance.absentDays} absent
          </Text>
        </View>
      ) : (
        <View style={s.noEventRow}>
          <Ionicons name="calendar-outline" size={18} color={COLORS.textSecondary} />
          <Text style={s.noEventText}>No event assigned</Text>
        </View>
      )}

      <View style={s.footer}>
        <Text style={s.footerText}>
          {casual.eventCount} {casual.eventCount === 1 ? 'event' : 'events'}
        </Text>
        <Text style={s.footerText}>{casual.attendance.workedDays} days worked</Text>
        {casual.attendance.lastDateLabel !== '—' ? (
          <Text style={s.footerText}>Last {casual.attendance.lastDateLabel}</Text>
        ) : null}
        <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
      </View>
    </Pressable>
  );
}

export function CasualsScreen() {
  const role = resolveRole(useAuthStore((s) => s.roles));
  const items = useCasualsStore((s) => s.items);
  const group = useCasualsStore((s) => s.group);
  const query = useCasualsStore((s) => s.query);
  const loading = useCasualsStore((s) => s.loading);
  const refreshing = useCasualsStore((s) => s.refreshing);
  const loadingMore = useCasualsStore((s) => s.loadingMore);
  const error = useCasualsStore((s) => s.error);
  const load = useCasualsStore((s) => s.load);
  const refresh = useCasualsStore((s) => s.refresh);
  const loadMore = useCasualsStore((s) => s.loadMore);
  const setGroup = useCasualsStore((s) => s.setGroup);
  const setQuery = useCasualsStore((s) => s.setQuery);

  // Reload on every focus so a newly added casual appears immediately.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visible = useMemo(() => filterCasuals(items, query), [items, query]);

  const emptyText =
    group === 'withEvent'
      ? 'No casuals are attached to an event.'
      : group === 'noEvent'
        ? 'Every casual is attached to an event.'
        : 'No casual employees on the site yet.';

  return (
    <Screen
      title="Casuals"
      scroll={false}
      contentPadded={false}
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      fab={
        canCreateCasuals(role) ? (
          <FAB
            label="New casual"
            onPress={() => router.push('/casual/new')}
          />
        ) : undefined
      }
    >
      <View style={s.controls}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Filter casuals, IDs, events"
        />
        <Segmented<CasualGroup>
          value={group}
          options={GROUP_OPTIONS}
          onChange={(next) => { void setGroup(next); }}
        />
        {error && items.length > 0 ? (
          <View style={s.inlineError}>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} />
            <Text style={s.inlineErrorText}>{error}</Text>
          </View>
        ) : null}
      </View>

      <FlatList
        style={s.list}
        data={visible}
        keyExtractor={(casual) => casual.id}
        renderItem={({ item }) => <CasualRow casual={item} />}
        contentContainerStyle={s.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        onEndReached={() => { void loadMore(); }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={loadingMore ? <Spinner label="Loading more…" /> : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No casuals"
            body={query.trim() ? 'Nothing matches that search.' : emptyText}
          />
        }
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  controls: { paddingHorizontal: spacing.gutter, paddingTop: spacing.lg },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  inlineErrorText: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    flex: 1,
  },
  list: { flex: 1 },
  listContent: { paddingHorizontal: spacing.gutter, paddingBottom: 96 },
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    paddingVertical: spacing.lg,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.onPrimaryContainer,
  },
  identityBody: { flex: 1 },
  name: { fontFamily: fontFamily.medium, fontSize: fontSize.lg, color: COLORS.text },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  eventBlock: {
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  eventLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  eventName: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: COLORS.text,
    marginTop: 1,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  attendanceLine: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  noEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  noEventText: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  footerText: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
});
