import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { COLORS, fontFamily } from '@/src/core/theme';
import { formatCompactMoney, formatPercent } from '@/src/tenants/wayfarer/lib/format';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import { StatusChip } from '../shared/StatusChip';
import {
  ListCard,
  ListFooter,
  ListMeta,
  ListStat,
  ListTitle,
  ListTop,
  ListTrail,
} from '../shared/List';

export function EventCard({ event }: { event: EventSummary }) {
  const open = () => {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  };

  return (
    <ListCard onPress={open} accessibilityLabel={`Open ${event.name}`}>
      <ListTop
        left={
          <StatusChip
            label={event.live ? 'Live' : event.status}
            tone={event.live ? 'live' : event.statusTone}
            dot={false}
          />
        }
        right={
          event.eventType ? (
            <Text style={s.type} numberOfLines={1}>{event.eventType}</Text>
          ) : undefined
        }
      />

      <ListTitle>{event.name}</ListTitle>
      <ListMeta>{event.dateRange} · {event.venue}</ListMeta>

      {event.enquiry || event.salesOrder ? (
        <ListTrail>
          {event.enquiry ? `Enquiry ${event.enquiry}` : 'Event'}
          {event.salesOrder ? ` → Order ${event.salesOrder}` : ''}
        </ListTrail>
      ) : null}

      <ListFooter>
        <ListStat label="Order" value={formatCompactMoney(event.orderValue)} />
        <ListStat
          label="Profit"
          value={`${formatCompactMoney(event.profit)} · ${formatPercent(event.margin)}`}
          tone={event.profit >= 0 ? COLORS.success : COLORS.danger}
          align="right"
        />
      </ListFooter>
    </ListCard>
  );
}

const s = StyleSheet.create({
  type: {
    flexShrink: 1,
    fontFamily: fontFamily.medium,
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.textMuted,
    textAlign: 'right',
  },
});
