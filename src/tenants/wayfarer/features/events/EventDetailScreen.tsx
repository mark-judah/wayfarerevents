import { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { ProgressBar } from '@/src/core/ui/ProgressBar';
import { Button } from '@/src/core/ui/Button';
import { IconButton } from '@/src/core/ui/IconButton';
import { formatDateShort } from '@/src/core/date';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatDays, formatMoney, formatPercent, initials } from '@/src/tenants/wayfarer/lib/format';
import { useAuthStore } from '@/src/core/auth/store';
import { canCreateEvents, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { StatusChip } from '../shared/StatusChip';

function MoneyRow({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: string;
}) {
  return (
    <View style={s.moneyRow}>
      <Text style={[s.moneyLabel, strong && s.moneyLabelStrong]}>{label}</Text>
      <Text style={[s.moneyValue, strong && s.moneyValueStrong, tone ? { color: tone } : null]}>
        {value}
      </Text>
    </View>
  );
}

export function EventDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;

  const detail = useEventDetailStore((s) => s.detail);
  const loading = useEventDetailStore((s) => s.loading);
  const error = useEventDetailStore((s) => s.error);
  const load = useEventDetailStore((s) => s.load);
  const refresh = useEventDetailStore((s) => s.refresh);
  const role = resolveRole(useAuthStore((s) => s.roles));

  // The event can change on the edit screen; reload it when it comes back into
  // focus so the detail and claim totals are current.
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
      {detail ? (
        <>
          <View style={s.hero}>
            <View style={s.heroTop}>
              <StatusChip
                label={detail.event.live ? 'Live' : detail.event.status}
                tone={detail.event.live ? 'live' : detail.event.statusTone}
                inverse
              />
              {detail.event.eventType ? (
                <Text style={s.heroType}>{detail.event.eventType}</Text>
              ) : null}
            </View>
            <Text style={s.heroName}>{detail.event.name}</Text>
            <Text style={s.heroCustomer}>{detail.event.customer}</Text>
            <View style={s.heroMetaRow}>
              <Ionicons name="calendar-outline" size={18} color={COLORS.heroMuted} />
              <Text style={s.heroMeta}>{detail.event.dateRange}</Text>
            </View>
            <View style={s.heroMetaRow}>
              <Ionicons name="location-outline" size={18} color={COLORS.heroMuted} />
              <Text style={s.heroMeta} numberOfLines={1}>{detail.event.venue}</Text>
              {detail.event.guests != null ? (
                <>
                  <Text style={s.heroDot}>·</Text>
                  <Ionicons name="people-outline" size={18} color={COLORS.heroMuted} />
                  <Text style={s.heroMeta}>{detail.event.guests} guests</Text>
                </>
              ) : null}
            </View>
          </View>

          <Card title="Event contact">
            {detail.event.contact ? (
              <Text style={s.contactName}>{detail.event.contact}</Text>
            ) : null}
            {detail.event.contactPhone ? (
              <Button
                label={`Call ${detail.event.contactPhone}`}
                variant="outline"
                iconLeft="call-outline"
                onPress={() => {
                  void Linking.openURL(`tel:${detail.event.contactPhone}`).catch(() => {});
                }}
                style={s.callButton}
              />
            ) : (
              <Text style={s.emptyText}>No contact phone has been added.</Text>
            )}
            <View style={s.limitRow}>
              <Text style={s.limitText}>
                Max casuals: {detail.event.maxCasuals > 0 ? detail.event.maxCasuals : '—'}
              </Text>
              <Text style={s.limitText}>
                Max days: {detail.event.maxDays > 0 ? detail.event.maxDays : '—'}
              </Text>
            </View>
          </Card>

          <Card title="Profit & loss">
            <View style={s.revenueRow}>
              <Text style={s.revenueLabel}>Revenue</Text>
              <Text style={s.revenueValue}>{formatMoney(detail.money.revenue)}</Text>
            </View>
            {detail.costLines.map((line) => (
              <View key={line.key} style={s.costRow}>
                <View style={s.costTop}>
                  <Text style={s.costLabel}>{line.label}</Text>
                  <Text style={s.costAmount}>{formatMoney(line.amount)}</Text>
                </View>
                <ProgressBar value={line.share} tone="accent" height={6} />
              </View>
            ))}
            <View style={s.divider} />
            <View style={s.profitRow}>
              <Text style={s.profitLabel}>Profit</Text>
              <View style={s.profitRight}>
                <Text
                  style={[
                    s.profitValue,
                    { color: detail.money.profit >= 0 ? COLORS.success : COLORS.danger },
                  ]}
                >
                  {formatMoney(detail.money.profit)}
                </Text>
                <StatusChip
                  label={formatPercent(detail.money.margin)}
                  tone={detail.money.profit >= 0 ? 'success' : 'danger'}
                  dot={false}
                />
              </View>
            </View>
          </Card>

          <Card title="Collections">
            <MoneyRow label="Order value" value={formatMoney(detail.money.orderValue)} />
            <MoneyRow label="Invoiced" value={formatMoney(detail.money.invoiced)} />
            <MoneyRow label="Received" value={formatMoney(detail.money.received)} />
            <View style={s.divider} />
            <MoneyRow
              label="Balance due"
              value={formatMoney(detail.money.balanceDue)}
              strong
              tone={detail.money.balanceDue > 0 ? COLORS.warn : COLORS.success}
            />
          </Card>

          <Card title={`Crew (${detail.crew.length})`}>
            {detail.crew.length === 0 ? (
              <Text style={s.emptyText}>No crew has been added to this event.</Text>
            ) : (
              detail.crew.map((member, index) => (
                <View key={member.employee} style={[s.crewRow, index > 0 && s.rowDivider]}>
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{initials(member.name)}</Text>
                  </View>
                  <View style={s.crewBody}>
                    <Text style={s.crewName} numberOfLines={1}>{member.name}</Text>
                    <Text style={s.crewMeta} numberOfLines={1}>
                      {member.role} / {formatDays(member.days)} / {member.presentDays} present
                      {member.absentDays > 0 ? ` / ${member.absentDays} absent` : ''}
                    </Text>
                  </View>
                  <Text style={s.crewAmount}>{formatMoney(member.amount)}</Text>
                </View>
              ))
            )}
          </Card>

          <Card title={`Claims (${detail.claims.length})`}>
            {detail.claims.length === 0 ? (
              <Text style={s.emptyText}>No expense claims filed against this event.</Text>
            ) : (
              detail.claims.map((item, index) => (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    router.push({
                      pathname: '/claim/[id]',
                      params: { id: item.id, event: detail.event.id },
                    })
                  }
                  style={({ pressed }) => [
                    s.claimRow,
                    index > 0 && s.rowDivider,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={s.crewBody}>
                    <Text style={s.crewName} numberOfLines={1}>{item.employeeName}</Text>
                    <Text style={s.crewMeta}>
                      {formatDateShort(item.date)} / {formatMoney(item.claimed)}
                    </Text>
                  </View>
                  <StatusChip label={item.status} tone={item.statusTone} />
                  <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
                </Pressable>
              ))
            )}
          </Card>

          {detail.event.enquiry || detail.event.salesOrder || detail.event.costCenter ? (
            <Card title="Reference">
              <DialogList>
                <DialogRow label="Enquiry" value={detail.event.enquiry ?? undefined} />
                <DialogRow label="Sales order" value={detail.event.salesOrder ?? undefined} />
                <DialogRow label="Cost centre" value={detail.event.costCenter ?? undefined} />
                <DialogRow label="Company" value={detail.event.company ?? undefined} />
              </DialogList>
            </Card>
          ) : null}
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
  heroType: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.heroAccent,
  },
  heroName: {
    fontFamily: fontFamily.serifBold,
    fontSize: 22,
    lineHeight: 28,
    color: COLORS.heroText,
    marginTop: spacing.md,
  },
  heroCustomer: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    color: COLORS.heroMuted,
    marginBottom: spacing.md,
  },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  heroMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.heroMuted, flexShrink: 1 },
  heroDot: { color: COLORS.heroMuted, marginHorizontal: 3 },
  revenueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  revenueLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.textMuted,
  },
  revenueValue: {
    fontFamily: fontFamily.serif,
    fontSize: 26,
    color: COLORS.text,
  },
  costRow: { marginBottom: spacing.md },
  costTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  costLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.textSecondary },
  costAmount: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginVertical: spacing.sm,
  },
  profitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  profitLabel: { fontFamily: fontFamily.medium, fontSize: fontSize.md, color: COLORS.text },
  profitRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  profitValue: { fontFamily: fontFamily.serif, fontSize: 20 },
  moneyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  moneyLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.textMuted },
  moneyLabelStrong: { fontFamily: fontFamily.bold, color: COLORS.text },
  moneyValue: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  moneyValueStrong: { fontFamily: fontFamily.serifBold, fontSize: fontSize.md },
  emptyText: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    paddingVertical: spacing.sm,
  },
  contactName: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: COLORS.text,
    marginBottom: spacing.sm,
  },
  callButton: { alignSelf: 'flex-start', marginBottom: spacing.md },
  limitRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.md,
  },
  limitText: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  crewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.onPrimaryContainer,
  },
  crewBody: { flex: 1 },
  crewName: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  crewMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  crewAmount: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  claimRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
});
