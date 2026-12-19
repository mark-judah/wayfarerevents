import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, radius, spacing } from '@/src/core/theme';
import { Screen } from '@/src/core/ui/Screen';
import { MilestoneStrip } from '@/src/core/ui/MilestoneTracker';
import { Button } from '@/src/core/ui/Button';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { StatusChip } from '../shared/StatusChip';
import { ListCard, ListRow } from '../shared/List';
import { useAuthStore } from '@/src/core/auth/store';
import { displayName } from '@/src/core/auth/helpers';
import { formatDateShort } from '@/src/core/date';
import { formatCompactMoney, formatMoney, initials } from '@/src/tenants/wayfarer/lib/format';
import { summariseEvents } from '@/src/tenants/wayfarer/lib/summary';
import { eventMilestones } from '@/src/tenants/wayfarer/lib/milestones';
import {
  canViewAttendance,
  canViewCosts,
  canViewEvents,
  canViewFinance,
  resolveRole,
  ROLE_LABELS,
  tabsForRole,
  type WayfarerRole,
} from '@/src/tenants/wayfarer/navigation';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';
import { useHomeStatsStore } from '@/src/tenants/wayfarer/state/home-stats-store';
import { listAllClaims, listBreakages } from '@/src/tenants/wayfarer/api/costs-api';
import { PasswordChangeNotice } from '../shared/PasswordChangeNotice';
import { ImpersonationBanner } from '../settings/ImpersonationBanner';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function todayLine(): string {
  const now = new Date();
  return `${WEEKDAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
}

function usePersonName() {
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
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
  assignments: 'Events where you are on the team',
  people: 'People directory and attendance',
  claims: 'Expense claims',
  pay: 'Your pay and event work',
  security: 'Gate log and on-site security',
  finance: 'Sales, costs and payments',
  events: 'Events, enquiries and schedules',
};

function ProfileHeader({
  fullName,
  email,
  firstName,
}: {
  fullName: string | null;
  email: string | null;
  firstName: string;
}) {
  return (
    <View style={s.header}>
      <View style={s.headerLeft}>
        <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel="Open profile settings"
          style={({ pressed }) => [s.avatar, pressed ? { opacity: 0.85 } : null]}
        >
          <Text style={s.avatarText}>{initials(fullName || email)}</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hello} numberOfLines={1}>
            Hello, {firstName}
          </Text>
          <View style={s.metaRow}>
            <Text style={s.metaText} numberOfLines={1}>
              {todayLine()}
            </Text>
          </View>
        </View>
      </View>
      <Pressable
        onPress={() => router.push('/settings')}
        accessibilityRole="button"
        accessibilityLabel="Settings"
        style={({ pressed }) => [s.settingsBtn, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
      >
        <Ionicons name="settings-outline" size={20} color={COLORS.ink} />
      </Pressable>
    </View>
  );
}

type ClaimsSummary = {
  pendingCount: number;
  pendingAmount: number;
  awaitingCount: number;
  awaitingAmount: number;
} | null;

type BreakageSummary = {
  pendingCount: number;
  pendingAmount: number;
} | null;

type KpiCardProps = {
  label: string;
  value: string;
  sub: string;
  onPress?: () => void;
};

function KpiCard({ label, value, sub, onPress }: KpiCardProps) {
  const content = (
    <>
      <Text style={s.kpiLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.kpiSub} numberOfLines={2}>{sub}</Text>
    </>
  );
  if (!onPress) return <View style={s.kpiCard}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.kpiCard, pressed ? { opacity: 0.85, transform: [{ scale: 0.98 }] } : null]}
    >
      {content}
    </Pressable>
  );
}

export function WayfarerHomeScreen() {
  const roles = useAuthStore((s) => s.roles);
  const role = resolveRole(roles);
  return canViewEvents(role) ? <EventHomeScreen role={role} /> : <FieldHomeScreen role={role} />;
}

function EventHomeScreen({ role }: { role: WayfarerRole }) {
  const { fullName, email, firstName } = usePersonName();
  const items = usePortfolioStore((s) => s.items);
  const loading = usePortfolioStore((s) => s.loading);
  const error = usePortfolioStore((s) => s.error);
  const load = usePortfolioStore((s) => s.load);
  const refresh = usePortfolioStore((s) => s.refresh);

  const owner = canViewCosts(role);
  const finance = canViewFinance(role);
  const stats = useHomeStatsStore((s) => s.data);
  const loadStats = useHomeStatsStore((s) => s.load);
  const [claims, setClaims] = useState<ClaimsSummary>(null);
  const [breakages, setBreakages] = useState<BreakageSummary>(null);
  const [attendanceOpen, setAttendanceOpen] = useState(false);

  const loadFinanceSignals = useCallback(async () => {
    try {
      const list = await listAllClaims({ status: 'all' });
      let pendingCount = 0;
      let pendingAmount = 0;
      let awaitingCount = 0;
      let awaitingAmount = 0;
      for (const claim of list) {
        const amount = claim.sanctioned > 0 ? claim.sanctioned : claim.claimed;
        if (claim.displayStatus === 'Pending') {
          pendingCount += 1;
          pendingAmount += amount;
        } else if (claim.displayStatus === 'Awaiting payment') {
          awaitingCount += 1;
          awaitingAmount += amount;
        }
      }
      setClaims({ pendingCount, pendingAmount, awaitingCount, awaitingAmount });
    } catch {
      setClaims(null);
    }
    if (owner) {
      try {
        const list = await listBreakages();
        const pending = list.filter((item) => item.status === 'Pending');
        setBreakages({
          pendingCount: pending.length,
          pendingAmount: pending.reduce((sum, item) => sum + item.amount, 0),
        });
      } catch {
        setBreakages(null);
      }
    }
  }, [owner]);

  useFocusEffect(
    useCallback(() => {
      void load();
      if (owner) void loadStats();
      if (finance) void loadFinanceSignals();
    }, [load, loadStats, owner, finance, loadFinanceSignals]),
  );

  const summary = useMemo(() => summariseEvents(items), [items]);
  const outstanding = useMemo(
    () => items.reduce((sum, event) => sum + Math.max(0, event.invoiced - event.received), 0),
    [items],
  );
  const todayEvents = useMemo(() => {
    const live = items.filter((event) => event.live);
    const upcoming = summary.upcoming.filter((event) => !event.live);
    return [...live, ...upcoming].slice(0, 3);
  }, [items, summary.upcoming]);

  const openClaimsCount = (claims?.pendingCount ?? 0) + (claims?.awaitingCount ?? 0);
  const openClaimsAmount = (claims?.pendingAmount ?? 0) + (claims?.awaitingAmount ?? 0);

  const attentionRows: {
    key: string;
    title: string;
    subtitle: string;
    tone?: 'danger' | 'warn' | 'info';
    onPress: () => void;
  }[] = [];
  if (owner && stats && stats.attendance.unmarked > 0) {
    attentionRows.push({
      key: 'attendance',
      title: 'Attendance still unmarked',
      subtitle: `${stats.attendance.unmarked} crew not marked today`,
      tone: 'warn',
      onPress: () => router.push('/(tabs)/people?tab=attendance' as never),
    });
  }
  if (claims && openClaimsCount > 0) {
    attentionRows.push({
      key: 'claims',
      title: 'Expense claims need action',
      subtitle: `${claims.pendingCount} pending · ${claims.awaitingCount} awaiting payment · ${formatMoney(openClaimsAmount)}`,
      tone: 'warn',
      onPress: () => router.push('/(tabs)/finance?tab=costs' as never),
    });
  }
  if (owner && breakages && breakages.pendingCount > 0) {
    attentionRows.push({
      key: 'breakages',
      title: 'Breakages pending decision',
      subtitle: `${breakages.pendingCount} awaiting approval · ${formatMoney(breakages.pendingAmount)}`,
      tone: 'warn',
      onPress: () => router.push('/(tabs)/finance?tab=costs' as never),
    });
  }
  for (const row of summary.attention.slice(0, 4)) {
    attentionRows.push({
      key: `${row.eventId}-${row.kind}`,
      title: row.eventName,
      subtitle: row.message,
      tone: row.tone === 'danger' ? 'danger' : row.tone === 'warn' ? 'warn' : 'info',
      onPress: () => router.push({ pathname: '/event/[id]', params: { id: row.eventId } }),
    });
  }

  return (
    <Screen
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      onRefresh={refresh}
    >
      <ProfileHeader fullName={fullName} email={email} firstName={firstName} />
      <ImpersonationBanner />
      <PasswordChangeNotice />

      {/* Financial snapshot — no action buttons on the owner overview. */}
      <View style={s.hero}>
        <Text style={s.heroLabel}>Revenue this month</Text>
        <Text style={s.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(summary.totalRevenue)}
        </Text>
        <Text style={s.heroMeta} numberOfLines={1}>
          Profit <Text style={s.heroMetaAccent}>{formatMoney(summary.totalProfit)}</Text> · Due{' '}
          {formatMoney(outstanding)} · {summary.openCount} active
        </Text>
      </View>

      {error && items.length > 0 ? (
        <Text style={{ color: COLORS.error, fontFamily: fontFamily.regular, fontSize: 12, marginBottom: 12 }}>
          {error}
        </Text>
      ) : null}

      {owner && stats ? (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Business at a glance</Text>
          <View style={s.kpiGrid}>
            <KpiCard
              label="Visitors on site"
              value={String(stats.gate.onSite)}
              sub={`${stats.gate.in} in · ${stats.gate.out} out today`}
              onPress={() => router.push('/(tabs)/security?tab=gate' as never)}
            />
            <KpiCard
              label="Attendance today"
              value={`${stats.attendance.present}/${stats.attendance.crewToday}`}
              sub={`${stats.attendance.half} half · ${stats.attendance.absent} absent · ${stats.attendance.unmarked} unmarked`}
              onPress={() => setAttendanceOpen(true)}
            />
            <KpiCard
              label="Open expense claims"
              value={claims ? formatCompactMoney(openClaimsAmount) : '—'}
              sub={
                claims
                  ? `${claims.pendingCount} pending · ${claims.awaitingCount} awaiting payment`
                  : 'Loading claims…'
              }
              onPress={() => router.push('/(tabs)/finance?tab=costs' as never)}
            />
            <KpiCard
              label="People"
              value={String(stats.casuals.total)}
              sub={`${stats.casuals.withEvent} on events · ${stats.casuals.withoutEvent} available`}
              onPress={() => router.push('/(tabs)/people')}
            />
            <KpiCard
              label="Open enquiries"
              value={String(stats.enquiries.open)}
              sub={`${stats.enquiries.withQuotation} quoted · ${stats.enquiries.withProject} converted`}
              onPress={() => router.push('/(tabs)/events?tab=enquiries' as never)}
            />
            <KpiCard
              label="Pending breakages"
              value={breakages ? String(breakages.pendingCount) : '—'}
              sub={
                breakages
                  ? breakages.pendingCount > 0
                    ? `${formatCompactMoney(breakages.pendingAmount)} awaiting approval`
                    : 'Nothing awaiting approval'
                  : 'Loading…'
              }
              onPress={() => router.push('/(tabs)/finance?tab=costs' as never)}
            />
          </View>
        </View>
      ) : null}

      {finance && !owner && claims ? (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Finance at a glance</Text>
          <View style={s.kpiGrid}>
            <KpiCard
              label="Open expense claims"
              value={String(openClaimsCount)}
              sub={`${claims.pendingCount} pending · ${claims.awaitingCount} awaiting`}
              onPress={() => router.push('/(tabs)/finance?tab=costs' as never)}
            />
            <KpiCard
              label="Claims to settle"
              value={formatCompactMoney(openClaimsAmount)}
              sub={`${summary.liveCount} live · ${summary.openCount} open events`}
              onPress={() => router.push('/(tabs)/finance?tab=payments' as never)}
            />
          </View>
        </View>
      ) : null}

      <View style={s.section}>
        <View style={s.sectionRow}>
          <Text style={s.sectionTitle}>Today on site</Text>
          <Pressable
            onPress={() => router.push('/(tabs)/events' as never)}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={s.seeAll}>All events</Text>
          </Pressable>
        </View>
        {todayEvents.length === 0 ? (
          <View style={s.softCard}>
            <Text style={s.emptyText}>No live or upcoming events today.</Text>
          </View>
        ) : (
          todayEvents.map((event) => {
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
            return (
            <Pressable
              key={event.id}
              onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Open event ${event.name}`}
              style={({ pressed }) => [s.softCard, s.eventCard, pressed ? { opacity: 0.85, transform: [{ scale: 0.98 }] } : null]}
            >
              <View style={s.eventTop}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.eventName} numberOfLines={1}>{event.name}</Text>
                  <Text style={s.eventMeta} numberOfLines={1}>
                    {event.venue || event.dateRange}
                    {event.venue && event.dateRange ? ` · ${event.dateRange}` : ''}
                  </Text>
                </View>
                <StatusChip
                  label={event.live ? 'Live' : event.status}
                  tone={event.live ? 'live' : event.statusTone}
                  dot={event.live}
                />
              </View>
              <View style={s.progressBox}>
                <MilestoneStrip steps={progress.steps} caption={progress.caption} />
              </View>
              <View style={s.eventStrip}>
                <Text style={s.eventStripLeft} numberOfLines={1}>
                  {event.crewCount} crew · {formatMoney(event.balanceDue > 0 ? event.balanceDue : event.orderValue)}
                  {event.balanceDue > 0 ? ' due' : ' value'}
                </Text>
                <Text style={s.eventStripBorder} />
                <Text style={s.eventDate} numberOfLines={1}>
                  {event.startDate ? formatDateShort(event.startDate) : ''}
                </Text>
              </View>
            </Pressable>
            );
          })
        )}
      </View>

      {owner && stats ? (
        <Dialog
          visible={attendanceOpen}
          onClose={() => setAttendanceOpen(false)}
          closeButton
          align="left"
          title="Attendance today"
          subtitle={`${stats.attendance.present} present · ${stats.attendance.half} half · ${stats.attendance.absent} absent · ${stats.attendance.unmarked} unmarked`}
          actions={
            <>
              <Button
                label="Open attendance"
                size="sm"
                onPress={() => {
                  setAttendanceOpen(false);
                  router.push('/(tabs)/people?tab=attendance' as never);
                }}
              />
              <Button
                label="Close"
                size="sm"
                variant="outline"
                onPress={() => setAttendanceOpen(false)}
              />
            </>
          }
        >
          {stats.attendance.people && stats.attendance.people.length > 0 ? (
            <DialogList>
              {stats.attendance.people.map((person) => (
                <DialogRow
                  key={`${person.employee}-${person.eventId ?? ''}-${person.shift}`}
                  label={person.name}
                  value={[person.status, person.shift, person.eventName]
                    .filter(Boolean)
                    .join(' · ')}
                />
              ))}
            </DialogList>
          ) : (
            <Text style={s.emptyText}>No attendance has been marked today yet.</Text>
          )}
        </Dialog>
      ) : null}

      <View style={[s.section, { marginBottom: 0 }]}>
        <Text style={s.sectionTitle}>Needs attention</Text>
        <ListCard>
          {attentionRows.length === 0 ? (
            <ListRow title="All clear" subtitle="Nothing needs a decision right now." chevron={false} />
          ) : (
            attentionRows.slice(0, 6).map((row, index) => (
              <ListRow
                key={row.key}
                first={index === 0}
                title={row.title}
                subtitle={
                  <Text
                    numberOfLines={2}
                    style={{
                      color:
                        row.tone === 'danger'
                          ? COLORS.error
                          : row.tone === 'warn'
                            ? COLORS.warn
                            : COLORS.textSecondary,
                      fontFamily: fontFamily.regular,
                      fontSize: 12,
                      lineHeight: 16,
                    }}
                  >
                    {row.subtitle}
                  </Text>
                }
                chevron
                onPress={row.onPress}
              />
            ))
          )}
        </ListCard>
      </View>
    </Screen>
  );
}

