import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { IconButton } from '@/src/core/ui/IconButton';
import { Spinner } from '@/src/core/ui/Spinner';
import { useAuthStore } from '@/src/core/auth/store';
import { displayName } from '@/src/core/auth/helpers';
import { formatDateLong, formatDateShort, todayISO } from '@/src/core/date';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatCompactMoney, formatPercent, initials } from '@/src/tenants/wayfarer/lib/format';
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

function Metric({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: string;
}) {
  return (
    <View style={s.metric}>
      <Text style={s.metricLabel}>{label}</Text>
      <Text
        style={[s.metricValue, tone ? { color: tone } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={s.metricSub} numberOfLines={1}>{sub}</Text>
    </View>
  );
}

function AppStatRow({
  icon,
  label,
  value,
  sub,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: COLORS.surfaceVariant }}
      style={({ pressed }) => [s.appStatRow, pressed && { opacity: 0.85 }]}
    >
      <View style={s.appStatIcon}>
        <Ionicons name={icon} size={24} color={COLORS.primary} />
      </View>
      <View style={s.appStatBody}>
        <Text style={s.appStatLabel}>{label}</Text>
        <Text style={s.appStatSub} numberOfLines={2}>{sub}</Text>
      </View>
      <Text style={s.appStatValue}>{value}</Text>
      <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
    </Pressable>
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

      <View style={s.hero}>
        <Text style={s.heroLabel}>Field desk</Text>
        <Text style={s.heroNumber}>{summary.liveCount}</Text>
        <Text style={s.heroCaption}>
          {summary.liveCount === 1 ? 'event live today' : 'events live today'}
        </Text>
        <View style={s.heroRule} />
        <View style={s.heroFooter}>
          <Text style={s.heroMeta}>{summary.openCount} open</Text>
          <Text style={s.heroMeta}>
            {next ? `Next ${formatDateShort(next.startDate)}` : 'No upcoming events'}
          </Text>
        </View>
      </View>

      <Card style={s.metricsCard}>
        <View style={s.metricRow}>
          <Metric
            label="Revenue"
            value={formatCompactMoney(summary.totalRevenue)}
            sub="all events"
          />
          <View style={s.metricDivider} />
          <Metric
            label="Profit"
            value={formatCompactMoney(summary.totalProfit)}
            sub={`margin ${formatPercent(summary.avgMargin)}`}
            tone={summary.totalProfit >= 0 ? COLORS.success : COLORS.danger}
          />
        </View>
        <View style={s.metricRule} />
        <View style={s.metricRow}>
          <Metric
            label="Open events"
            value={String(summary.openCount)}
            sub={`${summary.liveCount} live now`}
          />
          <View style={s.metricDivider} />
          <Metric
            label="Claims"
            value={formatCompactMoney(summary.totalClaims)}
            sub="filed against events"
          />
        </View>
        {partial ? (
          <Text style={s.partialNote}>Totals cover the most recent loaded events.</Text>
        ) : null}
      </Card>

      {showExtras ? (
        <Card title="Across the app">
          {statsLoading && !stats ? (
            <Spinner label="Loading app stats…" />
          ) : stats ? (
            <View>
              <AppStatRow
                icon="mail-outline"
                label="Enquiries"
                value={String(stats.enquiries.total)}
                sub={`${stats.enquiries.open} open / ${formatCompactMoney(stats.enquiries.estimatedValue)} estimated`}
                onPress={() => router.push('/(tabs)/enquiries')}
              />
              <AppStatRow
                icon="people-outline"
                label="Casuals"
                value={String(stats.casuals.total)}
                sub={`${stats.casuals.withEvent} on events / ${stats.casuals.withoutEvent} unassigned`}
                onPress={() => router.push('/(tabs)/casuals')}
              />
              <AppStatRow
                icon="checkmark-done-outline"
                label="Attendance today"
                value={String(stats.attendance.marked)}
                sub={`${stats.attendance.present} present / ${stats.attendance.half} half / ${stats.attendance.absent} absent / ${stats.attendance.unmarked} unmarked`}
                onPress={() => router.push('/attendance')}
              />
              <AppStatRow
                icon="shield-checkmark-outline"
                label="Gate today"
                value={String(stats.gate.total)}
                sub={`${stats.gate.in} in / ${stats.gate.out} out / ${stats.gate.onSite} on site`}
                onPress={() => router.push('/security')}
              />
              {statsError ? <Text style={s.statsError}>{statsError}</Text> : null}
            </View>
          ) : statsError ? (
            <Text style={s.statsError}>{statsError}</Text>
          ) : null}
        </Card>
      ) : null}

      <Card
        title="Needs attention"
        action={
          summary.attention.length > 0 ? (
            <Text style={s.sectionCount}>{summary.attention.length}</Text>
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
              android_ripple={{ color: COLORS.surfaceVariant }}
              style={({ pressed }) => [s.attentionRow, pressed && { opacity: 0.85 }]}
            >
              <View style={[s.attentionDot, { backgroundColor: TONE_COLOR[row.tone] }]} />
              <View style={s.attentionBody}>
                <Text style={s.attentionName} numberOfLines={1}>{row.eventName}</Text>
                <Text style={[s.attentionMsg, { color: TONE_COLOR[row.tone] }]}>{row.message}</Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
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
            android_ripple={{ color: COLORS.surfaceVariant }}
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
            android_ripple={{ color: COLORS.surfaceVariant }}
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
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.onPrimaryContainer,
  },
  greeting: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.text,
  },
  date: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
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
    backgroundColor: COLORS.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  heroLabel: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.heroAccent,
  },
  heroNumber: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.display,
    lineHeight: 40,
    color: COLORS.heroText,
    marginTop: spacing.md,
  },
  heroCaption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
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
    fontSize: fontSize.sm,
    color: COLORS.heroMuted,
  },
  fieldHeroTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.heroText,
    marginTop: spacing.sm,
  },
  fieldHeroCaption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    lineHeight: 24,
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
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  metricValue: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xl,
    lineHeight: 30,
    color: COLORS.text,
    marginTop: 2,
  },
  metricSub: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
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
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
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
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appStatBody: { flex: 1 },
  appStatLabel: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: COLORS.text,
  },
  appStatSub: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
    lineHeight: 16,
  },
  appStatValue: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xl,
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
    fontSize: fontSize.sm,
    color: COLORS.text,
  },
  attentionMsg: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    marginTop: 1,
  },
  link: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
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
    fontSize: fontSize.md,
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
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
});
