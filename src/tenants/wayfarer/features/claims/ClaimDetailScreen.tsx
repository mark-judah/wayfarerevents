import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { MilestoneTracker } from '@/src/core/ui/MilestoneTracker';
import { Button } from '@/src/core/ui/Button';
import { showDialog } from '@/src/core/ui/DialogHost';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { formatDateLong } from '@/src/core/date';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { approveClaim } from '@/src/tenants/wayfarer/api/claims-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { claimMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import { canApproveClaims, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { DetailNote, DetailRow, Section, SummaryCard } from '../shared/Detail';
import { StickyDetailScreen } from '../shared/StickyDetailScreen';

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
  const difference = claim ? claim.claimed - claim.sanctioned : 0;
  const progress = claim ? claimMilestones(claim) : null;

  if (showLoading || !claim || !detail) {
    return (
      <Screen
        title="Claim"
        back
        loading={showLoading}
        error={!claim && !showLoading ? error ?? 'Claim not found on this event.' : null}
        onRetry={needsLoad ? () => load(eventId) : undefined}
        onRefresh={matchesEvent ? refresh : undefined}
      >
        <View />
      </Screen>
    );
  }

  return (
    <StickyDetailScreen
      genericTitle="Claim"
      heading={claim.employeeName}
      status={{ label: claim.status, tone: claim.statusTone }}
      meta={[
        { icon: 'calendar-outline', text: formatDateLong(claim.date) },
        { icon: 'receipt-outline', text: claim.id },
        { icon: 'business-outline', text: detail.event.name },
      ]}
      onRefresh={matchesEvent ? refresh : undefined}
      footer={
        canApproveThis ? (
          <Button label="Approve claim" onPress={confirmApprove} loading={approving} />
        ) : undefined
      }
    >
      <>
            <SummaryCard>
              <Text style={s.summaryLabel}>Claimed</Text>
              <Text style={s.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatMoney(claim.claimed)}
              </Text>
              <View style={s.summaryDivider} />
              <View style={s.metricRow}>
                <Metric label="Sanctioned" value={formatMoney(claim.sanctioned)} />
                <Metric label="Reimbursed" value={formatMoney(claim.reimbursed)} />
                <Metric label="Difference" value={formatMoney(difference)} />
              </View>
            </SummaryCard>

            {progress ? (
              <MilestoneTracker steps={progress.steps} style={{ marginBottom: spacing.md }} />
            ) : null}

            {claim.paymentDate || claim.paymentReference ? (
              <Section title="Payment">
                <DetailRow label="Paid on" value={claim.paymentDate ? formatDateLong(claim.paymentDate) : '—'} />
                <DetailRow label="Reference" value={claim.paymentReference ?? '—'} />
                <DetailRow label="Payment entry" value={claim.paymentEntry ?? '—'} />
              </Section>
            ) : null}

            <Section title="Claim details">
              <DetailRow label="Event" value={detail.event.name} />
              <DetailRow label="Employee" value={claim.employeeName} />
              <DetailRow label="Employee ID" value={claim.employee} />
              <DetailRow label="Status" value={claim.status} />
              <DetailRow label="Approval" value={claim.approvalStatus ?? '—'} />
              <DetailRow label="Shift" value={claim.shift ?? '—'} />
            </Section>

            <DetailNote>
              {claim.docstatus === 0
                ? canApprove
                  ? 'Approval sanctions the full claimed amount and submits the claim for payment.'
                  : 'Only the Project Manager or Director can approve expense claims.'
                : 'Approval submits the claim for payment. The Project Manager records payment and reference in the app.'}
            </DetailNote>
      </>
    </StickyDetailScreen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.metric}>
      <Text style={s.metricLabel}>{label}</Text>
      <Text style={s.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  date: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  summaryLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  summaryValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.9,
    color: COLORS.text,
    marginTop: 4,
  },
  summaryDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginVertical: spacing.md,
  },
  metricRow: { flexDirection: 'row', gap: spacing.md },
  metric: { flex: 1 },
  metricLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  metricValue: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: COLORS.text,
    marginTop: 2,
  },
});
