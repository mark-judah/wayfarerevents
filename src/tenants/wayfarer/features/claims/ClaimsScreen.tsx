import { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { COLORS, fontFamily, fontSize, radius, spacing } from '@/src/core/theme';
import { formatCompactMoney, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';
import { StatusChip } from '../shared/StatusChip';
import { SettingsButton } from '../shared/HeaderIconButton';
import {
  ListCard,
  ListFooter,
  ListLink,
  ListMeta,
  ListStat,
  ListTitle,
  ListTop,
} from '../shared/List';

export function ClaimsScreen({ back = false }: { back?: boolean } = {}) {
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
      title={back ? 'Claims book' : 'Claims'}
      back={back}
      headerRight={back ? undefined : <SettingsButton />}
      subtitle={back ? undefined : `${withClaims.length} ${withClaims.length === 1 ? 'event' : 'events'} with claims`}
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
        withClaims.map((event) => (
          <ListCard
            key={event.id}
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
            accessibilityLabel={`Open claims for ${event.name}`}
          >
            <ListTop
              left={
                <StatusChip
                  label={event.live ? 'Live' : event.status}
                  tone={event.live ? 'live' : event.statusTone}
                  dot={false}
                />
              }
              right={<Text style={s.date}>{event.dateRange}</Text>}
            />
            <ListTitle>{event.name}</ListTitle>
            <ListMeta>{event.customer} · {event.venue}</ListMeta>
            <ListFooter>
              <ListStat label="Claims filed" value={formatMoney(event.claimTotal)} />
              <ListLink label="Open event" />
            </ListFooter>
          </ListCard>
        ))
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  summary: {
    backgroundColor: COLORS.ink,
    borderRadius: radius.xl,
    padding: 20,
    marginBottom: spacing.md,
  },
  summaryLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.heroMuted,
  },
  summaryValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: COLORS.heroText,
    marginTop: 6,
  },
  summarySub: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.heroMuted,
    marginTop: 4,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: spacing.md,
  },
  noteError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.md,
  },
  date: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
