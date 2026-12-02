import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { IconButton } from '@/src/core/ui/IconButton';
import { Skeleton } from '@/src/core/ui/Skeleton';
import { useAuthStore } from '@/src/core/auth/store';
import { displayName } from '@/src/core/auth/helpers';
import { formatDateLong, todayISO } from '@/src/core/date';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatCompactMoney, formatMoney, formatPercent, initials } from '@/src/tenants/wayfarer/lib/format';
import { summariseEvents, type AttentionTone } from '@/src/tenants/wayfarer/lib/summary';
import {
  canViewAttendance,
  canViewCasuals,
  canViewContacts,
  canViewEnquiries,
  canViewEvents,
  canViewSecurity,
  resolveRole,
  ROLE_LABELS,
  tabsForRole,
  type WayfarerRole,
} from '@/src/tenants/wayfarer/navigation';
import { useHomeStatsStore } from '@/src/tenants/wayfarer/state/home-stats-store';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';
import { EventCalendar } from './EventCalendar';
import { DonutChart, MiniProgress, MonthlyBars } from './Charts';
import { eventMix, monthlySeries, revenueChange } from './analytics';

const TONE_COLOR: Record<AttentionTone, string> = {
  danger: COLORS.danger,
  warn: COLORS.warn,
  info: COLORS.info,
};

