import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COLORS, fontFamily, radius } from '@/src/core/theme';
import { formatMoney, formatPercent } from '@/src/tenants/wayfarer/lib/format';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import { StatusChip } from '../shared/StatusChip';

/** Unified interactive event card: soft tonal container with a white fact strip. */
export function EventCard({ event }: { event: EventSummary }) {
  const open = () => {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  };

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`Open ${event.name}`}
      style={({ pressed }) => [s.card, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
    >
      <View style={s.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={s.titleRow}>
            <Text style={s.title} numberOfLines={1}>
              {event.name}
            </Text>
            <StatusChip
              label={event.live ? 'Live' : event.status}
              tone={event.live ? 'live' : event.statusTone}
              dot={event.live}
            />
          </View>
          <Text style={s.meta} numberOfLines={1}>
            {event.dateRange}
            {event.venue ? ` · ${event.venue}` : ''}
          </Text>
        </View>
      </View>

      <View style={s.strip}>
        <Text style={s.stripLeft} numberOfLines={1}>
          {event.crewCount} crew · {formatPercent(event.margin)} margin
        </Text>
        <Text style={s.stripValue} numberOfLines={1}>
          {formatMoney(event.orderValue)}
        </Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: COLORS.soft,
    borderRadius: radius.xl,
    padding: 16,
    marginBottom: 12,
    gap: 10,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: {
    flexShrink: 1,
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.ink,
  },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  strip: {
    backgroundColor: COLORS.surface,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stripLeft: {
    flex: 1,
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  stripValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
  },
});
