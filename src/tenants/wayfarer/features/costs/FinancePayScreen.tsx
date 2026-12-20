import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/src/core/ui/Screen';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateRangeFilter } from '@/src/core/ui/DateRangeFilter';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FilterPills } from '@/src/core/ui/FilterPills';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { listPayments, type PaymentLedgerEntry } from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { StatusChip } from '../shared/StatusChip';
import { PaymentDetailDialog } from './PaymentDetailDialog';

function firstOfMonth(): string {
  return `${todayISO().slice(0, 8)}01`;
}

function withoutCurrency(value: number): string {
  return formatMoney(value).replace(/^KES\s*/, '');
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
      <Button
        label="New invoice"
        iconLeft="add"
        size="sm"
        onPress={() => router.push('/invoice/new')}
        style={s.topButton}
      />

      <LinearGradient
        colors={['#284C1C', '#224117', '#1B3810']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <Text style={s.heroLabel}>Money out this period</Text>
        <View style={s.heroAmountRow}>
          <Text style={s.heroCurrency}>KES</Text>
          <Text style={s.heroValue} numberOfLines={1} adjustsFontSizeToFit>
            {withoutCurrency(totals.outgoing)}
          </Text>
        </View>
        <View style={s.heroDivider} />
        <View style={s.heroMetaRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.heroMetaLabel}>Money In</Text>
            <Text style={s.heroIn} numberOfLines={1}>
              {withoutCurrency(totals.incoming)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.heroMetaLabel}>Entries</Text>
            <Text style={s.heroEntries} numberOfLines={1}>
              {items.length}
            </Text>
          </View>
        </View>
      </LinearGradient>

      <View style={s.dateBleed}>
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
      </View>
      <View style={s.pillsBleed}>
        <FilterPills
          value={direction}
          options={[
            { value: 'all', label: 'All' },
            { value: 'in', label: 'Money In' },
            { value: 'out', label: 'Money Out' },
          ]}
          onChange={(value) => {
            setLoading(true);
            setDirection(value as typeof direction);
          }}
        />
      </View>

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
              <Text style={s.title} numberOfLines={1}>
                {payment.partyName ?? payment.category}
              </Text>
              <StatusChip
                label={payment.direction === 'In' ? 'Money in' : 'Money out'}
                tone={payment.direction === 'In' ? 'success' : 'info'}
                dot={false}
              />
            </View>
            <Text style={s.monoMeta} numberOfLines={1}>
              {[payment.mode, payment.reference ? `Ref ${payment.reference}` : null]
                .filter(Boolean)
                .join(' ') ||
                [payment.id, payment.date].filter(Boolean).join(' · ')}
            </Text>
            <Text style={s.eventLine} numberOfLines={1}>
              {payment.eventName ?? payment.category}
            </Text>
            <View style={s.strip}>
              <Text style={s.amount}>{formatMoney(payment.amount)}</Text>
              <Text style={s.stripRight}>
                {payment.direction === 'In' ? 'Fully paid' : 'Paid'}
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
        contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingTop: 0, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReloadKey((value) => value + 1);
            }}
            tintColor={COLORS.forest}
            colors={[COLORS.forest]}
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
  topButton: { alignSelf: 'flex-start', marginBottom: 16 },
  dateBleed: { marginHorizontal: -8 },
  pillsBleed: { marginHorizontal: -4, marginBottom: -4 },
  hero: {
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginHorizontal: -10,
    marginBottom: 35,
    minHeight: 162,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.86)',
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  heroAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
    marginTop: 6,
  },
  heroCurrency: {
    color: COLORS.heroText,
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
  heroValue: {
    flexShrink: 1,
    color: COLORS.heroText,
    fontFamily: fontFamily.extraBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.9,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 10,
  },
  heroMetaRow: { flexDirection: 'row', gap: 16 },
  heroMetaLabel: {
    color: 'rgba(255,255,255,0.84)',
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 4,
  },
  heroIn: {
    color: COLORS.lime,
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 19,
  },
  heroEntries: {
    color: COLORS.heroText,
    fontFamily: fontFamily.mono,
    fontSize: 13.5,
    lineHeight: 19,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 16,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 22,
    color: COLORS.text,
  },
  monoMeta: {
    fontFamily: fontFamily.mono,
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  eventLine: {
    fontFamily: fontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginTop: 7,
  },
  strip: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 41,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 15,
  },
  amount: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    color: COLORS.text,
  },
  stripRight: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
});
