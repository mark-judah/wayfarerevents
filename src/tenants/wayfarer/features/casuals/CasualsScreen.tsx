import { useCallback, useMemo } from 'react';
import {
  FlatList,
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
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import type { CasualGroup } from '@/src/tenants/wayfarer/api/casuals-api';
import {
  filterCasuals,
  type CasualSummary,
} from '@/src/tenants/wayfarer/lib/casual-mappers';
import { initials } from '@/src/tenants/wayfarer/lib/format';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';
import { StatusChip } from '../shared/StatusChip';
import {
  ListCard,
  ListFooter,
  ListMeta,
  ListStat,
  ListTitle,
  ListTop,
  ListTrail,
} from '../shared/List';

const GROUP_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'withEvent', label: 'With event' },
  { value: 'noEvent', label: 'No event' },
] as const;

function CasualCard({ casual }: { casual: CasualSummary }) {
  const event = casual.currentEvent;
  const attendance = casual.attendance;
  const marked = attendance.presentDays + attendance.halfDays + attendance.absentDays;
  const reliability = marked > 0 ? Math.round((attendance.presentDays / marked) * 100) : null;

  return (
    <ListCard
      onPress={() => router.push({ pathname: '/casual/[id]', params: { id: casual.id } })}
      accessibilityLabel={`Open casual ${casual.name}`}
    >
      <ListTop
        left={
          <>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{initials(casual.name)}</Text>
            </View>
            <StatusChip label={casual.status} tone={casual.statusTone} dot={false} />
          </>
        }
        right={
          <Text style={s.id} numberOfLines={1}>
            {casual.idNumber ? `ID ${casual.idNumber}` : casual.id}
          </Text>
        }
      />
      <ListTitle>{casual.name}</ListTitle>
      <ListMeta>
        {[casual.designation, casual.location].filter(Boolean).join(' · ') || 'Casual employee'}
      </ListMeta>
      <ListTrail icon={event ? 'calendar-outline' : 'leaf-outline'}>
        {event ? event.name : 'Available for work'}
      </ListTrail>

      <ListFooter>
        <ListStat
          label="Events"
          value={`${casual.eventCount} · ${attendance.workedDays} days`}
        />
        <ListStat
          label="Attendance"
          value={reliability != null ? `${reliability}%` : 'Not marked'}
          tone={reliability != null ? COLORS.success : COLORS.textMuted}
          align="right"
        />
      </ListFooter>
    </ListCard>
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
        <Text style={s.listMeta}>
          {visible.length} {visible.length === 1 ? 'casual' : 'casuals'}
          {group === 'all' ? ` · ${items.filter((item) => item.currentEvent).length} on events` : ''}
        </Text>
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
        renderItem={({ item }) => <CasualCard casual={item} />}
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
  listMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    color: COLORS.onPrimaryContainer,
  },
  id: {
    flexShrink: 1,
    fontFamily: fontFamily.regular,
    fontSize: 9,
    color: COLORS.textMuted,
    textAlign: 'right',
  },
});
