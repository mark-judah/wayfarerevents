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
import { SearchField } from '@/src/core/ui/SearchField';
import { Button } from '@/src/core/ui/Button';
import { Segmented } from '@/src/core/ui/Segmented';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { showDialog } from '@/src/core/ui/DialogHost';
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
  const officer = entry.securityOfficer ? `By ${entry.securityOfficer}` : 'Security officer not set';

  return (
    <ListCard>
      <ListTop
        left={
          <>
            <StatusChip
              label={entry.direction === 'In' && !entry.checkedOut ? 'On site' : 'Out'}
              tone={entry.direction === 'In' && !entry.checkedOut ? 'success' : 'open'}
              dot={entry.direction === 'In' && !entry.checkedOut}
            />
            <View style={s.typePill}>
              <Text style={s.personType} numberOfLines={1}>{entry.personType}</Text>
            </View>
          </>
        }
        right={<Text style={s.time}>{formatDateTime(entry.gateTime)}</Text>}
      />
      <ListTitle>{entry.personName}</ListTitle>
      <ListMeta>
        {[entry.company, entry.purpose ?? entry.visitPurpose].filter(Boolean).join(' · ') ||
          'Gate entry'}
      </ListMeta>

      <View style={s.detailStrip}>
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
        <LinkLine
          label="Delivery"
          value={
            [entry.deliveryNote, entry.deliveryNoteName].filter(Boolean).join(' · ') || null
          }
        />
        <LinkLine
          label="Goods"
          value={entry.deliveryGoodsConfirmed ? 'Confirmed against delivery note' : null}
        />
        <LinkLine label="Event" value={entry.projectName ?? entry.project} />
        <LinkLine label="Driver" value={entry.driverName} />
        <LinkLine
          label="Vehicle"
          value={
            [entry.vehicleType, entry.vehicleRegistration ?? entry.vehicleNo ?? entry.vehicle]
              .filter(Boolean)
              .join(' · ') || null
          }
        />
        <LinkLine
          label="ID"
          value={[entry.idType, entry.idNumber].filter(Boolean).join(' ') || null}
        />
        <LinkLine label="Destination" value={entry.destination} />
        <LinkLine label="Mileage" value={entry.mileage > 0 ? `${entry.mileage} km` : null} />
      </View>

      {entry.duplicateFlag ? (
        <View style={s.flagBox}>
          <Ionicons name="warning-outline" size={16} color={COLORS.warn} />
          <Text style={s.flagText}>{entry.duplicateFlag}</Text>
        </View>
      ) : null}

      {entry.tools && entry.tools.length > 0 ? (
        <View style={s.toolsBox}>
          <Text style={s.detailLabel}>Tools declared</Text>
          {entry.tools.map((tool, index) => (
            <Text key={`${tool.name}-${index}`} style={s.toolLine}>
              {tool.name} × {tool.quantity}
              {entry.direction === 'Out' || tool.returned ? ' · returned' : ''}
            </Text>
          ))}
        </View>
      ) : entry.items ? (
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

export function GateLogScreen({ embedded = false }: { embedded?: boolean } = {}) {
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
  const [showFilters, setShowFilters] = useState(true);
  const onSiteCount = items.filter((entry) => entry.direction === 'In' && !entry.checkedOut).length;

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

  const runCheckout = async (entry: GateLogEntry, toolsReturned: boolean) => {
    const done = await checkout(entry, toolsReturned);
    if (done) {
      toast.showSuccess(`${entry.personName} checked out.`);
    } else {
      toast.showError(useGateStore.getState().error ?? 'Could not check out this visit.');
    }
  };

  const handleCheckout = (entry: GateLogEntry) => {
    if (entry.tools && entry.tools.length > 0) {
      const list = entry.tools
        .map((tool) => `• ${tool.name} × ${tool.quantity}`)
        .join('\n');
      showDialog(
        'Confirm tools returned',
        `Before checking out ${entry.personName}, confirm these tools are leaving with them:\n\n${list}`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Tools returned — check out',
            onPress: () => runCheckout(entry, true),
          },
        ],
        { name: 'cube-outline', tone: 'warn' },
      );
      return;
    }
    void runCheckout(entry, false);
  };

  const body = (
    <>
      <View style={[s.controls, embedded ? { paddingTop: 0 } : null]}>
        <View style={s.searchRow}>
          <SearchField
            value={searchText}
            onChangeText={(text) => {
              setSearchText(text);
              if (!text.trim()) void search('');
            }}
            onSubmit={submitSearch}
            showAction={false}
            placeholder="Name, plate (KDA 123A), or phone…"
            style={s.searchField}
          />
          <Pressable
            onPress={() => setShowFilters((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel="Filter gate log"
            style={({ pressed }) => [s.filterBtn, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Ionicons name="options-outline" size={18} color={COLORS.onPrimary} />
          </Pressable>
        </View>
        {showFilters ? (
          <Segmented
            value={direction}
            options={DIRECTION_OPTIONS.map((option) => ({
              value: option.value,
              label: option.value === 'In' ? 'On site' : option.label,
            }))}
            onChange={(next) => { void setDirection(next as GateDirectionFilter); }}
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
    </>
  );

  if (embedded) {
    return <View style={{ flex: 1 }}>{body}</View>;
  }

  return (
    <Screen
      title="Security"
      subtitle={`${onSiteCount} on site · ${items.length} entries loaded`}
      scroll={false}
      contentPadded={false}
      error={items.length === 0 ? error : null}
      onRetry={load}
      headerRight={
        <Button
          label="New entry"
          iconLeft="add"
          size="sm"
          onPress={() => router.push('/gate/new')}
        />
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
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.softMid,
  },
  personType: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.text,
  },
  time: {
    flexShrink: 1,
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    textAlign: 'right',
  },
  detailStrip: {
    marginTop: 4,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  linkLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: 3,
  },
  linkLabel: {
    width: 76,
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  linkValue: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.ink,
  },
  detail: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
  flagBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.warnContainer,
    borderRadius: 16,
    padding: 12,
    marginTop: spacing.sm,
  },
  flagText: {
    flex: 1,
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.onWarnContainer,
  },
  toolsBox: {
    marginTop: spacing.sm,
    gap: 4,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toolLine: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.ink,
  },
  detailLabel: { fontFamily: fontFamily.semiBold, fontSize: 12, color: COLORS.textSecondary },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: COLORS.ink,
    overflow: 'hidden',
  },
  checkoutText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: COLORS.onPrimary,
  },
  checkedOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  checkedOutText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: COLORS.forest,
  },
});
