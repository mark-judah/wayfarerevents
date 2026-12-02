import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatCompactMoney, formatPercent } from '@/src/tenants/wayfarer/lib/format';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import { StatusChip } from '../shared/StatusChip';

export function EventCard({ event }: { event: EventSummary }) {
  const open = () => {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  };

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`Open ${event.name}`}
      android_ripple={{ color: COLORS.surfaceVariant }}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.92 }]}
    >
      <View style={s.topRow}>
        <StatusChip
          label={event.live ? 'Live' : event.status}
          tone={event.live ? 'live' : event.statusTone}
        />
        {event.eventType ? <Text style={s.type}>{event.eventType}</Text> : <View />}
      </View>

      <Text style={s.name} numberOfLines={2}>{event.name}</Text>

      <View style={s.metaRow}>
        <Text style={s.meta} numberOfLines={1}>{event.dateRange}</Text>
        <Text style={s.metaDot}>/</Text>
        <Ionicons name="location-outline" size={18} color={COLORS.textMuted} />
        <Text style={s.meta} numberOfLines={1}>{event.venue}</Text>
      </View>

      <View style={s.moneyRow}>
        <View style={s.col}>
          <Text style={s.moneyLabel}>Order</Text>
          <Text style={s.money}>{formatCompactMoney(event.orderValue)}</Text>
        </View>
        <View style={s.colEnd}>
          <Text style={s.moneyLabel}>Profit</Text>
          <View style={s.profitLine}>
            <Text style={[s.money, { color: event.profit >= 0 ? COLORS.success : COLORS.danger }]}>
              {formatCompactMoney(event.profit)}
            </Text>
            <Text style={s.margin}>{formatPercent(event.margin)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} style={s.chevron} />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.divider,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  type: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  name: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
    marginBottom: 4,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: spacing.md },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  metaDot: { color: COLORS.textSecondary, marginHorizontal: 1 },
  moneyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.md,
  },
  col: { flex: 1 },
  colEnd: { flex: 1, alignItems: 'flex-end' },
  moneyLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: 1,
  },
  money: { fontFamily: fontFamily.medium, fontSize: fontSize.md, color: COLORS.text },
  profitLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  margin: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  chevron: { marginLeft: spacing.sm, marginBottom: 2 },
});
