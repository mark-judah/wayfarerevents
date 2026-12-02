import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FAB } from '@/src/core/ui/FAB';
import { formatDateShort } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import type { MyClaim } from '@/src/tenants/wayfarer/api/my-work-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { useMyClaimsStore } from '@/src/tenants/wayfarer/state/my-claims-store';
import { StatusChip, type ChipTone } from '../shared/StatusChip';

function claimState(claim: MyClaim): { label: string; tone: ChipTone } {
  if (claim.docstatus === 2) return { label: 'Cancelled', tone: 'cancelled' };
  if ((claim.approvalStatus ?? '').toLowerCase() === 'rejected') {
    return { label: 'Rejected', tone: 'danger' };
  }
  if (claim.docstatus === 1) {
    return { label: claim.status === 'Paid' ? 'Paid' : 'Approved', tone: 'success' };
  }
  return { label: 'Pending', tone: 'warn' };
}

function ClaimCard({ claim }: { claim: MyClaim }) {
  const state = claimState(claim);

  return (
    <Card>
      <View style={s.topRow}>
        <StatusChip label={state.label} tone={state.tone} />
        <Text style={s.date}>{formatDateShort(claim.date)}</Text>
      </View>
      <Text style={s.projectLabel}>Project</Text>
      <Text style={s.project} numberOfLines={2}>
        {claim.projectName ?? 'No project linked'}
      </Text>
      <View style={s.amountRow}>
        <View>
          <Text style={s.amountLabel}>Claimed</Text>
          <Text style={s.amount}>{formatMoney(claim.claimed)}</Text>
        </View>
        {claim.sanctioned > 0 ? (
          <View style={s.sanctioned}>
            <Text style={s.amountLabel}>Sanctioned</Text>
            <Text style={s.sanctionedValue}>{formatMoney(claim.sanctioned)}</Text>
          </View>
        ) : null}
      </View>
      <View style={s.footer}>
        <Text style={s.id}>{claim.id}</Text>
        {claim.reimbursed > 0 ? (
          <Text style={s.reimbursed}>{formatMoney(claim.reimbursed)} reimbursed</Text>
        ) : null}
      </View>
    </Card>
  );
}

export function MyClaimsScreen() {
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

  return (
    <Screen
      title="Claims"
      fab={
        <FAB
          label="New expense claim"
          onPress={() => router.push('/claim/new')}
        />
      }
      loading={loading && !data}
      error={!data ? error : null}
      onRetry={load}
      onRefresh={refresh}
    >
      {data ? (
        <>
          <Text style={s.lead}>
            Claims you have filed against your events. Draft claims go to the Director
            for approval.
          </Text>
          {error ? <Text style={s.inlineError}>{error}</Text> : null}
          {data.claims.length === 0 ? (
            <>
              <EmptyState
                icon="document-text-outline"
                title="No expense claims"
                body="File a claim for transport, meals or other costs on an event you are assigned to."
              />
              <Button
                label="New claim"
                iconLeft="add"
                onPress={() => router.push('/claim/new')}
                style={s.emptyAction}
              />
            </>
          ) : (
            data.claims.map((claim) => <ClaimCard key={claim.id} claim={claim} />)
          )}
          <Text style={s.note}>
            Payment stays in ERPNext after approval. This list shows your own claims only.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.md,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { fontFamily: fontFamily.regular, fontSize: 12, color: COLORS.textSecondary },
  projectLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
    marginTop: spacing.sm,
  },
  project: {
    fontFamily: fontFamily.extraBold,
    fontSize: 18,
    lineHeight: 24,
    color: COLORS.text,
    marginTop: 1,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  amountLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  amount: {
    fontFamily: fontFamily.extraBold,
    fontSize: 24,
    lineHeight: 30,
    color: COLORS.text,
  },
  sanctioned: { alignItems: 'flex-end' },
  sanctionedValue: { fontFamily: fontFamily.extraBold, fontSize: 16, color: COLORS.text },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.sm,
    marginTop: spacing.md,
  },
  id: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  reimbursed: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  emptyAction: { marginTop: spacing.lg, marginBottom: spacing.lg },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
