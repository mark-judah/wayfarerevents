import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { MilestoneStrip } from '@/src/core/ui/MilestoneTracker';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateRangeFilter } from '@/src/core/ui/DateRangeFilter';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FilterPills } from '@/src/core/ui/FilterPills';
import { PillSelect } from '@/src/core/ui/PillSelect';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { showDialog } from '@/src/core/ui/DialogHost';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateLong, formatDateShort, todayISO } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';
import { approveClaim } from '@/src/tenants/wayfarer/api/claims-api';
import {
  chargeBreakage,
  decideBreakage,
  listAllClaims,
  listBreakages,
  listCostCenters,
  listPayments,
  listPurchaseOrders,
  type Breakage,
  type CostCenter,
  type CostClaim,
  type PaymentLedgerEntry,
  type PurchaseOrder,
} from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { breakageMilestones, claimMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import { StatusChip, type ChipTone } from '../shared/StatusChip';
import { PersonPhoto } from '../shared/PersonPhoto';
import { useAuthStore } from '@/src/core/auth/store';
import { canApproveClaims, canPayClaims, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { PaymentDetailDialog } from './PaymentDetailDialog';

type CostView = 'claims' | 'pos' | 'centres' | 'payments' | 'breakages';

const VIEW_OPTIONS: { value: CostView; label: string }[] = [
  { value: 'claims', label: 'Claims' },
  { value: 'pos', label: 'POs' },
  { value: 'centres', label: 'Centres' },
  { value: 'payments', label: 'Payments' },
  { value: 'breakages', label: 'Breakages' },
];

function claimTone(status: string): ChipTone {
  if (status === 'Paid') return 'success';
  if (status === 'Pending') return 'warn';
  if (status === 'Awaiting payment') return 'info';
  if (status === 'Rejected' || status === 'Cancelled') return 'danger';
  return 'neutral';
}

function breakageTone(status: string): ChipTone {
  if (status === 'Deducted' || status === 'Charged') return 'success';
  if (status === 'Approved' || status === 'Partially Deducted') return 'info';
  if (status === 'Rejected') return 'danger';
  return 'warn';
}

function firstOfMonth(): string {
  return `${todayISO().slice(0, 8)}01`;
}

function ErrorLine({ message }: { message: string }) {
  return <Alert tone="danger">{message}</Alert>;
}

function ClaimsSection({
  reloadKey,
  onLoaded,
}: {
  reloadKey: number;
  onLoaded?: () => void;
}) {
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const canApprove = canApproveClaims(role);
  const canPay = canPayClaims(role);
  const [status, setStatus] = useState<'all' | 'pending' | 'awaiting' | 'paid'>('all');
  const [items, setItems] = useState<CostClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listAllClaims({ status });
      setItems(data);
      setError(null);
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setLoading(false);
      onLoaded?.();
    }
  }, [status, onLoaded]);

  useEffect(() => {
    let active = true;
    listAllClaims({ status })
      .then((data) => {
        if (active) {
          setItems(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          onLoaded?.();
        }
      });
    return () => {
      active = false;
    };
  }, [status, reloadKey, onLoaded]);

  const approve = (claim: CostClaim) => {
    showDialog(
      'Approve this claim?',
      `Sanction ${formatMoney(claim.claimed)} for ${claim.employeeName} and submit it for payment.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setBusyId(claim.id);
            try {
              await approveClaim(claim.id);
              toast.showSuccess('Claim approved and submitted for payment.');
              await load();
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
      { name: 'checkmark-circle-outline', tone: 'success' },
    );
  };

  return (
    <>
      <FilterPills
        value={status}
        options={[
          { value: 'all', label: 'All' },
          { value: 'pending', label: 'Pending' },
          { value: 'awaiting', label: 'Unpaid' },
          { value: 'paid', label: 'Paid' },
        ]}
        onChange={(value) => setStatus(value as typeof status)}
      />
      {error ? <ErrorLine message={error} /> : null}
      {loading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No expense claims"
          body="Claims filed by casuals against events appear here."
        />
      ) : (
        items.map((claim) => {
          const amount = claim.sanctioned > 0 ? claim.sanctioned : claim.claimed;
          const progress = claimMilestones(claim);
          return (
            <Pressable
              key={claim.id}
              onPress={
                claim.project
                  ? () =>
                      router.push({
                        pathname: '/claim/[id]',
                        params: { id: claim.id, event: claim.project as string },
                      })
                  : undefined
              }
              accessibilityRole={claim.project ? 'button' : undefined}
              accessibilityLabel={
                claim.project ? `Open claim ${claim.id} for ${claim.employeeName}` : undefined
              }
              style={({ pressed }) => [s.card, pressed ? { opacity: 0.88 } : null]}
            >
              <View style={s.rowTop}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.title} numberOfLines={1}>{claim.employeeName}</Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {[claim.projectName ?? claim.project, claim.date ? formatDateShort(claim.date) : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  {claim.shift ? (
                    <Text style={s.monoMeta} numberOfLines={1}>
                      {claim.shift} shift{claim.attendance ? ` · Attendance ${claim.attendance}` : ''}
                    </Text>
                  ) : null}
                </View>
                <StatusChip label={claim.displayStatus} tone={claimTone(claim.displayStatus)} dot={false} />
              </View>
              {claim.displayStatus === 'Paid' ? (
                <Text style={s.paidText}>
                  Paid{claim.paymentDate ? ` ${formatDateShort(claim.paymentDate)}` : ''}
                  {claim.paymentReference ? ` · ref ${claim.paymentReference}` : ''}
                </Text>
              ) : null}
              <View style={s.progressBox}>
                <MilestoneStrip steps={progress.steps} caption={progress.caption} />
              </View>
              <View style={s.strip}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.amount}>{formatMoney(amount)}</Text>
                  {claim.claimed !== amount ? (
                    <Text style={s.stripSub} numberOfLines={1}>Claimed {formatMoney(claim.claimed)}</Text>
                  ) : null}
                </View>
                {claim.displayStatus === 'Pending' && canApprove ? (
                  <Button
                    label="Approve"
                    size="sm"
                    loading={busyId === claim.id}
                    onPress={() => approve(claim)}
                  />
                ) : null}
                {claim.displayStatus === 'Awaiting payment' && canPay ? (
                  <Button
                    label="Pay claim"
                    size="sm"
                    variant="ink"
                    onPress={() =>
                      router.push({
                        pathname: '/claim/pay',
                        params: {
                          id: claim.id,
                          employeeName: claim.employeeName,
                          amount: String(amount),
                        },
                      })
                    }
                  />
                ) : null}
              </View>
              {claim.project ? (
                <View style={s.actions}>
                  <Button
                    label="Open event"
                    size="sm"
                    variant="outline"
                    iconLeft="chevron-forward"
                    onPress={() =>
                      router.push({ pathname: '/event/[id]', params: { id: claim.project as string } })
                    }
                  />
                </View>
              ) : null}
            </Pressable>
          );
        })
      )}
    </>
  );
}

function PosSection({
  reloadKey,
  onLoaded,
}: {
  reloadKey: number;
  onLoaded?: () => void;
}) {
  const [items, setItems] = useState<PurchaseOrder[]>([]);
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listPurchaseOrders()
      .then((data) => {
        if (active) {
          setItems(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          onLoaded?.();
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey, onLoaded]);

  return (
    <>
      <Button
        label="New purchase order"
        iconLeft="add"
        size="sm"
        onPress={() => router.push('/po/new')}
        style={s.topButton}
      />
      {error ? <ErrorLine message={error} /> : null}
      {loading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="cart-outline"
          title="No purchase orders"
          body="Create a PO for an event or a miscellaneous purchase."
        />
      ) : (
        items.map((po) => (
          <Pressable
            key={po.id}
            onPress={() => setSelected(po)}
            accessibilityRole="button"
            accessibilityLabel={`Purchase order ${po.id} details`}
            style={({ pressed }) => [s.card, pressed ? { opacity: 0.85 } : null]}
          >
            <View style={s.rowTop}>
              <Text style={s.title} numberOfLines={1}>{po.supplierName}</Text>
              <StatusChip label={po.status ?? 'Draft'} tone="info" dot={false} />
            </View>
            <Text style={s.meta} numberOfLines={1}>
              {[po.id, po.date ? formatDateShort(po.date) : null].filter(Boolean).join(' · ')}
            </Text>
            <Text style={s.meta} numberOfLines={1}>
              {po.eventName ?? 'Miscellaneous purchase'}
              {po.costCenter ? ` · ${po.costCenter}` : ''}
            </Text>
            <View style={s.amountRow}>
              <Text style={s.amount}>{formatMoney(po.amount)}</Text>
              <Text style={s.meta}>{po.status}</Text>
            </View>
          </Pressable>
        ))
      )}
      <Dialog
        visible={!!selected}
        onClose={() => setSelected(null)}
        closeButton
        align="left"
        title={selected ? `PO ${selected.id}` : 'Purchase order'}
        subtitle={selected?.supplierName}
        actions={<Button label="Close" size="sm" variant="outline" onPress={() => setSelected(null)} />}
      >
        {selected ? (
          <DialogList>
            <DialogRow label="Supplier" value={selected.supplierName} />
            <DialogRow label="Supplier code" value={selected.supplier} />
            <DialogRow label="Status" value={selected.status ?? 'Draft'} />
            <DialogRow label="Date" value={selected.date ? formatDateLong(selected.date) : undefined} />
            <DialogRow
              label="Expected date"
              value={selected.scheduleDate ? formatDateLong(selected.scheduleDate) : undefined}
            />
            <DialogRow label="Amount" value={`${formatMoney(selected.amount)}${selected.currency ? ` ${selected.currency}` : ''}`} />
            <DialogRow label="Event" value={selected.eventName ?? selected.project ?? undefined} />
            <DialogRow label="Cost centre" value={selected.costCenter ?? undefined} />
            <DialogRow label="Remarks" value={selected.remarks ?? undefined} />
          </DialogList>
        ) : null}
      </Dialog>
    </>
  );
}

function CentresSection({
  reloadKey,
  onLoaded,
}: {
  reloadKey: number;
  onLoaded?: () => void;
}) {
  const [items, setItems] = useState<CostCenter[]>([]);
  const [selected, setSelected] = useState<CostCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCostCenters()
      .then((data) => {
        if (active) {
          setItems(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          onLoaded?.();
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey, onLoaded]);

  return (
    <>
      <Button
        label="Add cost centre"
        iconLeft="add"
        size="sm"
        onPress={() => router.push('/cost-center/new')}
        style={s.topButton}
      />
      {error ? <ErrorLine message={error} /> : null}
      {loading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState icon="business-outline" title="No cost centres" body="Add a cost centre to get started." />
      ) : (
        items.map((centre) => (
          <Pressable
            key={centre.id}
            onPress={() => setSelected(centre)}
            accessibilityRole="button"
            accessibilityLabel={`Cost centre ${centre.name} details`}
            style={({ pressed }) => [s.card, pressed ? { opacity: 0.85 } : null]}
          >
            <View style={s.rowTop}>
              <Text style={s.title} numberOfLines={1}>{centre.name}</Text>
              <StatusChip label={centre.isGroup ? 'Group' : 'Cost centre'} tone={centre.isGroup ? 'neutral' : 'info'} dot={false} />
            </View>
            <Text style={s.meta} numberOfLines={2}>
              {centre.fullName}
              {centre.parent ? ` · parent ${centre.parent}` : ''}
            </Text>
          </Pressable>
        ))
      )}
      <Dialog
        visible={!!selected}
        onClose={() => setSelected(null)}
        closeButton
        align="left"
        title={selected?.name ?? 'Cost centre'}
        subtitle={selected?.fullName}
        actions={<Button label="Close" size="sm" variant="outline" onPress={() => setSelected(null)} />}
      >
        {selected ? (
          <DialogList>
            <DialogRow label="Name" value={selected.name} />
            <DialogRow label="Full name" value={selected.fullName} />
            <DialogRow label="Type" value={selected.isGroup ? 'Group' : 'Cost centre'} />
            <DialogRow label="Parent" value={selected.parent ?? undefined} />
            <DialogRow label="Company" value={selected.company ?? undefined} />
          </DialogList>
        ) : null}
      </Dialog>
    </>
  );
}

function PaymentsSection({
  reloadKey,
  onLoaded,
}: {
  reloadKey: number;
  onLoaded?: () => void;
}) {
  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(todayISO());
  const [direction, setDirection] = useState<'all' | 'in' | 'out'>('all');
  const [items, setItems] = useState<PaymentLedgerEntry[]>([]);
  const [selected, setSelected] = useState<PaymentLedgerEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listPayments({ fromDate, toDate, direction })
      .then((data) => {
        if (active) {
          setItems(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          onLoaded?.();
        }
      });
    return () => {
      active = false;
    };
  }, [fromDate, toDate, direction, reloadKey, onLoaded]);

  return (
    <>
      <DateRangeFilter
        fromDate={fromDate}
        toDate={toDate}
        onChangeFrom={setFromDate}
        onChangeTo={setToDate}
        maxDate={todayISO()}
      />
      <FilterPills
        value={direction}
        options={[
          { value: 'all', label: 'All' },
          { value: 'in', label: 'Money in' },
          { value: 'out', label: 'Money out' },
        ]}
        onChange={(value) => setDirection(value as typeof direction)}
      />
      {error ? <ErrorLine message={error} /> : null}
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
              <Text style={s.title} numberOfLines={1}>{payment.category}</Text>
              <StatusChip
                label={payment.direction === 'In' ? 'Money in' : 'Money out'}
                tone={payment.direction === 'In' ? 'success' : 'info'}
                dot={false}
              />
            </View>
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
            <Text style={[s.amount, payment.direction === 'In' && { color: COLORS.success }]}>
              {formatMoney(payment.amount)}
            </Text>
          </Pressable>
        ))
      )}
      <PaymentDetailDialog payment={selected} onClose={() => setSelected(null)} />
    </>
  );
}

function BreakagesSection({
  reloadKey,
  onLoaded,
}: {
  reloadKey: number;
  onLoaded?: () => void;
}) {
  const toast = useToast();
  const [items, setItems] = useState<Breakage[]>([]);
  const [selected, setSelected] = useState<Breakage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listBreakages();
      setItems(data);
      setError(null);
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setLoading(false);
      onLoaded?.();
    }
  }, [onLoaded]);

  useEffect(() => {
    let active = true;
    listBreakages()
      .then((data) => {
        if (active) {
          setItems(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          onLoaded?.();
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey, onLoaded]);

  const decide = (breakage: Breakage, action: 'approve' | 'reject') => {
    const label = breakage.itemName
      ? `${breakage.itemName} (${formatMoney(breakage.amount)})`
      : formatMoney(breakage.amount);
    const approveMessage =
      breakage.breakageType === 'Internal'
        ? `${label} will be deducted from ${breakage.employeeName ?? 'the casual'}'s next payroll.`
        : breakage.breakageType === 'Customer'
          ? `${label} will be approved so you can charge the customer.`
          : `${label} will be marked approved as an external breakage.`;
    const rejectMessage =
      breakage.breakageType === 'Customer'
        ? 'This customer breakage will be rejected and cannot be invoiced.'
        : 'This breakage will not be deducted or charged.';
    showDialog(
      action === 'approve' ? 'Approve this breakage?' : 'Reject this breakage?',
      action === 'approve' ? approveMessage : rejectMessage,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'approve' ? 'Approve' : 'Reject',
          style: action === 'reject' ? 'destructive' : undefined,
          onPress: async () => {
            setBusyId(breakage.id);
            try {
              await decideBreakage({ id: breakage.id, action });
              toast.showSuccess(action === 'approve' ? 'Breakage approved.' : 'Breakage rejected.');
              await load();
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const charge = async (item: Breakage) => {
    setBusyId(item.id);
    try {
      const result = await chargeBreakage({ id: item.id });
      toast.showSuccess(`Customer charged via invoice ${result.salesInvoice}.`);
      await load();
    } catch (err) {
      toast.showError(mapAxiosError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Button
        label="Report breakage"
        iconLeft="add"
        size="sm"
        onPress={() => router.push('/breakage/new')}
        style={s.topButton}
      />
      {error ? <ErrorLine message={error} /> : null}
      {loading ? (
        <SkeletonRows count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="warning-outline"
          title="No breakages"
          body="Team leaders record breakages; approved internal breakages are deducted from payroll."
        />
      ) : (
        items.map((item) => {
          const progress = breakageMilestones(item);
          return (
          <Pressable
            key={item.id}
            onPress={() => setSelected(item)}
            accessibilityRole="button"
            accessibilityLabel={`Breakage ${item.id} details`}
            style={({ pressed }) => [s.card, pressed ? { opacity: 0.88 } : null]}
          >
            <View style={s.rowTop}>
              <Text style={s.title} numberOfLines={1}>
                {item.breakageType === 'Internal'
                  ? item.employeeName ?? 'Casual'
                  : item.breakageType === 'Customer'
                    ? item.customerName ?? 'Customer'
                    : item.outsiderName ?? 'Outsider'}
              </Text>
              <StatusChip label={item.status} tone={breakageTone(item.status)} dot={false} />
            </View>
            <Text style={s.meta} numberOfLines={1}>
              {[item.projectName, item.date ? formatDateShort(item.date) : null]
                .filter(Boolean)
                .join(' · ') || item.id}
            </Text>
            {item.itemName ? (
              <Text style={s.itemLine} numberOfLines={1}>
                {item.itemName}
                {item.qty > 0 && item.rate > 0 ? ` · ${item.qty} × ${formatMoney(item.rate)}` : ''}
              </Text>
            ) : null}
            {item.description ? (
              <Text style={s.meta} numberOfLines={2}>{item.description}</Text>
            ) : null}
            <View style={s.progressBox}>
              <MilestoneStrip steps={progress.steps} caption={progress.caption} />
            </View>
            <View style={s.amountRow}>
              <Text style={s.amount}>{formatMoney(item.amount)}</Text>
              {item.deductedAmount > 0 ? (
                <Text style={s.meta}>
                  Deducted {formatMoney(item.deductedAmount)} · left {formatMoney(item.outstanding)}
                </Text>
              ) : (
                <Text style={s.meta}>{item.breakageType}</Text>
              )}
            </View>
            {item.breakageType === 'Customer' && item.salesInvoice ? (
              <Text style={s.meta}>Charged on invoice {item.salesInvoice}</Text>
            ) : null}
            {item.status === 'Pending' ? (
              <View style={s.actions}>
                <Button
                  label="Approve"
                  size="sm"
                  loading={busyId === item.id}
                  onPress={() => decide(item, 'approve')}
                  style={s.action}
                />
                <Button
                  label="Reject"
                  size="sm"
                  variant="outline"
                  color={COLORS.danger}
                  disabled={busyId != null}
                  onPress={() => decide(item, 'reject')}
                  style={s.action}
                />
              </View>
            ) : null}
            {item.breakageType === 'Customer' &&
            item.status === 'Approved' &&
            !item.salesInvoice ? (
              <View style={s.actions}>
                <Button
                  label="Charge customer"
                  iconLeft="receipt-outline"
                  size="sm"
                  loading={busyId === item.id}
                  disabled={busyId != null}
                  onPress={() => void charge(item)}
                  style={s.action}
                />
              </View>
            ) : null}
          </Pressable>
          );
        })
      )}
      <Dialog
        visible={!!selected}
        onClose={() => setSelected(null)}
        closeButton
        align="left"
        title={selected ? `${selected.breakageType} breakage · ${formatMoney(selected.amount)}` : 'Breakage'}
        subtitle={selected ? selected.id : undefined}
        actions={<Button label="Close" size="sm" variant="outline" onPress={() => setSelected(null)} />}
      >
        {selected ? (
          <>
            {selected.photo ? (
              <View style={s.dialogPhoto}>
                <PersonPhoto photo={selected.photo} name={selected.breakageType} size={96} />
              </View>
            ) : null}
            <DialogList>
            <DialogRow label="Status" value={selected.status} />
            <DialogRow label="Type" value={selected.breakageType} />
            <DialogRow
              label="Person / party"
              value={
                selected.breakageType === 'Internal'
                  ? selected.employeeName ?? selected.employee ?? undefined
                  : selected.breakageType === 'Customer'
                    ? selected.customerName ?? selected.customer ?? undefined
                    : [selected.outsiderName, selected.outsiderCompany].filter(Boolean).join(' · ') || undefined
              }
            />
            {selected.breakageType === 'Internal' && selected.employee ? (
              <DialogRow label="Employee code" value={selected.employee} />
            ) : null}
            <DialogRow label="Event" value={selected.projectName ?? selected.project ?? undefined} />
            <DialogRow label="Item" value={selected.itemName ?? selected.item ?? undefined} />
            <DialogRow label="Quantity" value={selected.qty > 0 ? String(selected.qty) : undefined} />
            <DialogRow label="Rate" value={selected.rate > 0 ? formatMoney(selected.rate) : undefined} />
            <DialogRow label="Amount" value={formatMoney(selected.amount)} />
            {selected.deductedAmount > 0 ? (
              <DialogRow label="Deducted" value={formatMoney(selected.deductedAmount)} />
            ) : null}
            {selected.outstanding > 0 ? (
              <DialogRow label="Outstanding" value={formatMoney(selected.outstanding)} />
            ) : null}
            <DialogRow label="Date" value={selected.date ? formatDateLong(selected.date) : undefined} />
            <DialogRow label="Description" value={selected.description ?? undefined} />
            <DialogRow label="Recorded by" value={selected.recordedBy ?? undefined} />
            <DialogRow label="Approved by" value={selected.approvedBy ?? undefined} />
            <DialogRow label="Decision note" value={selected.decisionNote ?? undefined} />
            <DialogRow label="Sales invoice" value={selected.salesInvoice ?? undefined} />
            <DialogRow label="Salary slip" value={selected.salarySlip ?? undefined} />
            </DialogList>
          </>
        ) : null}
      </Dialog>
    </>
  );
}

export function CostsScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const [view, setView] = useState<CostView>('claims');
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const stopRefresh = useCallback(() => setRefreshing(false), []);

  useFocusEffect(
    useCallback(() => {
      setReloadKey((value) => value + 1);
    }, []),
  );

  const options = embedded
    ? VIEW_OPTIONS.filter(
        (option) =>
          option.value === 'claims' || option.value === 'pos' || option.value === 'breakages',
      )
    : VIEW_OPTIONS;

  const body = (
    <>
      {embedded ? (
        <FilterPills
          value={view}
          options={options}
          onChange={(value) => setView(value as CostView)}
        />
      ) : null}
      {view === 'claims' ? <ClaimsSection reloadKey={reloadKey} onLoaded={stopRefresh} /> : null}
      {view === 'pos' ? <PosSection reloadKey={reloadKey} onLoaded={stopRefresh} /> : null}
      {view === 'centres' ? <CentresSection reloadKey={reloadKey} onLoaded={stopRefresh} /> : null}
      {view === 'payments' ? <PaymentsSection reloadKey={reloadKey} onLoaded={stopRefresh} /> : null}
      {view === 'breakages' ? <BreakagesSection reloadKey={reloadKey} onLoaded={stopRefresh} /> : null}
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingBottom: 120 }}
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
        {body}
      </ScrollView>
    );
  }

  return (
    <Screen
      title="Costs"
      titleAccessory={
        <PillSelect
          value={view}
          options={options}
          onChange={(value) => setView(value as CostView)}
          accessibilityLabel="Choose costs view"
        />
      }
      headerRight={
        <Button label="Sales" size="sm" variant="outline" onPress={() => router.push('/sales')} />
      }
      onRefresh={() => setReloadKey((value) => value + 1)}
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  topButton: { alignSelf: 'flex-start', marginBottom: spacing.md },
  dialogPhoto: { alignItems: 'flex-start', marginBottom: spacing.sm },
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
  title: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.ink,
  },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  monoMeta: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemLine: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
    marginTop: 2,
  },
  progressBox: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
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
  stripSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  amountRow: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  amount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
  },
  paidText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.forest,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: { flex: 1 },
});
