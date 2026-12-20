import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { MilestoneStrip } from '@/src/core/ui/MilestoneTracker';
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { formatDateShort } from '@/src/core/date';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import type { MyClaim } from '@/src/tenants/wayfarer/api/my-work-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { claimMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import { useMyClaimsStore } from '@/src/tenants/wayfarer/state/my-claims-store';
import { StatusChip, type ChipTone } from '../shared/StatusChip';
import { SettingsButton } from '../shared/HeaderIconButton';

function claimState(claim: MyClaim): { label: string; tone: ChipTone } {
  if (claim.docstatus === 2) return { label: 'Cancelled', tone: 'cancelled' };
  if ((claim.approvalStatus ?? '').toLowerCase() === 'rejected') {
    return { label: 'Rejected', tone: 'danger' };
  }
  if (claim.docstatus === 1) {
    if (claim.status === 'Paid') return { label: 'Paid', tone: 'success' };
    return { label: 'Awaiting payment', tone: 'warn' };
  }
  return { label: 'Pending', tone: 'warn' };
}

function ClaimCard({ claim, onPress }: { claim: MyClaim; onPress: () => void }) {
  const state = claimState(claim);
  const amount = claim.sanctioned > 0 ? claim.sanctioned : claim.claimed;
  const progress = claimMilestones(claim);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Claim ${claim.id} details`}
      style={({ pressed }) => [s.card, pressed ? { opacity: 0.86 } : null]}
    >
      <View style={s.topRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}>
            {claim.projectName ?? 'No project linked'}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {claim.date ? formatDateShort(claim.date) : 'No date'}
            {claim.shift ? ` · ${claim.shift} shift` : ''}
          </Text>
        </View>
        <StatusChip label={state.label} tone={state.tone} dot={false} />
      </View>

      <View style={s.progressBox}>
        <MilestoneStrip steps={progress.steps} caption={progress.caption} />
      </View>

      <View style={s.strip}>
        <Text style={s.stripLeft} numberOfLines={1}>
          {claim.status === 'Paid' && claim.paymentDate
            ? `${formatDateShort(claim.paymentDate)}${claim.paymentReference ? ` · ${claim.paymentReference}` : ''}`
            : claim.sanctioned > 0
              ? `Claimed ${formatMoney(claim.claimed)}`
              : claim.id}
        </Text>
        <Text style={[s.stripValue, claim.status === 'Paid' ? { color: COLORS.forest } : null]}>
          {formatMoney(amount)}
        </Text>
      </View>
    </Pressable>
  );
}

export function MyClaimsScreen() {
  const [selected, setSelected] = useState<MyClaim | null>(null);
  const data = useMyClaimsStore((s) => s.data);
  const loading = useMyClaimsStore((s) => s.loading);
  const error = useMyClaimsStore((s) => s.error);
  const load = useMyClaimsStore((s) => s.load);
  const refresh = useMyClaimsStore((s) => s.refresh);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const awaiting = useMemo(() => {
    const rows = (data?.claims ?? []).filter((claim) => claimState(claim).label === 'Awaiting payment');
    return {
      count: rows.length,
      amount: rows.reduce((sum, claim) => sum + (claim.sanctioned > 0 ? claim.sanctioned : claim.claimed), 0),
    };
  }, [data]);

  return (
    <Screen
      title="My claims"
      subtitle={
        awaiting.count > 0
          ? `${awaiting.count} awaiting payment · ${formatMoney(awaiting.amount)}`
          : `${data?.claims.length ?? 0} claims filed`
      }
      headerRight={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <SettingsButton />
          <Button
            label="New claim"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/claim/new')}
          />
        </View>
      }
      loading={loading && !data}
      error={!data ? error : null}
      onRetry={load}
      onRefresh={refresh}
    >
      {data ? (
        <>
          {error ? <Text style={s.inlineError}>{error}</Text> : null}
          {data.claims.length === 0 ? (
            <EmptyState
              icon="document-text-outline"
              title="No expense claims"
              body="File a claim for transport, meals or other costs on an event you are assigned to."
            />
          ) : (
            data.claims.map((claim) => (
              <ClaimCard key={claim.id} claim={claim} onPress={() => setSelected(claim)} />
            ))
          )}
          <Text style={s.note}>
            Approved claims wait for payment. Once the Project Manager pays, the claim shows Paid with the payment date and reference. This list shows your own claims only.
          </Text>
          <Dialog
            visible={!!selected}
            onClose={() => setSelected(null)}
            closeButton
            align="left"
            title={selected ? (selected.projectName ?? 'Expense claim') : 'Expense claim'}
            subtitle={selected ? `${selected.id} · ${formatMoney(selected.sanctioned > 0 ? selected.sanctioned : selected.claimed)}` : undefined}
            actions={
              <Button label="Close" size="sm" variant="outline" onPress={() => setSelected(null)} />
            }
          >
            {selected ? (
              <DialogList>
                <DialogRow label="Claim" value={selected.id} />
                <DialogRow label="Status" value={claimState(selected).label} />
                <DialogRow label="Approval" value={selected.approvalStatus ?? undefined} />
                <DialogRow label="Event" value={selected.projectName ?? selected.project ?? undefined} />
                <DialogRow label="Claim date" value={selected.date ? formatDateShort(selected.date) : undefined} />
                <DialogRow label="Submitted" value={selected.createdAt ? formatDateShort(selected.createdAt) : undefined} />
                <DialogRow label="Approved by" value={selected.approvedBy ?? undefined} />
                <DialogRow label="Shift" value={selected.shift ?? undefined} />
                <DialogRow label="Attendance" value={selected.attendance ?? undefined} />
                <DialogRow label="Claimed" value={formatMoney(selected.claimed)} />
                <DialogRow label="Sanctioned" value={formatMoney(selected.sanctioned)} />
                <DialogRow label="Reimbursed" value={formatMoney(selected.reimbursed)} />
                <DialogRow label="Paid on" value={selected.paymentDate ? formatDateShort(selected.paymentDate) : undefined} />
                <DialogRow label="Payment mode" value={selected.modeOfPayment ?? undefined} />
                <DialogRow label="Payment reference" value={selected.paymentReference ?? undefined} />
                <DialogRow label="Payment entry" value={selected.paymentEntry ?? undefined} />
              </DialogList>
            ) : null}
          </Dialog>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.danger,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  topRow: {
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
  progressBox: {
    backgroundColor: COLORS.soft,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  strip: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stripLeft: {
    flex: 1,
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  stripValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
    marginTop: spacing.sm,
  },
});
