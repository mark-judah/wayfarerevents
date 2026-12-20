import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COLORS, fontFamily } from '@/src/core/theme';
import { MilestoneStrip } from '@/src/core/ui/MilestoneTracker';
import { formatMoney, formatPercent } from '@/src/tenants/wayfarer/lib/format';
import { eventMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import { StatusChip } from '../shared/StatusChip';

/** Event list card from the Events design. */
export function EventCard({ event }: { event: EventSummary }) {
  const progress = eventMilestones({
    status: event.status,
    live: event.live,
    startDate: event.startDate,
    endDate: event.endDate,
    enquiry: event.enquiry,
    salesOrder: event.salesOrder,
    orderValue: event.orderValue,
    invoiced: event.invoiced,
    received: event.received,
    balanceDue: event.balanceDue,
  });
  const open = () => {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  };

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`Open ${event.name}`}
      style={({ pressed }) => [s.card, pressed ? { opacity: 0.85 } : null]}
    >
      <View style={s.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}>
            {event.name}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {event.dateRange}
            {event.venue ? ` · ${event.venue}` : ''}
          </Text>
        </View>
        <StatusChip
          label={event.live ? 'Live' : event.status}
          tone={event.live ? 'live' : event.statusTone}
          dot={false}
        />
      </View>

      <View style={s.progressBox}>
        <MilestoneStrip steps={progress.steps} caption={progress.caption} />
      </View>

      <View style={s.bottomRow}>
        <Text style={s.bottomMeta} numberOfLines={1}>
          {event.crewCount} crew · {formatPercent(event.margin)} margin
        </Text>
        <View style={s.amountPill}>
          <Text style={s.amountText} numberOfLines={1}>
            {formatMoney(event.orderValue)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  title: {
    flexShrink: 1,
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 22,
    color: COLORS.text,
  },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  progressBox: {
    backgroundColor: COLORS.soft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 13,
  },
  bottomMeta: {
    flex: 1,
    fontFamily: fontFamily.mono,
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  amountPill: {
    backgroundColor: COLORS.successContainer,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  amountText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 13,
    lineHeight: 17,
    color: COLORS.forest,
  },
});
