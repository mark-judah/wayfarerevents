import { useCallback, useMemo, useState } from 'react';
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
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FilterPills } from '@/src/core/ui/FilterPills';
import { SearchField } from '@/src/core/ui/SearchField';
import { Spinner } from '@/src/core/ui/Spinner';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import type { CasualGroup } from '@/src/tenants/wayfarer/api/casuals-api';
import { filterCasuals, type CasualSummary } from '@/src/tenants/wayfarer/lib/casual-mappers';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';
import { EmploymentChip, NoPhotoChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';

function CasualCard({ casual }: { casual: CasualSummary }) {
  const event = casual.currentEvent;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/casual/[id]', params: { id: casual.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Open ${casual.name}`}
      style={({ pressed }) => [s.card, pressed ? { opacity: 0.85 } : null]}
    >
      <View style={s.topRow}>
        <PersonPhoto photo={casual.photo} name={casual.name} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={s.titleRow}>
            <Text style={s.name} numberOfLines={1}>{casual.name}</Text>
            <EmploymentChip employmentType={casual.employmentType} />
          </View>
          <Text style={s.monoMeta} numberOfLines={1}>
            {[casual.phone, casual.idNumber ? `ID ${casual.idNumber}` : casual.id]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
      </View>
      <View style={s.eventStrip}>
        <Ionicons name="calendar-outline" size={16} color={COLORS.forest} />
        <Text style={s.eventName} numberOfLines={1}>
          {event ? event.name : 'Available for work'}
        </Text>
        {!casual.photo ? <NoPhotoChip /> : null}
      </View>
    </Pressable>
  );
}

export function CasualsScreen({ embedded = false }: { embedded?: boolean }) {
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
  const [showFilters, setShowFilters] = useState(true);

  // Reload on every focus so a newly added casual appears immediately.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visible = useMemo(() => filterCasuals(items, query), [items, query]);
  const onEventCount = useMemo(() => items.filter((item) => item.currentEvent).length, [items]);

  const emptyText =
    group === 'withEvent'
      ? 'No one is attached to an event.'
      : group === 'noEvent'
        ? 'Everyone is attached to an event.'
        : 'No people on the site yet.';

  const body = (
    <>
      <View style={[s.controls, embedded ? { paddingTop: 0 } : null]}>
        <View style={s.searchRow}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, phone, or Kenyan ID..."
            style={s.searchField}
          />
          <Pressable
            onPress={() => setShowFilters((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel="Filter people"
            style={({ pressed }) => [s.filterBtn, pressed ? { opacity: 0.85 } : null]}
          >
            <Ionicons name="options-outline" size={20} color={COLORS.onPrimary} />
          </Pressable>
        </View>
        {showFilters ? (
          <FilterPills<CasualGroup>
            value={group}
            options={[
              { value: 'all', label: `All (${items.length})` },
              { value: 'withEvent', label: `On event (${onEventCount})` },
              { value: 'noEvent', label: 'No event' },
            ]}
            onChange={(next) => { void setGroup(next); }}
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
        keyExtractor={(casual) => casual.id}
        renderItem={({ item }) => <CasualCard casual={item} />}
        contentContainerStyle={s.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={COLORS.forest}
            colors={[COLORS.forest]}
          />
        }
        onEndReached={() => { void loadMore(); }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={loadingMore ? <Spinner label="Loading more…" /> : undefined}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No people"
            body={query.trim() ? 'Nothing matches that search.' : emptyText}
          />
        }
      />
    </>
  );

  if (embedded) {
    if (loading && items.length === 0) {
      return (
        <View style={{ flex: 1 }}>
          <SkeletonRows count={5} />
        </View>
      );
    }
    return <View style={{ flex: 1 }}>{body}</View>;
  }

  return (
    <Screen
      title="People"
      subtitle="Crew directory"
      scroll={false}
      contentPadded={false}
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      headerRight={
        canCreateCasuals(role) ? (
          <Button
            label="New person"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/crew/edit')}
          />
        ) : undefined
      }
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  controls: { paddingHorizontal: spacing.gutter, paddingTop: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  searchField: { flex: 1, marginBottom: 0 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.forest,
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
    fontSize: 12,
    color: COLORS.danger,
    flex: 1,
  },
  list: { flex: 1 },
  listContent: { paddingHorizontal: spacing.gutter, paddingBottom: 24 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: {
    flexShrink: 1,
    fontFamily: fontFamily.bold,
    fontSize: 16.5,
    lineHeight: 22,
    color: COLORS.text,
  },
  monoMeta: {
    fontFamily: fontFamily.mono,
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  eventStrip: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 41,
    paddingVertical: 8,
  },
  eventName: {
    flex: 1,
    fontFamily: fontFamily.semiBold,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#2F3F29',
  },
});
