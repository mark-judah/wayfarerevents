import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateRangeFilter } from '@/src/core/ui/DateRangeFilter';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FilterPills } from '@/src/core/ui/FilterPills';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateShort, todayISO } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';
import {
  listPayments,
  type PaymentLedgerEntry,
} from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { StatusChip } from '../shared/StatusChip';
import { PaymentDetailDialog } from './PaymentDetailDialog';

function firstOfMonth(): string {
  return `${todayISO().slice(0, 8)}01`;
}

/** Finance Pay tab: the payment ledger of money in and out. */
export function FinancePayScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(todayISO());
  const [direction, setDirection] = useState<'all' | 'in' | 'out'>('all');
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState<PaymentLedgerEntry[]>([]);
  const [selected, setSelected] = useState<PaymentLedgerEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setReloadKey((value) => value + 1);
    }, []),
  );

  useEffect(() => {
    let active = true;
    listPayments({ fromDate, toDate, direction })
      .then((data) => {
        if (!active) return;
        setItems(data);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fromDate, toDate, direction, reloadKey]);

  const totals = useMemo(() => {
    let incoming = 0;
    let outgoing = 0;
    for (const item of items) {
      if (item.direction === 'In') incoming += item.amount;
      else outgoing += item.amount;
    }
    return { incoming, outgoing };
  }, [items]);

  const body = (
    <>
      {embedded ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: spacing.md }}>
          <Button
            label="New receipt"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/receipt/new')}
          />
        </View>
      ) : null}
      <View style={s.hero}>
        <Text style={s.heroLabel}>Money out this period</Text>
        <Text style={s.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(totals.outgoing)}
        </Text>
        <Text style={s.heroSub} numberOfLines={1}>
          In <Text style={s.heroAccent}>{formatMoney(totals.incoming)}</Text> · {items.length}{' '}
          {items.length === 1 ? 'entry' : 'entries'}
        </Text>
      </View>

      <DateRangeFilter
        fromDate={fromDate}
        toDate={toDate}
        onChangeFrom={(value) => {
          setLoading(true);
          setFromDate(value);
        }}
        onChangeTo={(value) => {
          setLoading(true);
          setToDate(value);
        }}
        maxDate={todayISO()}
      />
      <FilterPills
        value={direction}
        options={[
          { value: 'all', label: 'All' },
          { value: 'in', label: 'Money in' },
          { value: 'out', label: 'Money out' },
        ]}
        onChange={(value) => {
          setLoading(true);
          setDirection(value as typeof direction);
        }}
      />

      {error && items.length > 0 ? <Alert tone="danger">{error}</Alert> : null}
      {loading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="cash-outline"
          title="No payments in this range"
          body="Claim payments, crew wages and customer receipts will appear here."
        />
      ) : (
        items.map((payment) => (
          <Pressable
            key={`${payment.source}-${payment.id}`}
            onPress={() => setSelected(payment)}
            accessibilityRole="button"
            accessibilityLabel={`Payment details for ${payment.category} ${formatMoney(payment.amount)}`}
            style={({ pressed }) => [s.card, pressed ? { opacity: 0.85 } : null]}
          >
            <View style={s.rowTop}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.title} numberOfLines={1}>{payment.category}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {[payment.partyName, payment.date ? formatDateShort(payment.date) : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Text style={s.meta} numberOfLines={1}>
                  {[payment.eventName, payment.mode, payment.reference ? `Ref ${payment.reference}` : null]
                    .filter(Boolean)
                    .join(' · ') || payment.id}
                </Text>
              </View>
              <StatusChip
                label={payment.direction === 'In' ? 'Money in' : 'Money out'}
                tone={payment.direction === 'In' ? 'success' : 'info'}
                dot={false}
              />
            </View>
            <View style={s.strip}>
              <Text style={s.stripLabel}>{payment.direction === 'In' ? 'Received' : 'Paid'}</Text>
              <Text
                style={[
                  s.amount,
                  payment.direction === 'In' ? { color: COLORS.forest } : null,
                ]}
              >
                {formatMoney(payment.amount)}
              </Text>
            </View>
          </Pressable>
        ))
      )}
      <PaymentDetailDialog payment={selected} onClose={() => setSelected(null)} />
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReloadKey((value) => value + 1);
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {error && items.length === 0 ? <Alert tone="danger">{error}</Alert> : null}
        {body}
      </ScrollView>
    );
  }

  return (
    <Screen
      title="Pay"
      subtitle="Payments ledger"
      headerRight={
        <Button
          label="New receipt"
          iconLeft="add"
          size="sm"
          onPress={() => router.push('/receipt/new')}
        />
      }
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={() => setReloadKey((value) => value + 1)}
      onRefresh={() => setReloadKey((value) => value + 1)}
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: COLORS.ink,
    borderRadius: borderRadius.xl,
    padding: 20,
    marginBottom: spacing.md,
  },
  heroLabel: { fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16, color: COLORS.heroMuted },
  heroValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: COLORS.heroText,
    marginTop: 6,
  },
  heroSub: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: COLORS.heroMuted, marginTop: 4 },
  heroAccent: { fontFamily: fontFamily.monoBold, color: COLORS.spring },
  card: {
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  meta: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: COLORS.textSecondary, marginTop: 2 },
  strip: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stripLabel: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, color: COLORS.textSecondary },
  amount: { fontFamily: fontFamily.monoBold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
});