/** Roles that do not see the event portfolio (HR and field roles). */
function FieldHomeScreen({ role }: { role: WayfarerRole }) {
  const { fullName, email, firstName } = usePersonName();
  const actions = tabsForRole(role).filter((tab) => tab.name !== 'home');

  return (
    <Screen>
      <ProfileHeader fullName={fullName} email={email} firstName={firstName} />
      <ImpersonationBanner />
      <PasswordChangeNotice />
      <View style={s.fieldHero}>
        <Text style={s.fieldRole}>{ROLE_LABELS[role]}</Text>
        <Text style={s.fieldTitle}>Your work</Text>
        <Text style={s.fieldSub}>Everything for today, without the event books.</Text>
      </View>
      <ListCard>
        {actions.map((tab, index) => (
          <ListRow
            key={tab.name}
            first={index === 0}
            leading={<Ionicons name={tab.icon as keyof typeof Ionicons.glyphMap} size={20} color={COLORS.textSecondary} />}
            title={tab.label}
            subtitle={TAB_DETAIL[tab.name] ?? 'Open'}
            chevron
            onPress={() => router.push(`/(tabs)/${tab.name}` as never)}
          />
        ))}
      </ListCard>
      {canViewAttendance(role) ? (
        <View style={{ marginTop: 16 }}>
          <Button
            label="Attendance"
            variant="outline"
            fullWidth
            iconLeft="calendar-number-outline"
            onPress={() => router.push('/(tabs)/people?tab=attendance' as never)}
          />
        </View>
      ) : null}
      <Text style={s.fieldHint}>Your profile, request log and sign-out are under Settings.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 20,
    paddingBottom: 12,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.spring, fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 20 },
  hello: { color: COLORS.ink, fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaText: { color: COLORS.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16 },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: COLORS.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    backgroundColor: COLORS.ink,
    borderRadius: radius.xl,
    padding: 20,
    marginBottom: spacing.lg,
  },
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
  heroAmount: {
    color: COLORS.heroText,
    fontFamily: fontFamily.monoBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    marginTop: 6,
  },
  heroMeta: {
    color: COLORS.heroMuted,
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  heroMetaAccent: { color: COLORS.spring, fontFamily: fontFamily.monoBold },
  section: { marginBottom: spacing.lg },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  seeAll: { color: COLORS.textMuted, fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16, marginBottom: 10 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: {
    width: '47.5%',
    flexGrow: 1,
    backgroundColor: COLORS.soft,
    borderRadius: radius.xl,
    padding: 16,
    minHeight: 112,
  },
  kpiLabel: { color: COLORS.textSecondary, fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
  kpiValue: {
    color: COLORS.ink,
    fontFamily: fontFamily.monoBold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
    marginTop: 6,
  },
  kpiSub: { color: COLORS.textSecondary, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, marginTop: 4 },
  softCard: {
    backgroundColor: COLORS.soft,
    borderRadius: radius.xl,
    padding: 16,
  },
  emptyText: { color: COLORS.textSecondary, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20 },
  eventCard: { marginBottom: 12, gap: 10 },
  eventTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  eventName: { color: COLORS.ink, fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22 },
  eventMeta: { color: COLORS.textSecondary, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, marginTop: 2 },
  progressBox: {
    backgroundColor: COLORS.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  eventStrip: {
    backgroundColor: COLORS.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eventStripLeft: { flex: 1, color: COLORS.textSecondary, fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16 },
  eventStripBorder: { width: StyleSheet.hairlineWidth, height: 16, backgroundColor: COLORS.border },
  eventDate: { color: COLORS.ink, fontFamily: fontFamily.monoBold, fontSize: 12, lineHeight: 16 },
  fieldHero: {
    backgroundColor: COLORS.ink,
    borderRadius: radius.xl,
    padding: 20,
    marginBottom: spacing.lg,
  },
  fieldRole: { color: COLORS.heroMuted, fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
  fieldTitle: {
    color: COLORS.heroText,
    fontFamily: fontFamily.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.25,
    marginTop: 4,
  },
  fieldSub: { color: COLORS.heroMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, marginTop: 4 },
  fieldHint: { color: COLORS.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, marginTop: 16 },
});
