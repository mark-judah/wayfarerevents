import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { showDialog } from '@/src/core/ui/DialogHost';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { formatDateLong } from '@/src/core/date';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { approveClaim } from '@/src/tenants/wayfarer/api/claims-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { canApproveClaims, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { StatusChip } from '../shared/StatusChip';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function ClaimDetailScreen() {
  const params = useLocalSearchParams<{ id?: string; event?: string }>();
  const claimId = typeof params.id === 'string' ? params.id : undefined;
  const eventId = typeof params.event === 'string' ? params.event : undefined;

  const detail = useEventDetailStore((s) => s.detail);
  const loading = useEventDetailStore((s) => s.loading);
  const error = useEventDetailStore((s) => s.error);
  const load = useEventDetailStore((s) => s.load);
  const refresh = useEventDetailStore((s) => s.refresh);

  const roles = useAuthStore((s) => s.roles);
  const toast = useToast();
  const [approving, setApproving] = useState(false);
  const canApprove = canApproveClaims(resolveRole(roles));

  const matchesEvent = !!detail && detail.event.id === eventId;
  const needsLoad = !!eventId && !matchesEvent;
  const claim = matchesEvent ? detail.claims.find((item) => item.id === claimId) ?? null : null;

  // Reload the event when this claim regains focus so an approval made here or
  // on the event screen is reflected straight away.
  useFocusEffect(
    useCallback(() => {
      if (!eventId) return;
      const state = useEventDetailStore.getState();
      if (state.id === eventId && state.detail) void refresh();
      else void load(eventId);
    }, [eventId, load, refresh]),
  );

  if (!claimId || !eventId) {
    return <Screen title="Claim" back error="Open this claim from its event." />;
  }

  // Before the effect runs there is no detail for this event: that is loading,
  // not "claim not found". Once the request fails, the store error wins.
  const showLoading = needsLoad && (loading || !error);

  const confirmApprove = () => {
    if (!claim) return;
    showDialog(
      'Approve this claim?',
      `This sanctions ${formatMoney(claim.claimed)} and submits the claim for payment. It cannot be undone from the app.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setApproving(true);
            try {
              await approveClaim(claim.id);
              toast.showSuccess('Claim approved and submitted.');
              await refresh();
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setApproving(false);
            }
          },
        },
      ],
      { name: 'checkmark-circle-outline', tone: 'success' },
    );
  };

  const canApproveThis = !!claim && claim.docstatus === 0 && canApprove;

  return (
    <Screen
      title="Claim"
      back
      loading={showLoading}
      error={!claim && !showLoading ? error ?? 'Claim not found on this event.' : null}
      onRetry={needsLoad ? () => load(eventId) : undefined}
      onRefresh={matchesEvent ? refresh : undefined}
      footer={
        canApproveThis ? (
          <Button label="Approve claim" onPress={confirmApprove} loading={approving} />
        ) : undefined
      }
    >
      {claim && detail ? (
        <>
          <View style={s.hero}>
            <View style={s.heroTop}>
              <StatusChip label={claim.status} tone={claim.statusTone} inverse />
              <Text style={s.heroDate}>{formatDateLong(claim.date)}</Text>
            </View>
            <Text style={s.heroAmount}>{formatMoney(claim.claimed)}</Text>
            <Text style={s.heroCaption}>{claim.employeeName}</Text>
          </View>

          <Card title="Claim">
            <Row label="Event" value={detail.event.name} />
            <Row label="Employee" value={claim.employeeName} />
            <Row label="Employee ID" value={claim.employee} />
            <Row label="Status" value={claim.status} />
            <Row label="Approval" value={claim.approvalStatus ?? '—'} />
          </Card>

          <Card title="Amounts">
            <Row label="Claimed" value={formatMoney(claim.claimed)} />
            <Row label="Sanctioned" value={formatMoney(claim.sanctioned)} />
            <Row label="Reimbursed" value={formatMoney(claim.reimbursed)} />
            <View style={s.divider} />
            <Row
              label="Difference"
              value={formatMoney(claim.claimed - claim.sanctioned)}
            />
          </Card>

          <Text style={s.note}>
            {claim.docstatus === 0
              ? canApprove
                ? 'Approval sanctions the full claimed amount and submits the claim for payment.'
                : 'Only a Director can approve expense claims.'
              : 'Payment stays in ERPNext. Approval cannot be undone from the app.'}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: COLORS.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroDate: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.heroMuted },
  heroAmount: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.display,
    lineHeight: 40,
    color: COLORS.heroText,
    marginTop: spacing.md,
  },
  heroCaption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    color: COLORS.heroMuted,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  rowLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  rowValue: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    textAlign: 'right',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginVertical: spacing.sm,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
