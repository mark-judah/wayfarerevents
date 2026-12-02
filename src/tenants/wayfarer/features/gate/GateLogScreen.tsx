import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  Pressable,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { FAB } from '@/src/core/ui/FAB';
import { SearchField } from '@/src/core/ui/SearchField';
import { Segmented } from '@/src/core/ui/Segmented';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { formatDateTime } from '@/src/core/date';
import type {
  GateDirectionFilter,
  GateLogEntry,
} from '@/src/tenants/wayfarer/api/gate-api';
import { useGateStore } from '@/src/tenants/wayfarer/state/gate-store';
import { StatusChip } from '../shared/StatusChip';
import {
  ListCard,
  ListFooter,
  ListFooterText,
  ListMeta,
  ListTitle,
  ListTop,
} from '../shared/List';

const DIRECTION_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'In', label: 'In' },
  { value: 'Out', label: 'Out' },
] as const;

function LinkLine({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View style={s.linkLine}>
      <Text style={s.linkLabel}>{label}</Text>
      <Text style={s.linkValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function GateRow({
  entry,
  checkingOut,
  onCheckout,
}: {
  entry: GateLogEntry;
  checkingOut: boolean;
  onCheckout: (entry: GateLogEntry) => void;
}) {
  const directionTone = entry.direction === 'In' ? 'success' : 'info';
  const officer = entry.securityOfficer ? `By ${entry.securityOfficer}` : 'Security officer not set';

  return (
    <ListCard>
      <ListTop
        left={
          <>
            <StatusChip label={entry.direction} tone={directionTone} dot={false} />
            <Text style={s.personType} numberOfLines={1}>{entry.personType}</Text>
          </>
        }
        right={<Text style={s.time}>{formatDateTime(entry.gateTime)}</Text>}
      />
      <ListTitle>{entry.personName}</ListTitle>
      <ListMeta>
        {[entry.company, entry.purpose ?? entry.visitPurpose].filter(Boolean).join(' · ') ||
          'Gate entry'}
      </ListMeta>

      <View style={s.links}>
        <LinkLine
          label={entry.personType === 'Visitor' ? 'Visiting' : 'Employee'}
          value={entry.employeeName ?? entry.employee}
        />
        <LinkLine label="Purpose" value={entry.visitPurpose ?? entry.purpose} />
        <LinkLine label="Supplier" value={entry.supplierName ?? entry.supplier} />
        <LinkLine label="Service" value={entry.contractorService} />
        <LinkLine label="Activity" value={entry.supplierActivity} />
        <LinkLine label="Payment" value={entry.paymentMode} />
        <LinkLine label="PO" value={entry.purchaseOrder} />
        <LinkLine label="Delivery" value={entry.deliveryNoteName ?? entry.deliveryNote} />
        <LinkLine label="Event" value={entry.projectName ?? entry.project} />
        <LinkLine label="Driver" value={entry.driverName} />
        <LinkLine
          label="Vehicle"
          value={entry.vehicleRegistration ?? entry.vehicleNo ?? entry.vehicle}
        />
        <LinkLine label="Destination" value={entry.destination} />
        <LinkLine label="Mileage" value={entry.mileage > 0 ? `${entry.mileage} km` : null} />
      </View>

      {entry.items ? (
        <Text style={s.detail} numberOfLines={2}>
          <Text style={s.detailLabel}>Items </Text>
          {entry.items}
        </Text>
      ) : null}

      <ListFooter>
        <ListFooterText>
          {officer}
          {entry.notes ? ` · ${entry.notes}` : ''}
        </ListFooterText>
        {entry.direction === 'In' ? (
          entry.checkedOut ? (
            <View style={s.checkedOut}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
              <Text style={s.checkedOutText}>Checked out</Text>
            </View>
          ) : (
            <Pressable
              onPress={() => onCheckout(entry)}
              disabled={checkingOut}
              android_ripple={{ color: COLORS.primaryContainer }}
              style={({ pressed }) => [
                s.checkoutBtn,
                (pressed || checkingOut) && { opacity: 0.7 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Check out ${entry.personName}`}
              accessibilityState={{ disabled: checkingOut }}
            >
              {checkingOut ? (
                <ActivityIndicator size="small" color={COLORS.onPrimary} />
              ) : (
                <Ionicons name="log-out-outline" size={14} color={COLORS.onPrimary} />
              )}
              <Text style={s.checkoutText}>Check out</Text>
            </Pressable>
          )
        ) : null}
      </ListFooter>
    </ListCard>
  );
}

export function GateLogScreen() {
  const toast = useToast();
  const items = useGateStore((s) => s.items);
  const direction = useGateStore((s) => s.direction);
  const loading = useGateStore((s) => s.loading);
  const refreshing = useGateStore((s) => s.refreshing);
  const loadingMore = useGateStore((s) => s.loadingMore);
  const checkingOutId = useGateStore((s) => s.checkingOutId);
  const error = useGateStore((s) => s.error);
  const load = useGateStore((s) => s.load);
  const refresh = useGateStore((s) => s.refresh);
  const loadMore = useGateStore((s) => s.loadMore);
  const setDirection = useGateStore((s) => s.setDirection);
  const search = useGateStore((s) => s.search);
  const checkout = useGateStore((s) => s.checkout);

  const [searchText, setSearchText] = useState(() => useGateStore.getState().query);

  // Every focus, including coming back from a gate entry, reloads the page so
  // the transaction just recorded is visible without a pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Search as the user types. The store keeps the current rows visible while
  // the next page loads, so the field keeps focus between keystrokes.
  useEffect(() => {
    const next = searchText.trim();
    if (next === useGateStore.getState().query) return;
    const timer = setTimeout(() => {
      void useGateStore.getState().search(next);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchText]);

  const submitSearch = () => {
    void search(searchText.trim());
  };

  const handleCheckout = async (entry: GateLogEntry) => {
    const done = await checkout(entry);
    if (done) {
      toast.showSuccess(`${entry.personName} checked out.`);
    } else {
      toast.showError(useGateStore.getState().error ?? 'Could not check out this visit.');
    }
  };

  return (
    <Screen
      title="Gate log"
      scroll={false}
      contentPadded={false}
      error={items.length === 0 ? error : null}
      onRetry={load}
      fab={
        <FAB
          label="Record new arrival"
          onPress={() => router.push('/gate/new')}
        />
      }
    >
      <View style={s.controls}>
        <Segmented<GateDirectionFilter>
          value={direction}
          options={DIRECTION_OPTIONS}
          onChange={(next) => { void setDirection(next); }}
        />
        <SearchField
          value={searchText}
          onChangeText={(text) => {
            setSearchText(text);
            if (!text.trim()) void search('');
          }}
          onSubmit={submitSearch}
          showAction={false}
          placeholder="Name, company, supplier, vehicle"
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
        data={items}
        keyExtractor={(entry) => entry.id}
        renderItem={({ item }) => (
          <GateRow
            entry={item}
            checkingOut={checkingOutId === item.id}
            onCheckout={handleCheckout}
          />
        )}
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
          loading ? (
            <SkeletonRows count={4} />
          ) : (
            <EmptyState
              icon="shield-checkmark-outline"
              title={searchText.trim() ? 'No matching entries' : 'No gate entries'}
              body={
                searchText.trim()
                  ? 'Try another name, company, supplier or vehicle.'
                  : 'Record a visitor, supplier, company vehicle or contractor at the gate.'
              }
            />
          )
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
  personType: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  time: {
    flexShrink: 1,
    fontFamily: fontFamily.regular,
    fontSize: 9,
    color: COLORS.textMuted,
    textAlign: 'right',
  },
  links: { marginTop: 8 },
  linkLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 1,
  },
  linkLabel: {
    width: 62,
    fontFamily: fontFamily.medium,
    fontSize: 8,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.textMuted,
  },
  linkValue: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  detail: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    lineHeight: 14,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
  detailLabel: { fontFamily: fontFamily.medium, color: COLORS.textMuted },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: COLORS.hero,
    overflow: 'hidden',
  },
  checkoutText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    color: COLORS.onPrimary,
  },
  checkedOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  checkedOutText: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    color: COLORS.success,
  },
});
