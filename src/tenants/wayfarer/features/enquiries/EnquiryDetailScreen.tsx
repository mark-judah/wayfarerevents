import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { DialogList, DialogRow } from '@/src/core/ui/Dialog';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { useEnquiryDetailStore } from '@/src/tenants/wayfarer/state/enquiry-detail-store';
import { StatusChip } from '../shared/StatusChip';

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

  return (
    <Screen
      title="Enquiry"
      back
      loading={loading && !detail}
      error={!detail ? error : null}
      onRetry={() => load(id)}
      onRefresh={refresh}
    >
      {detail ? (
        <>
          <View style={s.hero}>
            <View style={s.heroTop}>
              <StatusChip label={detail.enquiry.status} tone={detail.enquiry.statusTone} inverse />
              <Text style={s.heroDate}>{detail.enquiry.dateLabel}</Text>
            </View>
            <Text style={s.heroTitle}>{detail.enquiry.title}</Text>
            <Text style={s.heroCustomer}>{detail.enquiry.customer}</Text>
            <View style={s.heroMetaRow}>
              {detail.enquiry.eventType ? (
                <>
                  <Ionicons name="sparkles-outline" size={18} color={COLORS.heroMuted} />
                  <Text style={s.heroMeta}>{detail.enquiry.eventType}</Text>
                </>
              ) : null}
              {detail.enquiry.guests != null ? (
                <>
                  <Text style={s.heroDot}>·</Text>
                  <Ionicons name="people-outline" size={18} color={COLORS.heroMuted} />
                  <Text style={s.heroMeta}>{detail.enquiry.guests} guests</Text>
                </>
              ) : null}
            </View>
            {detail.enquiry.venue ? (
              <View style={s.heroMetaRow}>
                <Ionicons name="location-outline" size={18} color={COLORS.heroMuted} />
                <Text style={s.heroMeta}>{detail.enquiry.venue}</Text>
              </View>
            ) : null}
            <View style={s.heroRule} />
            <Text style={s.heroEstimateLabel}>Estimated value</Text>
            <Text style={s.heroEstimate}>{formatMoney(detail.total)}</Text>
          </View>

          <Card title="Linked documents">
            <DialogList>
              <DialogRow label="Quotation" value={detail.enquiry.quotation ?? undefined} />
              <DialogRow label="Sales order" value={detail.enquiry.salesOrder ?? undefined} />
              <DialogRow label="Project" value={detail.enquiry.project ?? undefined} />
            </DialogList>
            {detail.enquiry.links.length === 0 ? (
              <Text style={s.muted}>Not quoted or ordered yet.</Text>
            ) : null}
          </Card>

          <Card title={`Cost lines (${detail.costs.length})`}>
            {detail.costs.length === 0 ? (
              <Text style={s.muted}>No cost lines on this enquiry.</Text>
            ) : (
              detail.costs.map((cost, index) => (
                <View key={cost.id} style={[s.costRow, index > 0 && s.rowDivider]}>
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
          </Card>

          <Text style={s.note}>
            Enquiries are read-only here. Quoting and ordering stay in ERPNext.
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
  heroTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.heroText,
    marginTop: spacing.md,
  },
  heroCustomer: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    color: COLORS.heroMuted,
    marginTop: 2,
  },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  heroMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.heroMuted },
  heroDot: { color: COLORS.heroMuted, marginHorizontal: 2 },
  heroRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginVertical: spacing.lg,
  },
  heroEstimateLabel: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.heroAccent,
  },
  heroEstimate: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xxl,
    color: COLORS.heroText,
    marginTop: 2,
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    paddingVertical: spacing.xs,
  },
  costRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  costBody: { flex: 1 },
  costTitle: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  costMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  costAmounts: { alignItems: 'flex-end' },
  costQty: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  costAmount: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    marginTop: 1,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
  },
  totalLabel: { fontFamily: fontFamily.medium, fontSize: fontSize.md, color: COLORS.text },
  totalValue: { fontFamily: fontFamily.medium, fontSize: fontSize.xl, color: COLORS.text },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 17,
  },
});
