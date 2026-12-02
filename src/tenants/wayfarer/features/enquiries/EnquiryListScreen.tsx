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
import { Spinner } from '@/src/core/ui/Spinner';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatCompactMoney } from '@/src/tenants/wayfarer/lib/format';
import {
  filterEnquiries,
  type EnquirySummary,
} from '@/src/tenants/wayfarer/lib/enquiry-mappers';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateEnquiries, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';
import { StatusChip } from '../shared/StatusChip';

function EnquiryRow({ enquiry }: { enquiry: EnquirySummary }) {
  const facts = [
    enquiry.eventType,
    enquiry.guests != null ? `${enquiry.guests} guests` : null,
    enquiry.venue,
  ].filter(Boolean);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/enquiry/[id]', params: { id: enquiry.id } })}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.92 }]}
      android_ripple={{ color: COLORS.surfaceVariant }}
      accessibilityRole="button"
      accessibilityLabel={`Open enquiry ${enquiry.title}`}
    >
      <View style={s.topRow}>
        <StatusChip label={enquiry.status} tone={enquiry.statusTone} />
        <Text style={s.date}>{enquiry.dateLabel}</Text>
      </View>
      <Text style={s.title} numberOfLines={2}>{enquiry.title}</Text>
      <Text style={s.customer} numberOfLines={1}>{enquiry.customer}</Text>
      {facts.length ? (
        <Text style={s.facts} numberOfLines={1}>{facts.join(' / ')}</Text>
      ) : null}

      <View style={s.bottomRow}>
        <View style={s.estimate}>
          <Text style={s.estimateLabel}>Estimated</Text>
          <Text style={s.estimateValue}>{formatCompactMoney(enquiry.estimatedValue)}</Text>
        </View>
        <View style={s.links}>
          {enquiry.links.length ? (
            <Text style={s.linkText} numberOfLines={1}>{enquiry.links.join(' / ')}</Text>
          ) : null}
          <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
        </View>
      </View>
    </Pressable>
  );
}

export function EnquiryListScreen() {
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

  return (
    <Screen
      title="Enquiries"
      scroll={false}
      contentPadded={false}
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      fab={
        canCreateEnquiries(role) ? (
          <FAB
            label="New enquiry"
            onPress={() => router.push('/enquiry/new')}
          />
        ) : undefined
      }
    >
      <View style={s.controls}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Filter enquiries, customers, venues"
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
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.divider,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  title: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
    marginTop: 4,
  },
  customer: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  facts: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: spacing.sm,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.md,
  },
  estimate: { flex: 1 },
  estimateLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  estimateValue: { fontFamily: fontFamily.medium, fontSize: fontSize.md, color: COLORS.text },
  links: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkText: {
    flexShrink: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.primary,
    textAlign: 'right',
  },
});
