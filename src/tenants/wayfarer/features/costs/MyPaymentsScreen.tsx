import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTokens } from '@/src/core/theme';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateShort } from '@/src/core/date';
import { Button } from '@/src/core/ui/Button';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { fetchMyPayments, type MyPayment } from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { StatusChip } from '../shared/StatusChip';
import { ListCard, ListFooter, ListMeta, ListStat, ListTitle, ListTop } from '../shared/List';
import { SettingsButton } from '../shared/HeaderIconButton';

export function MyPaymentsScreen() {
  const t = useTokens();
  const [payments, setPayments] = useState<MyPayment[] | null>(null);
  const [selected, setSelected] = useState<MyPayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchMyPayments();
      setPayments(data.payments);
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen
      title="Pay"
      headerRight={<SettingsButton />}
      loading={loading && payments === null}
      error={payments === null ? error : null}
      onRetry={load}
      onRefresh={load}
    >
      <Text
        style={{
          color: t.colors.textSecondary,
          ...t.typography.bodyMedium,
          marginBottom: t.spacing[4],
        }}
      >
        Payments you have received, by event: crew wages and paid expense claims.
      </Text>
      {error && payments !== null ? (
        <Text style={{ color: t.colors.feedbackError, ...t.typography.bodySm, marginBottom: t.spacing[3] }}>
          {error}
        </Text>
      ) : null}
      {loading && payments === null ? <SkeletonRows count={3} /> : null}
      {payments && payments.length === 0 ? (
        <EmptyState
          icon="cash-outline"
          title="No payments yet"
          body="Paid expense claims and crew wages will appear here with their date and reference."
        />
      ) : null}
      {payments
        ? payments.map((payment) => (
            <ListCard
              key={`${payment.kind}-${payment.id}-${payment.eventId ?? ''}`}
              onPress={() => setSelected(payment)}
              accessibilityLabel={`Payment details for ${payment.label} ${formatMoney(payment.amount)}`}
            >
              <ListTop
                left={<ListMeta>{payment.label}</ListMeta>}
                right={<StatusChip label={payment.status ?? 'Paid'} tone="success" dot={false} />}
              />
              <ListTitle lines={2}>{payment.eventName ?? payment.eventId ?? 'General'}</ListTitle>
              <ListMeta lines={2}>
                {[
                  payment.date ? formatDateShort(payment.date) : null,
                  payment.mode,
                  payment.reference ? `Ref ${payment.reference}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </ListMeta>
              <ListFooter>
                <ListStat label="Amount received" value={formatMoney(payment.amount)} />
              </ListFooter>
            </ListCard>
          ))
        : null}
      <Text
        style={{
          color: t.colors.textTertiary,
          ...t.typography.bodySm,
          marginTop: t.spacing[2],
        }}
      >
        Only payments already made are listed here. Claims still waiting for payment show in your
        Claims tab.
      </Text>
      <Dialog
        visible={!!selected}
        onClose={() => setSelected(null)}
        closeButton
        align="left"
        title={selected ? selected.label : 'Payment'}
        subtitle={selected ? formatMoney(selected.amount) : undefined}
        actions={<Button label="Close" size="sm" variant="outline" onPress={() => setSelected(null)} />}
      >
        {selected ? (
          <DialogList>
            <DialogRow label="Amount received" value={formatMoney(selected.amount)} />
            <DialogRow label="Payment for" value={selected.kind === 'claim' ? 'Expense claim' : 'Crew wages'} />
            <DialogRow label="Event" value={selected.eventName ?? selected.eventId ?? undefined} />
            <DialogRow label="Document" value={selected.document} />
            <DialogRow label="Date" value={selected.date ? formatDateShort(selected.date) : undefined} />
            <DialogRow label="Mode" value={selected.mode ?? undefined} />
            <DialogRow label="Reference" value={selected.reference ?? undefined} />
            <DialogRow label="Status" value={selected.status ?? undefined} />
          </DialogList>
        ) : null}
      </Dialog>
    </Screen>
  );
}