function canSeeAppStats(role: WayfarerRole): boolean {
  return (
    canViewEnquiries(role) &&
    canViewCasuals(role) &&
    canViewAttendance(role) &&
    canViewSecurity(role)
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function StatTile({
  icon,
  label,
  value,
  sub,
  tint,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  sub: string;
  tint: string;
}) {
  return (
    <View style={s.statTile}>
      <View style={s.statIcon}>
        <Ionicons name={icon} size={19} color={tint} />
      </View>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statSub} numberOfLines={2}>{sub}</Text>
    </View>
  );
}

function OperationCard({
  icon,
  label,
  value,
  sub,
  progress,
  tint,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  sub: string;
  progress: number;
  tint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${label}`}
      android_ripple={{ color: COLORS.primaryContainer }}
      style={({ pressed }) => [s.operationCard, pressed && { opacity: 0.86 }]}
    >
      <View style={s.operationTop}>
        <View style={s.operationIcon}>
          <Ionicons name={icon} size={20} color={tint} />
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
      </View>
      <Text style={s.operationValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.operationLabel}>{label}</Text>
      <Text style={s.operationSub} numberOfLines={2}>{sub}</Text>
      <View style={s.operationProgress}>
        <MiniProgress value={progress} color={tint} />
      </View>
    </Pressable>
  );
}

function MixLegend({
  segments,
}: {
  segments: { key: string; label: string; value: number; color: string }[];
}) {
  return (
    <View style={s.legendList}>
      {segments.map((segment) => (
        <View key={segment.key} style={s.legendRow}>
          <View style={[s.legendDot, { backgroundColor: segment.color }]} />
          <Text style={s.legendLabel}>{segment.label}</Text>
          <Text style={s.legendValue}>{segment.value}</Text>
        </View>
      ))}
    </View>
  );
}

function usePersonName() {
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
  // An account with no real full name should still greet by a person, not an address.
  const source =
    fullName && !fullName.includes('@')
      ? fullName
      : email
        ? email.split('@')[0].replace(/[._-]+/g, ' ')
        : 'there';
  const name = displayName(source);
  return { fullName, email, firstName: name.split(' ')[0] || 'there' };
}

const TAB_DETAIL: Record<string, string> = {
  assignments: 'Events where you are on the crew',
  casuals: 'Casual employees and assignments',
  claims: 'Your expense claims',
  pay: 'Your pay and event work',
  gate: 'Book people and vehicles in',
  overview: 'Today’s security picture',
};

function ProfileButton({ fullName, email }: { fullName: string | null; email: string | null }) {
  return (
    <Pressable
      onPress={() => router.push('/(tabs)/more')}
      hitSlop={4}
      accessibilityLabel="Open profile"
      android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
      style={s.avatarWrap}
    >
      <View style={s.avatar}>
        <Text style={s.avatarText}>{initials(fullName || email)}</Text>
      </View>
    </Pressable>
  );
}

export function WayfarerHomeScreen() {
  const roles = useAuthStore((s) => s.roles);
  const role = resolveRole(roles);
  return canViewEvents(role) ? <EventHomeScreen /> : <FieldHomeScreen role={role} />;
}

function EventHomeScreen() {
  const { fullName, email, firstName } = usePersonName();
  const roles = useAuthStore((s) => s.roles);
  const role = resolveRole(roles);

  // The dashboard reads the whole portfolio, independent of the Events tab filter.
  const items = usePortfolioStore((s) => s.items);
  const loading = usePortfolioStore((s) => s.loading);
  const error = usePortfolioStore((s) => s.error);
  const load = usePortfolioStore((s) => s.load);
  const refresh = usePortfolioStore((s) => s.refresh);
  const partial = usePortfolioStore((s) => s.hasMore);

  const stats = useHomeStatsStore((s) => s.data);
  const statsLoading = useHomeStatsStore((s) => s.loading);
  const statsError = useHomeStatsStore((s) => s.error);
  const loadStats = useHomeStatsStore((s) => s.load);
  const showExtras = canSeeAppStats(role);

  // Events, claim totals and the extra figures change on other screens, so the
  // dashboard reloads them whenever it comes back into focus.
  useFocusEffect(
    useCallback(() => {
      void usePortfolioStore.getState().load();
      const currentRole = resolveRole(useAuthStore.getState().roles);
      if (canSeeAppStats(currentRole)) void useHomeStatsStore.getState().load();
    }, []),
  );

  const refreshAll = async () => {
    await Promise.all([refresh(), showExtras ? loadStats() : Promise.resolve()]);
  };

  const summary = summariseEvents(items);
  const next = summary.upcoming[0];

  const series = useMemo(() => monthlySeries(items), [items]);
  const trend = revenueChange(series);
  const mix = useMemo(
    () => eventMix(items, [COLORS.chart1, COLORS.chart2, COLORS.chart3]),
    [items],
  );
  const totalCrew = useMemo(
    () => items.reduce((sum, event) => sum + event.crewCount, 0),
    [items],
  );

  return (
    <Screen
      title="Wayfarer"
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      onRefresh={refreshAll}
      headerRight={
        <View style={s.headerActions}>
          {canViewContacts(role) ? (
            <IconButton
              icon="people-outline"
              label="Contacts"
              onPress={() => router.push('/contacts')}
            />
          ) : null}
          <ProfileButton fullName={fullName} email={email} />
        </View>
      }
    >
      <Text style={s.greeting}>{greeting()}, {firstName}</Text>
      <Text style={s.date}>{formatDateLong(todayISO())}</Text>
      {error && items.length > 0 ? (
        <Text style={s.inlineError}>{error}</Text>
      ) : null}

      <View style={s.insightCardWrap}>
        <LinearGradient
          colors={['#111A0C', '#1C2B14']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.insightCard}
        >
          <View pointerEvents="none" style={s.insightOrb} />
          <View style={s.insightTop}>
            <View>
              <Text style={s.insightEyebrow}>Business pulse</Text>
              <Text style={s.insightCaption}>{items.length} events in view</Text>
            </View>
            {trend != null ? (
              <View
                style={[
                  s.insightPill,
                  { backgroundColor: trend >= 0 ? 'rgba(10,219,88,0.16)' : 'rgba(244,162,97,0.18)' },
                ]}
              >
                <Ionicons
                  name={trend >= 0 ? 'trending-up' : 'trending-down'}
                  size={14}
                  color={trend >= 0 ? COLORS.lime : COLORS.accent}
                />
                <Text
                  style={[
                    s.insightPillText,
                    { color: trend >= 0 ? COLORS.lime : COLORS.accent },
                  ]}
                >
                  {trend >= 0 ? '+' : ''}{trend}%
                </Text>
              </View>
            ) : (
              <View style={s.insightPill}>
                <Text style={s.insightPillText}>This month</Text>
              </View>
            )}
          </View>

          <Text style={s.insightLabel}>Revenue</Text>
          <Text style={s.insightValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(summary.totalRevenue)}
          </Text>
          <Text style={s.insightCaption}>
            Profit {formatCompactMoney(summary.totalProfit)} · margin {formatPercent(summary.avgMargin)}
          </Text>

          <View style={s.insightMetaRow}>
            <View style={s.insightMeta}>
              <Text style={s.insightMetaLabel}>Open</Text>
              <Text style={s.insightMetaValue}>{summary.openCount}</Text>
            </View>
            <View style={s.insightRule} />
            <View style={s.insightMeta}>
              <Text style={s.insightMetaLabel}>Live</Text>
              <Text style={s.insightMetaValue}>{summary.liveCount}</Text>
            </View>
            <View style={s.insightRule} />
            <View style={s.insightMeta}>
              <Text style={s.insightMetaLabel}>Claims</Text>
              <Text style={s.insightMetaValue}>{formatCompactMoney(summary.totalClaims)}</Text>
            </View>
          </View>

          <MonthlyBars points={series} />
        </LinearGradient>
      </View>

      <View style={s.statGrid}>
        <StatTile
          icon="radio-button-on"
          label="Live now"
          value={String(summary.liveCount)}
          sub={`${summary.openCount} open events`}
          tint={COLORS.primary}
        />
        <StatTile
          icon="people-outline"
          label="Crew"
          value={String(totalCrew)}
          sub="assigned to events"
          tint={COLORS.teal}
        />
        <StatTile
          icon="receipt-outline"
          label="Claims"
          value={formatCompactMoney(summary.totalClaims)}
          sub="filed against events"
          tint={COLORS.accent}
        />
        <StatTile
          icon="alert-circle-outline"
          label="Attention"
          value={String(summary.attention.length)}
          sub={summary.attention.length === 0 ? 'all clear' : 'need a decision'}
          tint={COLORS.chart4}
        />
      </View>

      {next ? (
        <Pressable
          onPress={() => router.push({ pathname: '/event/[id]', params: { id: next.id } })}
          accessibilityRole="button"
          accessibilityLabel={`Open next event ${next.name}`}
          style={({ pressed }) => [s.nextCardWrap, pressed && { opacity: 0.9 }]}
        >
          <LinearGradient
            colors={['#3E6B4A', '#294A33']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.nextCard}
          >
            <View pointerEvents="none" style={s.nextOrbLarge} />
            <View pointerEvents="none" style={s.nextOrbSmall} />
            <View style={s.nextTopRow}>
              <View style={s.nextIcon}>
                <Ionicons name="calendar-outline" size={22} color={COLORS.onPrimary} />
              </View>
              <View style={s.nextArrow}>
                <Ionicons name="arrow-up" size={18} color={COLORS.onPrimary} />
              </View>
            </View>
            <Text style={s.nextLabel}>Next event</Text>
            <Text style={s.nextName} numberOfLines={2}>{next.name}</Text>
            <Text style={s.nextMeta} numberOfLines={1}>
              {next.dateRange} · {next.venue}
            </Text>
          </LinearGradient>
        </Pressable>
      ) : null}

      {showExtras ? (
        <>
          <Text style={s.sectionTitle}>Across the business</Text>
          {statsLoading && !stats ? (
            <View style={s.operationGrid}>
              {[0, 1, 2, 3].map((key) => (
                <View key={key} style={s.operationSkeleton}>
                  <Skeleton width={38} height={38} radius={12} />
                  <Skeleton width="48%" height={22} radius={8} style={{ marginTop: 14 }} />
                  <Skeleton width="76%" height={10} radius={5} style={{ marginTop: 8 }} />
                  <Skeleton width="100%" height={7} radius={4} style={{ marginTop: 14 }} />
                </View>
              ))}
            </View>
          ) : stats ? (
            <View style={s.operationGrid}>
              <OperationCard
                icon="mail-outline"
                label="Enquiries"
                value={String(stats.enquiries.total)}
                sub={`${stats.enquiries.open} open · ${formatCompactMoney(stats.enquiries.estimatedValue)} pipeline`}
                progress={stats.enquiries.total ? stats.enquiries.open / stats.enquiries.total : 0}
                tint={COLORS.primary}
                onPress={() => router.push('/(tabs)/enquiries')}
              />
              <OperationCard
                icon="people-outline"
                label="Casuals"
                value={String(stats.casuals.total)}
                sub={`${stats.casuals.withEvent} on events · ${stats.casuals.withoutEvent} available`}
                progress={stats.casuals.total ? stats.casuals.withEvent / stats.casuals.total : 0}
                tint={COLORS.teal}
                onPress={() => router.push('/(tabs)/casuals')}
              />
              <OperationCard
                icon="checkmark-done-outline"
                label="Attendance"
                value={`${stats.attendance.marked}/${stats.attendance.crewToday}`}
                sub={`${stats.attendance.present} present · ${stats.attendance.half} half · ${stats.attendance.absent} absent`}
                progress={
                  stats.attendance.crewToday
                    ? stats.attendance.marked / stats.attendance.crewToday
                    : 0
                }
                tint={COLORS.accent}
                onPress={() => router.push('/attendance')}
              />
              <OperationCard
                icon="shield-checkmark-outline"
                label="Gate today"
                value={String(stats.gate.total)}
                sub={`${stats.gate.in} in · ${stats.gate.out} out · ${stats.gate.onSite} on site`}
                progress={stats.gate.total ? stats.gate.onSite / stats.gate.total : 0}
                tint={COLORS.chart4}
                onPress={() => router.push('/security')}
              />
            </View>
          ) : statsError ? (
            <Card><Text style={s.statsError}>{statsError}</Text></Card>
          ) : null}
        </>
      ) : null}

      <Text style={s.sectionTitle}>Portfolio</Text>
      <Card>
        <View style={s.mixRow}>
          <DonutChart
            segments={mix}
            centerValue={String(items.length)}
            centerLabel="events"
          />
          <View style={s.mixLegendWrap}>
            <MixLegend segments={mix} />
            <Text style={s.mixHint}>
              {summary.liveCount} live · {summary.openCount} open · {totalCrew} crew
            </Text>
          </View>
        </View>
        {partial ? (
          <Text style={s.partialNote}>Totals cover the most recent loaded events.</Text>
        ) : null}
      </Card>

      <Card
        title="Needs attention"
        action={
          summary.attention.length > 0 ? (
            <View style={s.attentionCount}>
              <Text style={s.attentionCountText}>{summary.attention.length}</Text>
            </View>
          ) : undefined
        }
      >
        {summary.attention.length === 0 ? (
          <View style={s.clearRow}>
            <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
            <Text style={s.clearText}>Nothing needs your attention.</Text>
          </View>
        ) : (
          summary.attention.map((row) => (
            <Pressable
              key={`${row.eventId}-${row.kind}`}
              onPress={() => router.push({ pathname: '/event/[id]', params: { id: row.eventId } })}
              android_ripple={{ color: COLORS.primaryContainer }}
              style={({ pressed }) => [s.attentionRow, pressed && { opacity: 0.85 }]}
            >
              <View style={[s.attentionDot, { backgroundColor: TONE_COLOR[row.tone] }]} />
              <View style={s.attentionBody}>
                <Text style={s.attentionName} numberOfLines={1}>{row.eventName}</Text>
                <Text style={[s.attentionMsg, { color: TONE_COLOR[row.tone] }]}>{row.message}</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={COLORS.textSecondary} />
            </Pressable>
          ))
        )}
      </Card>

      <Card
        title="Calendar"
        action={
          <Pressable
            onPress={() => router.push('/(tabs)/events')}
            hitSlop={8}
            android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
          >
            <Text style={s.link}>All events</Text>
          </Pressable>
        }
      >
        <EventCalendar events={items} />
      </Card>
    </Screen>
  );
}

/** Casual, guard and security-supervisor home: their own work, no event books. */
function FieldHomeScreen({ role }: { role: WayfarerRole }) {
  const { fullName, email, firstName } = usePersonName();
  const actions = tabsForRole(role).filter((tab) => tab.name !== 'home' && tab.name !== 'more');

  return (
    <Screen
      title="Wayfarer"
      headerRight={
        <View style={s.headerActions}>
          {canViewContacts(role) ? (
            <IconButton
              icon="people-outline"
              label="Contacts"
              onPress={() => router.push('/contacts')}
            />
          ) : null}
          <ProfileButton fullName={fullName} email={email} />
        </View>
      }
    >
      <Text style={s.greeting}>{greeting()}, {firstName}</Text>
      <Text style={s.date}>{formatDateLong(todayISO())}</Text>

      <View style={s.hero}>
        <Text style={s.heroLabel}>{ROLE_LABELS[role]}</Text>
        <Text style={s.fieldHeroTitle}>Your work</Text>
        <Text style={s.fieldHeroCaption}>
          Everything for today, without the event books.
        </Text>
      </View>

      <Card title="Open">
        {actions.map((tab) => (
          <Pressable
            key={tab.name}
            onPress={() => router.push(`/(tabs)/${tab.name}`)}
            android_ripple={{ color: COLORS.primaryContainer }}
            style={({ pressed }) => [s.actionRow, pressed && { opacity: 0.85 }]}
          >
            <Ionicons
              name={tab.icon as keyof typeof Ionicons.glyphMap}
              size={24}
              color={COLORS.primary}
            />
            <View style={s.actionBody}>
              <Text style={s.actionLabel}>{tab.label}</Text>
              <Text style={s.actionDetail}>{TAB_DETAIL[tab.name] ?? 'Open'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
          </Pressable>
        ))}
      </Card>

      {canViewAttendance(role) ? (
        <Card title="Attendance">
          <Pressable
            onPress={() => router.push('/attendance')}
            android_ripple={{ color: COLORS.primaryContainer }}
            style={({ pressed }) => [s.actionRow, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="calendar-number-outline" size={24} color={COLORS.primary} />
            <View style={s.actionBody}>
              <Text style={s.actionLabel}>eAttendance</Text>
              <Text style={s.actionDetail}>Mark event crew present, half day or absent</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
          </Pressable>
        </Card>
      ) : null}

      <Text style={s.fieldNote}>Your profile, request log and sign-out are under More.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  avatarWrap: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: COLORS.onPrimary,
  },
  greeting: {
    fontFamily: fontFamily.serifBold,
    fontSize: 24,
    lineHeight: 30,
    color: COLORS.text,
  },
  date: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: spacing.lg,
  },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.sm,
  },
  hero: {
    backgroundColor: COLORS.hero,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  heroLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.heroAccent,
  },
  heroNumber: {
    fontFamily: fontFamily.serif,
    fontSize: 40,
    lineHeight: 46,
    color: COLORS.heroText,
    marginTop: spacing.md,
  },
  heroCaption: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: COLORS.heroMuted,
    marginTop: 2,
  },
  heroRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginVertical: spacing.lg,
  },
  heroFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  heroMeta: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.heroMuted,
  },
  fieldHeroTitle: {
    fontFamily: fontFamily.serifBold,
    fontSize: 24,
    lineHeight: 30,
    color: COLORS.heroText,
    marginTop: spacing.sm,
  },
  fieldHeroCaption: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.heroMuted,
    marginTop: spacing.xs,
  },
  metricsCard: { paddingVertical: spacing.sm },
  metricRow: { flexDirection: 'row', paddingVertical: spacing.sm },
  metric: { flex: 1 },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginHorizontal: spacing.lg,
  },
  metricRule: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.divider },
  metricLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  metricValue: {
    fontFamily: fontFamily.serif,
    fontSize: 22,
    lineHeight: 28,
    color: COLORS.text,
    marginTop: 2,
  },
  metricSub: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  partialNote: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  statsError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginTop: spacing.sm,
  },
  sectionCount: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  appStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  appStatIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appStatBody: { flex: 1 },
  appStatLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: COLORS.text,
  },
  appStatSub: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
    lineHeight: 16,
  },
  appStatValue: {
    fontFamily: fontFamily.serif,
    fontSize: 20,
    color: COLORS.text,
    minWidth: 30,
    textAlign: 'right',
  },
  clearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  clearText: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    paddingVertical: spacing.md,
  },
  attentionDot: { width: 8, height: 8, borderRadius: 4 },
  attentionBody: { flex: 1 },
  attentionName: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: COLORS.text,
  },
  attentionMsg: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    marginTop: 1,
  },
  link: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  actionBody: { flex: 1 },
  actionLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: COLORS.text,
  },
  actionDetail: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  fieldNote: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statTile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 16,
    minHeight: 142,
    ...shadow.sm,
  },
  statIcon: {
    width: 24,
    height: 24,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  statValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 27,
    lineHeight: 32,
    color: COLORS.text,
    letterSpacing: -0.6,
    marginTop: 14,
  },
  statLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statSub: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  operationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  operationCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 16,
    ...shadow.sm,
  },
  operationSkeleton: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 16,
    ...shadow.sm,
  },
  operationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  operationIcon: {
    width: 24,
    height: 24,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  operationLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  operationValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 25,
    lineHeight: 30,
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  operationSub: {
    minHeight: 30,
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textMuted,
  },
  operationProgress: { marginTop: 8 },
  insightCardWrap: {
    borderRadius: 28,
    marginBottom: 20,
    ...shadow.md,
  },
  insightCard: {
    borderRadius: 28,
    padding: 20,
    overflow: 'hidden',
  },
  insightOrb: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    top: -100,
    right: -64,
    backgroundColor: 'rgba(10, 219, 88, 0.08)',
  },
  insightTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  insightEyebrow: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.heroMuted,
  },
  insightCaption: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.heroMuted,
    marginTop: 2,
  },
  insightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  insightPillText: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    color: COLORS.heroText,
  },
  insightLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: COLORS.heroMuted,
    marginTop: 18,
  },
  insightValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -1,
    color: COLORS.heroText,
    marginTop: 2,
  },
  insightMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  insightMeta: { flex: 1 },
  insightMetaLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    color: COLORS.heroMuted,
  },
  insightMetaValue: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: COLORS.heroText,
    marginTop: 2,
  },
  insightRule: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  nextCardWrap: {
    borderRadius: 28,
    marginBottom: 24,
    ...shadow.md,
  },
  nextCard: {
    borderRadius: 28,
    padding: 20,
    minHeight: 168,
    overflow: 'hidden',
  },
  nextTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  nextOrbLarge: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -50,
    top: -80,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  nextOrbSmall: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    right: 36,
    bottom: -56,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  nextIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.68)',
  },
  nextName: {
    fontFamily: fontFamily.extraBold,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
    color: COLORS.onPrimary,
    marginTop: 4,
  },
  nextMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 4,
  },
  nextArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(11, 15, 12, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontFamily: fontFamily.extraBold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 12,
  },
  mixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  mixLegendWrap: { flex: 1 },
  legendList: { gap: 10 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  legendValue: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: COLORS.text,
  },
  mixHint: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textMuted,
    marginTop: 14,
  },
  attentionCount: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.hero,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attentionCountText: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    color: COLORS.onPrimary,
  },
});
