import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { EmptyState } from '@/src/core/ui/EmptyState';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatCompactMoney, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';
import { StatusChip } from '../shared/StatusChip';

export function ClaimsScreen() {
  // Claims span every event, not whichever status the Events tab is filtered to.
  const items = usePortfolioStore((s) => s.items);
  const loading = usePortfolioStore((s) => s.loading);
  const error = usePortfolioStore((s) => s.error);
  const load = usePortfolioStore((s) => s.load);
  const refresh = usePortfolioStore((s) => s.refresh);
  const partial = usePortfolioStore((s) => s.hasMore);

  // Claims totals change on the event screens; reload them whenever this tab
  // regains focus instead of waiting for a manual refresh.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const withClaims = useMemo(() => items.filter((event) => event.claimTotal > 0), [items]);
  const total = withClaims.reduce((sum, event) => sum + event.claimTotal, 0);

  return (
    <Screen
      title="Claims"
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      onRefresh={refresh}
    >
      <View style={s.summary}>
        <Text style={s.summaryLabel}>Claims filed</Text>
        <Text style={s.summaryValue}>{formatCompactMoney(total)}</Text>
        <Text style={s.summarySub}>
          across {withClaims.length} {withClaims.length === 1 ? 'event' : 'events'}
        </Text>
      </View>

      <Text style={s.note}>
        Claims are filed against an event. Open an event to see its claim lines.
      </Text>
      {error && items.length > 0 ? (
        <Text style={s.noteError}>{error}</Text>
      ) : null}
      {partial ? (
        <Text style={s.note}>Totals cover the most recent loaded events.</Text>
      ) : null}

      {withClaims.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No claims"
          body="No claims have been filed against an event yet."
        />
      ) : (
        <Card title="Events with claims">
          {withClaims.map((event) => (
            <Pressable
              key={event.id}
              onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
              android_ripple={{ color: COLORS.primaryContainer }}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
            >
              <View style={s.rowTop}>
                <StatusChip
                  label={event.live ? 'Live' : event.status}
                  tone={event.live ? 'live' : event.statusTone}
                />
                <Text style={s.rowDate}>{event.dateRange}</Text>
              </View>
              <Text style={s.rowName} numberOfLines={2}>{event.name}</Text>
              <View style={s.rowBottom}>
                <Text style={s.rowAmount}>{formatMoney(event.claimTotal)}</Text>
                <View style={s.rowLink}>
                  <Text style={s.rowLinkText}>Open event</Text>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
                </View>
              </View>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  summary: {
    backgroundColor: COLORS.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  summaryLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.heroAccent,
  },
  summaryValue: {
    fontFamily: fontFamily.serif,
    fontSize: 32,
    lineHeight: 40,
    color: COLORS.heroText,
    marginTop: spacing.xs,
  },
  summarySub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.heroMuted,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  noteError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.md,
  },
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    paddingVertical: spacing.md,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowDate: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  rowName: {
    fontFamily: fontFamily.serifBold,
    fontSize: 18,
    lineHeight: 24,
    color: COLORS.text,
    marginTop: 4,
  },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  rowAmount: { fontFamily: fontFamily.serif, fontSize: 18, color: COLORS.text },
  rowLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  rowLinkText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.primary,
  },
});
