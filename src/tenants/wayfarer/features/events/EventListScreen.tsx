import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { FilterPills } from '@/src/core/ui/FilterPills';
import { Button } from '@/src/core/ui/Button';
import { Spinner } from '@/src/core/ui/Spinner';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { SearchField } from '@/src/core/ui/SearchField';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import type { StatusFilter } from '@/src/tenants/wayfarer/api/events-api';
import { filterEvents } from '@/src/tenants/wayfarer/lib/summary';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateEvents, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useEventsStore } from '@/src/tenants/wayfarer/state/events-store';
import { EventCard } from './EventCard';

const STATUS_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'Open', label: 'Open' },
  { value: 'Completed', label: 'Done' },
  { value: 'Cancelled', label: 'Cancelled' },
] as const;

export function EventListScreen({ back = false, embedded = false }: { back?: boolean; embedded?: boolean } = {}) {
  const role = resolveRole(useAuthStore((s) => s.roles));
  const items = useEventsStore((s) => s.items);
  const status = useEventsStore((s) => s.status);
  const query = useEventsStore((s) => s.query);
  const loading = useEventsStore((s) => s.loading);
  const refreshing = useEventsStore((s) => s.refreshing);
  const loadingMore = useEventsStore((s) => s.loadingMore);
  const error = useEventsStore((s) => s.error);
  const load = useEventsStore((s) => s.load);
  const refresh = useEventsStore((s) => s.refresh);
  const loadMore = useEventsStore((s) => s.loadMore);
  const setStatus = useEventsStore((s) => s.setStatus);
  const setQuery = useEventsStore((s) => s.setQuery);

  // Reload whenever the tab regains focus so an event just created or edited
  // is on the list without a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const [showFilters, setShowFilters] = useState(true);
  const visible = useMemo(() => filterEvents(items, query), [items, query]);
  const openCount = useMemo(() => items.filter((item) => item.status === 'Open').length, [items]);

  const body = (
    <>
      <View style={[s.controls, embedded ? { paddingTop: 0 } : null]}>
        <View style={s.searchRow}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search events, venues, clients…"
            style={s.searchField}
          />
          <Pressable
            onPress={() => setShowFilters((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel="Filter events"
            style={({ pressed }) => [s.filterBtn, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Ionicons name="options-outline" size={18} color={COLORS.onPrimary} />
          </Pressable>
        </View>
        {showFilters ? (
          <FilterPills
            value={status}
            options={STATUS_OPTIONS}
            onChange={(next) => { void setStatus(next as StatusFilter); }}
          />
        ) : null}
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
        keyExtractor={(event) => event.id}
        renderItem={({ item }) => <EventCard event={item} />}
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
            icon="calendar-clear-outline"
            title="No events"
            body={query.trim() ? 'Nothing matches that search.' : 'No events for this filter yet.'}
          />
        }
      />
    </>
  );

  if (embedded) {
    if (loading && items.length === 0) {
      return (
        <View style={{ paddingTop: 12 }}>
          <SkeletonRows count={4} />
        </View>
      );
    }
    return <View style={{ flex: 1 }}>{body}</View>;
  }

  return (
    <Screen
      title="Events"
      back={back}
      subtitle={back ? undefined : `${openCount} active · ${items.length} total`}
      scroll={false}
      contentPadded={false}
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      headerRight={
        canCreateEvents(role) ? (
          <Button
            label="New event"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/event/new')}
          />
        ) : undefined
      }
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  controls: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  searchField: { flex: 1, marginBottom: 0 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  listContent: { paddingHorizontal: spacing.gutter, paddingBottom: 120 },
});
