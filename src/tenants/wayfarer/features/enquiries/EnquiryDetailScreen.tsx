import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { MilestoneTracker } from '@/src/core/ui/MilestoneTracker';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { enquiryMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import { useEnquiryDetailStore } from '@/src/tenants/wayfarer/state/enquiry-detail-store';
import { DetailNote, DetailRow, Section, SummaryCard } from '../shared/Detail';
import { StickyDetailScreen } from '../shared/StickyDetailScreen';

export function EnquiryDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;

  const detail = useEnquiryDetailStore((s) => s.detail);
  const loading = useEnquiryDetailStore((s) => s.loading);
  const error = useEnquiryDetailStore((s) => s.error);
  const load = useEnquiryDetailStore((s) => s.load);
  const refresh = useEnquiryDetailStore((s) => s.refresh);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const state = useEnquiryDetailStore.getState();
      if (state.id === id && state.detail) void refresh();
      else void load(id);
    }, [id, load, refresh]),
  );

  if (!id) {
    return <Screen title="Enquiry" back error="No enquiry was chosen." />;
  }

  const enquiry = detail?.enquiry;
  const progress = enquiry ? enquiryMilestones(enquiry) : null;

  if (!detail || !enquiry) {
    return (
      <Screen
        title="Enquiry"
        back
        loading={loading && !detail}
        error={!detail ? error : null}
        onRetry={() => load(id)}
        onRefresh={refresh}
      >
        <View />
      </Screen>
    );
  }

  return (
    <StickyDetailScreen
      genericTitle="Enquiry"
      heading={enquiry.title}
      status={{ label: enquiry.status, tone: enquiry.statusTone }}
      meta={[
        {
          icon: 'calendar-outline',
          text:
            [enquiry.dateLabel, enquiry.guests != null ? `${enquiry.guests} guests` : null]
              .filter(Boolean)
              .join(' · ') || 'Date not set',
        },
        { icon: 'person-outline', text: enquiry.customer || 'Customer not set' },
        {
          icon: 'location-outline',
          text: [enquiry.eventType, enquiry.venue].filter(Boolean).join(' · ') || 'Venue not set',
        },
      ]}
      onRefresh={refresh}
    >
      <>
            <SummaryCard>
              <Text style={s.summaryLabel}>Estimated value</Text>
              <Text style={s.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatMoney(detail.total)}
              </Text>
              <Text style={s.summaryMeta}>
                {detail.costs.length} {detail.costs.length === 1 ? 'cost line' : 'cost lines'}
                {enquiry.links.length ? ` · ${enquiry.links.join(' · ')}` : ''}
              </Text>
            </SummaryCard>

            {progress ? (
              <MilestoneTracker steps={progress.steps} style={{ marginBottom: spacing.md }} />
            ) : null}

            <Section title="Linked documents">
              <DetailRow label="Quotation" value={enquiry.quotation ?? '—'} />
              <DetailRow label="Sales order" value={enquiry.salesOrder ?? '—'} />
              <DetailRow label="Project" value={enquiry.project ?? '—'} />
              {enquiry.links.length === 0 ? (
                <Text style={s.muted}>Not quoted or ordered yet.</Text>
              ) : null}
            </Section>

            <Section title={`Cost lines (${detail.costs.length})`}>
              {detail.costs.length === 0 ? (
                <Text style={s.muted}>No cost lines on this enquiry.</Text>
              ) : (
                detail.costs.map((cost) => (
                  <View key={cost.id} style={s.costRow}>
                    <View style={s.costBody}>
                      <Text style={s.costTitle} numberOfLines={1}>
                        {cost.item ?? cost.category ?? 'Cost'}
                      </Text>
                      <Text style={s.costMeta} numberOfLines={2}>
                        {[cost.category, cost.description].filter(Boolean).join(' / ') || '—'}
                      </Text>
                    </View>
                    <View style={s.costAmounts}>
                      <Text style={s.costQty}>{cost.qty} × {formatMoney(cost.rate)}</Text>
                      <Text style={s.costAmount}>{formatMoney(cost.amount)}</Text>
                    </View>
                  </View>
                ))
              )}
              {detail.costs.length > 0 ? (
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Total</Text>
                  <Text style={s.totalValue}>{formatMoney(detail.total)}</Text>
                </View>
              ) : null}
            </Section>

            <DetailNote>
              Enquiries are read-only here. Quoting and ordering stay in ERPNext; once a project is
              created the event carries the same enquiry trail.
            </DetailNote>
      </>
    </StickyDetailScreen>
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
  summaryMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    paddingVertical: spacing.sm,
  },
  costRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  costBody: { flex: 1 },
  costTitle: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  costMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  costAmounts: { alignItems: 'flex-end' },
  costQty: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  costAmount: {
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    color: COLORS.text,
    marginTop: 2,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  totalLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  totalValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 18,
    color: COLORS.text,
  },
});
