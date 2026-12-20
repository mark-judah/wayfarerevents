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
import { MilestoneStrip } from '@/src/core/ui/MilestoneTracker';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Button } from '@/src/core/ui/Button';
import { SearchField } from '@/src/core/ui/SearchField';
import { Spinner } from '@/src/core/ui/Spinner';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { formatCompactMoney } from '@/src/tenants/wayfarer/lib/format';
import { enquiryMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import {
  filterEnquiries,
  type EnquirySummary,
} from '@/src/tenants/wayfarer/lib/enquiry-mappers';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateEnquiries, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';
import { StatusChip } from '../shared/StatusChip';
import {
  ListCard,
  ListFooter,
  ListLink,
  ListMeta,
  ListStat,
  ListTitle,
  ListTop,
} from '../shared/List';

function EnquiryRow({ enquiry }: { enquiry: EnquirySummary }) {
  const facts = [
    enquiry.eventType,
    enquiry.guests != null ? `${enquiry.guests} guests` : null,
    enquiry.venue,
  ].filter(Boolean);
  const progress = enquiryMilestones(enquiry);

  return (
    <ListCard
      onPress={() => router.push({ pathname: '/enquiry/[id]', params: { id: enquiry.id } })}
      accessibilityLabel={`Open enquiry ${enquiry.title}`}
    >
      <ListTop
        left={<StatusChip label={enquiry.status} tone={enquiry.statusTone} dot={false} />}
        right={<Text style={s.date}>{enquiry.dateLabel}</Text>}
      />
      <ListTitle>{enquiry.title}</ListTitle>
      <ListMeta>{enquiry.customer}</ListMeta>
      {facts.length ? <ListMeta>{facts.join(' · ')}</ListMeta> : null}

      <View style={s.progressBox}>
        <MilestoneStrip steps={progress.steps} caption={progress.caption} />
      </View>

      <ListFooter>
        <ListStat label="Estimate" value={formatCompactMoney(enquiry.estimatedValue)} />
        <ListLink label={enquiry.links.length ? enquiry.links.join(' · ') : 'Open'} />
      </ListFooter>
    </ListCard>
  );
}

export function EnquiryListScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const role = resolveRole(useAuthStore((s) => s.roles));
  const items = useEnquiriesStore((s) => s.items);
  const query = useEnquiriesStore((s) => s.query);
  const loading = useEnquiriesStore((s) => s.loading);
  const refreshing = useEnquiriesStore((s) => s.refreshing);
  const loadingMore = useEnquiriesStore((s) => s.loadingMore);
  const error = useEnquiriesStore((s) => s.error);
  const load = useEnquiriesStore((s) => s.load);
  const refresh = useEnquiriesStore((s) => s.refresh);
  const loadMore = useEnquiriesStore((s) => s.loadMore);
  const setQuery = useEnquiriesStore((s) => s.setQuery);

  // Reload on every focus so a newly created enquiry appears immediately.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visible = useMemo(() => filterEnquiries(items, query), [items, query]);

  const body = (
    <>
      <View style={[s.controls, embedded ? { paddingTop: 0 } : null]}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search enquiries, customers, venues…"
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
        keyExtractor={(enquiry) => enquiry.id}
        renderItem={({ item }) => <EnquiryRow enquiry={item} />}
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
            icon="mail-open-outline"
            title="No enquiries"
            body={query.trim() ? 'Nothing matches that search.' : 'No enquiries on the site yet.'}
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
      title="Enquiries"
      back
      scroll={false}
      contentPadded={false}
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      headerRight={
        canCreateEnquiries(role) ? (
          <Button
            label="New enquiry"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/enquiry/new')}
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
  progressBox: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: spacing.sm,
  },
  date: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
});
