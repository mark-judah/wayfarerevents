import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { IconButton } from '@/src/core/ui/IconButton';
import { ProgressBar } from '@/src/core/ui/ProgressBar';
import { formatDateShort } from '@/src/core/date';
import { COLORS, fontFamily, shadow, spacing } from '@/src/core/theme';
import { formatDays, formatMoney, formatPercent, initials } from '@/src/tenants/wayfarer/lib/format';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateEvents, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { fetchEnquiryDetail } from '@/src/tenants/wayfarer/api/enquiries-api';
import { mapEnquiryDetail, type EnquirySummary } from '@/src/tenants/wayfarer/lib/enquiry-mappers';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { StatusChip } from '../shared/StatusChip';
import { DetailHero, DetailNote, DetailRow, Section, SummaryCard } from '../shared/Detail';

export function EventDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;

  const detail = useEventDetailStore((s) => s.detail);
  const loading = useEventDetailStore((s) => s.loading);
  const error = useEventDetailStore((s) => s.error);
  const load = useEventDetailStore((s) => s.load);
  const refresh = useEventDetailStore((s) => s.refresh);
  const role = resolveRole(useAuthStore((s) => s.roles));
  const enquiryId = detail?.event.enquiry ?? null;
  const [enquiryState, setEnquiryState] = useState<{
    id: string;
    data: EnquirySummary | null;
    failed: boolean;
  } | null>(null);

  // Load the front of the trail alongside the event. Set state only after the
  // request settles, keyed by id, so switching events never shows stale data.
  useEffect(() => {
    let active = true;
    if (!enquiryId) return;
    fetchEnquiryDetail(enquiryId)
      .then((raw) => {
        if (active) {
          setEnquiryState({ id: enquiryId, data: mapEnquiryDetail(raw).enquiry, failed: false });
        }
      })
      .catch(() => {
        if (active) setEnquiryState({ id: enquiryId, data: null, failed: true });
      });
    return () => {
      active = false;
    };
  }, [enquiryId]);

  const enquiry = enquiryState?.id === enquiryId ? enquiryState.data : null;
  const enquiryFailed = enquiryState?.id === enquiryId ? enquiryState.failed : false;

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const state = useEventDetailStore.getState();
      if (state.id === id && state.detail) void refresh();
      else void load(id);
    }, [id, load, refresh]),
  );

  if (!id) {
    return <Screen title="Event" back error="No event was chosen." />;
  }

  const retry = () => load(id);
  const event = detail?.event;
  const money = detail?.money;

  return (
    <Screen
      title="Event"
      back
      loading={loading && !detail}
      error={!detail ? error : null}
      onRetry={retry}
      onRefresh={refresh}
      headerRight={
        canCreateEvents(role) ? (
          <IconButton
            icon="create-outline"
            label="Edit event"
            onPress={() =>
              router.push({ pathname: '/event/edit', params: { id: detail?.event.id ?? id } })
            }
          />
        ) : undefined
      }
    >
      {detail && event && money ? (
        <>
          <DetailHero
            chips={
              <>
                <StatusChip
                  label={event.live ? 'Live' : event.status}
                  tone={event.live ? 'live' : event.statusTone}
                />
                {event.eventType ? (
                  <StatusChip label={event.eventType} tone="neutral" dot={false} />
                ) : null}
              </>
            }
            title={event.name}
            subtitle={event.customer}
            meta={[
              { icon: 'calendar-outline', text: event.dateRange },
              {
                icon: 'location-outline',
                text: event.guests != null
                  ? `${event.venue} · ${event.guests} guests`
                  : event.venue,
              },
            ]}
          />

          <SummaryCard>
            <Text style={s.summaryLabel}>Profit</Text>
            <View style={s.summaryValueRow}>
              <Text
                style={[
                  s.summaryValue,
                  { color: money.profit >= 0 ? COLORS.text : COLORS.danger },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatMoney(money.profit)}
              </Text>
              <StatusChip
                label={formatPercent(money.margin)}
                tone={money.profit >= 0 ? 'success' : 'danger'}
                dot={false}
              />
            </View>
            <View style={s.summaryDivider} />
            <View style={s.metricRow}>
              <SummaryMetric label="Revenue" value={formatMoney(money.revenue)} />
              <SummaryMetric label="Costs" value={formatMoney(money.totalCosts)} />
              <SummaryMetric label="Claims" value={formatMoney(money.claimsTotal)} />
            </View>
          </SummaryCard>

          {enquiryId ? (
            <LinkedEnquiry
              enquiry={enquiry}
              enquiryId={enquiryId}
              failed={enquiryFailed}
            />
          ) : null}

          <Section title="Invoice trail">
            <DetailRow label="Enquiry" value={event.enquiry ?? 'Not linked'} />
            <DetailRow label="Sales order" value={event.salesOrder ?? enquiry?.salesOrder ?? '—'} />
            <DetailRow label="Invoiced" value={formatMoney(money.invoiced)} />
            <DetailRow label="Received" value={formatMoney(money.received)} />
            <DetailRow
              label="Balance due"
              value={formatMoney(money.balanceDue)}
              tone={money.balanceDue > 0 ? COLORS.warn : COLORS.success}
            />
          </Section>

          <Section title="Contact">
            <View style={s.contactRow}>
              <View style={s.contactBody}>
                <Text style={s.contactName}>{event.contact ?? 'No contact added'}</Text>
                <Text style={s.contactPhone}>{event.contactPhone ?? 'No phone number'}</Text>
              </View>
              {event.contactPhone ? (
                <Pressable
                  onPress={() => {
                    void Linking.openURL(`tel:${event.contactPhone}`).catch(() => {});
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${event.contactPhone}`}
                  style={({ pressed }) => [s.callBtn, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name="call-outline" size={20} color={COLORS.text} />
                </Pressable>
              ) : null}
            </View>
            <DetailRow
              label="Max casuals"
              value={event.maxCasuals > 0 ? String(event.maxCasuals) : '—'}
            />
            <DetailRow label="Max days" value={event.maxDays > 0 ? String(event.maxDays) : '—'} />
          </Section>

          <Section title="Cost breakdown">
            <View style={s.revenueRow}>
              <Text style={s.revenueLabel}>Revenue</Text>
              <Text style={s.revenueValue}>{formatMoney(money.revenue)}</Text>
            </View>
            {detail.costLines.map((line) => (
              <View key={line.key} style={s.costRow}>
                <View style={s.costTop}>
                  <Text style={s.costLabel}>{line.label}</Text>
                  <Text style={s.costAmount}>{formatMoney(line.amount)}</Text>
                </View>
                <ProgressBar value={line.share} tone="accent" height={5} />
              </View>
            ))}
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Total costs</Text>
              <Text style={s.totalValue}>{formatMoney(money.totalCosts)}</Text>
            </View>
          </Section>

          <Section title={`Crew (${detail.crew.length})`}>
            {detail.crew.length === 0 ? (
              <Text style={s.emptyText}>No crew has been added to this event.</Text>
            ) : (
              detail.crew.map((member) => (
                <View key={member.employee} style={s.personRow}>
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{initials(member.name)}</Text>
                  </View>
                  <View style={s.personBody}>
                    <Text style={s.personName} numberOfLines={1}>{member.name}</Text>
                    <Text style={s.personMeta} numberOfLines={1}>
                      {member.role} / {formatDays(member.days)} / {member.presentDays} present
                      {member.absentDays > 0 ? ` / ${member.absentDays} absent` : ''}
                    </Text>
                  </View>
                  <Text style={s.personAmount}>{formatMoney(member.amount)}</Text>
                </View>
              ))
            )}
          </Section>

          <Section title={`Claims (${detail.claims.length})`}>
            {detail.claims.length === 0 ? (
              <Text style={s.emptyText}>No expense claims filed against this event.</Text>
            ) : (
              detail.claims.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    router.push({
                      pathname: '/claim/[id]',
                      params: { id: item.id, event: event.id },
                    })
                  }
                  style={({ pressed }) => [s.claimRow, pressed && { opacity: 0.8 }]}
                >
                  <View style={s.personBody}>
                    <Text style={s.personName} numberOfLines={1}>{item.employeeName}</Text>
                    <Text style={s.personMeta}>
                      {formatDateShort(item.date)} / {formatMoney(item.claimed)}
                    </Text>
                  </View>
                  <StatusChip label={item.status} tone={item.statusTone} dot={false} />
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                </Pressable>
              ))
            )}
          </Section>

          {event.costCenter || event.company ? (
            <Section title="Reference">
              <DetailRow label="Cost centre" value={event.costCenter ?? '—'} />
              <DetailRow label="Company" value={event.company ?? '—'} />
            </Section>
          ) : null}

          <DetailNote>
            The enquiry trail links the original brief to the event, sales order, invoice and
            receipts. Quoting and ordering stay in ERPNext.
          </DetailNote>
        </>
      ) : null}
    </Screen>
  );
}

function LinkedEnquiry({
  enquiry,
  enquiryId,
  failed,
}: {
  enquiry: EnquirySummary | null;
  enquiryId: string;
  failed: boolean;
}) {
  if (!enquiry) {
    return (
      <Pressable
        onPress={() => router.push({ pathname: '/enquiry/[id]', params: { id: enquiryId } })}
        accessibilityRole="button"
        accessibilityLabel="Open linked enquiry"
        style={({ pressed }) => [s.enquiryFallback, pressed && { opacity: 0.8 }]}
      >
        <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} />
        <Text style={s.enquiryFallbackText} numberOfLines={1}>
          {failed ? 'Linked enquiry could not load' : 'Linked enquiry'} · {enquiryId}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/enquiry/[id]', params: { id: enquiry.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Open linked enquiry ${enquiry.title}`}
      style={({ pressed }) => [s.enquiryCard, pressed && { opacity: 0.86 }]}
    >
      <View style={s.enquiryTop}>
        <Text style={s.enquiryKicker}>Linked enquiry</Text>
        <StatusChip label={enquiry.status} tone={enquiry.statusTone} dot={false} />
      </View>
      <Text style={s.enquiryTitle} numberOfLines={2}>{enquiry.title}</Text>
      <Text style={s.enquiryMeta} numberOfLines={1}>
        {enquiry.dateLabel} · {formatMoney(enquiry.estimatedValue)} estimate
      </Text>
      <View style={s.enquiryDocs}>
        {enquiry.quotation ? (
          <Text style={s.enquiryDoc} numberOfLines={1}>Quote {enquiry.quotation}</Text>
        ) : null}
        {enquiry.salesOrder ? (
          <Text style={s.enquiryDoc} numberOfLines={1}>Order {enquiry.salesOrder}</Text>
        ) : null}
        {enquiry.project ? (
          <Text style={s.enquiryDoc} numberOfLines={1}>Project {enquiry.project}</Text>
        ) : null}
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={COLORS.textMuted}
        style={s.enquiryChevron}
      />
    </Pressable>
  );
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.metric}>
      <Text style={s.metricLabel}>{label}</Text>
      <Text style={s.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  summaryLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  summaryValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  summaryValue: {
    flexShrink: 1,
    fontFamily: fontFamily.extraBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.9,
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
  enquiryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  enquiryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  enquiryKicker: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  enquiryTitle: {
    fontFamily: fontFamily.extraBold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.2,
    color: COLORS.text,
    marginTop: spacing.sm,
  },
  enquiryMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  enquiryDocs: {
    gap: 3,
    marginTop: spacing.md,
    paddingRight: spacing.lg,
  },
  enquiryDoc: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  enquiryChevron: { position: 'absolute', right: spacing.md, bottom: spacing.lg },
  enquiryFallback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  enquiryFallbackText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  contactBody: { flex: 1 },
  contactName: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    color: COLORS.text,
  },
  contactPhone: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  callBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revenueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  revenueLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  revenueValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 22,
    color: COLORS.text,
  },
  costRow: { marginTop: spacing.md },
  costTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  costLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  costAmount: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.text,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.md,
    marginTop: spacing.lg,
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
  emptyText: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    paddingVertical: spacing.sm,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    color: COLORS.onPrimaryContainer,
  },
  personBody: { flex: 1 },
  personName: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  personMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  personAmount: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: COLORS.text,
  },
  claimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
});
