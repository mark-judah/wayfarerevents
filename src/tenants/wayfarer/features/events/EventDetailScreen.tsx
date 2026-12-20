import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { useToast } from '@/src/core/ui/Toast';
import { ProgressBar } from '@/src/core/ui/ProgressBar';
import { MilestoneTracker } from '@/src/core/ui/MilestoneTracker';
import { formatDateShort, todayISO } from '@/src/core/date';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, spacing, borderRadius } from '@/src/core/theme';
import { formatDays, formatMoney, formatPercent } from '@/src/tenants/wayfarer/lib/format';
import { eventMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import { useAuthStore } from '@/src/core/auth/store';
import {
  canCreateEvents,
  canViewCasuals,
  canViewEnquiries,
  resolveRole,
} from '@/src/tenants/wayfarer/navigation';
import { fetchEnquiryDetail } from '@/src/tenants/wayfarer/api/enquiries-api';
import { mapEnquiryDetail, type EnquirySummary } from '@/src/tenants/wayfarer/lib/enquiry-mappers';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { updateEventCrew } from '@/src/tenants/wayfarer/api/people-api';
import { StatusChip } from '../shared/StatusChip';
import { EmploymentChip, TeamLeaderChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';
import { DetailNote, DetailRow, Section, SummaryCard } from '../shared/Detail';
import { StickyDetailScreen } from '../shared/StickyDetailScreen';

export function EventDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;

  const detail = useEventDetailStore((s) => s.detail);
  const loading = useEventDetailStore((s) => s.loading);
  const error = useEventDetailStore((s) => s.error);
  const load = useEventDetailStore((s) => s.load);
  const refresh = useEventDetailStore((s) => s.refresh);
  const role = resolveRole(useAuthStore((s) => s.roles));
  const toast = useToast();
  const [leaderBusy, setLeaderBusy] = useState<string | null>(null);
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
    if (!enquiryId || !canViewEnquiries(role)) return;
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
  }, [enquiryId, role]);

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
  const progress =
    event && money
      ? eventMilestones({
          status: event.status,
          live: event.live,
          startDate: event.startDate,
          endDate: event.endDate,
          enquiry: event.enquiry,
          quotation: enquiry?.quotation,
          salesOrder: event.salesOrder ?? enquiry?.salesOrder,
          orderValue: money.orderValue,
          invoiced: money.invoiced,
          received: money.received,
          balanceDue: money.balanceDue,
        })
      : null;

  const assignLeader = async (employee: string, name: string) => {
    setLeaderBusy(employee);
    try {
      await updateEventCrew({
        eventId: event?.id ?? id,
        employeeId: employee,
        isTeamLeader: true,
      });
      toast.showSuccess(`${name} is now team leader for this event.`);
      await refresh();
    } catch (err) {
      toast.showError(mapAxiosError(err).message);
    } finally {
      setLeaderBusy(null);
    }
  };

  if (!detail || !event || !money) {
    return (
      <Screen
        title="Event"
        back
        loading={loading && !detail}
        error={!detail ? error : null}
        onRetry={retry}
        onRefresh={refresh}
      >
        <View />
      </Screen>
    );
  }

  const locationText =
    [event.venue, event.guests != null ? `${event.guests} guests` : null]
      .filter(Boolean)
      .join(' · ') || 'Location not set';


  return (
    <StickyDetailScreen
      genericTitle="Event"
      heading={event.name}
      status={{
        label: event.live ? 'Live' : event.status,
        tone: event.live ? 'live' : event.statusTone,
      }}
      meta={[
        { icon: 'calendar-outline', text: event.dateRange },
        { icon: 'location-outline', text: locationText },
      ]}
      rightAction={
        canCreateEvents(role) ? (
          <Button
            label="Edit"
            size="sm"
            variant="ghost"
            onPress={() =>
              router.push({ pathname: '/event/edit', params: { id: event.id } })
            }
          />
        ) : undefined
      }
      onRefresh={refresh}
    >
      <>
            <SummaryCard style={s.profitCard}>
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

            {progress ? (
              <MilestoneTracker steps={progress.steps} style={{ marginBottom: spacing.md }} />
            ) : null}

            {enquiryId && canViewEnquiries(role) ? (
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

            <Section
              title={`Team (${detail.crew.length})`}
              action={
                canViewCasuals(role) ? (
                  <Button
                    label="Assign crew"
                    iconLeft="person-add-outline"
                    size="sm"
                    onPress={() =>
                      router.push({ pathname: '/crew/add', params: { event: event.id } })
                    }
                  />
                ) : undefined
              }
            >
              {canViewCasuals(role) ? (
                <View style={s.teamActions}>
                  <Button
                    label="Register new"
                    size="sm"
                    variant="outline"
                    iconLeft="person-add-outline"
                    onPress={() =>
                      router.push({ pathname: '/crew/edit', params: { event: event.id } })
                    }
                    style={s.teamAction}
                  />
                  <Button
                    label="Take attendance"
                    size="sm"
                    variant="outline"
                    iconLeft="checkmark-done-outline"
                    onPress={() =>
                      router.push({
                        pathname: '/attendance/[id]',
                        params: { id: event.id, date: todayISO() },
                      })
                    }
                    style={s.teamAction}
                  />
                  <Button
                    label="Team & payroll"
                    size="sm"
                    variant="outline"
                    iconLeft="people-outline"
                    onPress={() =>
                      router.push({ pathname: '/team/[id]', params: { id: event.id } })
                    }
                    style={s.teamAction}
                  />
                </View>
              ) : null}
              {detail.crew.length === 0 ? (
                <Text style={s.emptyText}>
                  No one is on this event team yet. Assign crew or register someone new to get
                  started.
                </Text>
              ) : (
                detail.crew.map((member) => (
                  <View key={member.employee} style={s.personBlock}>
                    <View style={s.personRow}>
                      <PersonPhoto photo={member.photo} name={member.name} size={36} />
                      <View style={s.personBody}>
                        <View style={s.personNameRow}>
                          <Text style={s.personName} numberOfLines={1}>{member.name}</Text>
                          <EmploymentChip employmentType={member.employmentType} />
                          {member.isTeamLeader ? <TeamLeaderChip /> : null}
                        </View>
                        <Text style={s.personMeta} numberOfLines={1}>
                          {[
                            member.role,
                            formatDays(member.days),
                            `${member.presentDays} present`,
                            member.absentDays > 0 ? `${member.absentDays} absent` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                      <Text style={s.personAmount}>{formatMoney(member.amount)}</Text>
                    </View>
                    {canViewCasuals(role) && !member.isTeamLeader ? (
                      <View style={s.personActionRow}>
                        <Button
                          label="Make team leader"
                          iconLeft="ribbon-outline"
                          size="sm"
                          variant="outline"
                          loading={leaderBusy === member.employee}
                          disabled={leaderBusy != null}
                          onPress={() => void assignLeader(member.employee, member.name)}
                        />
                      </View>
                    ) : null}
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
              receipts. Quotes, orders, invoices and receipts are managed from Finance.
            </DetailNote>
      </>
    </StickyDetailScreen>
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
  profitCard: {
    marginBottom: 24,
    paddingTop: 20,
  },
  summaryLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  summaryValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 3,
  },
  summaryValue: {
    flexShrink: 1,
    fontFamily: fontFamily.extraBold,
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  summaryDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginTop: 14,
    marginBottom: 16,
  },
  metricRow: { flexDirection: 'row', gap: spacing.md },
  metric: { flex: 1 },
  metricLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  metricValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.ink,
    marginTop: 4,
  },
  enquiryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  enquiryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  enquiryKicker: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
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
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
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
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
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
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  revenueValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 20,
    lineHeight: 26,
    color: COLORS.ink,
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
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.ink,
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
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.ink,
  },
  emptyText: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    paddingVertical: spacing.sm,
  },
  teamActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  teamAction: { flexGrow: 1 },
  personBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    paddingVertical: 4,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
  },
  personActionRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingBottom: 8 },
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
  personNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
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
