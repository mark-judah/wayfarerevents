import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, fontFamily, radius, spacing } from '@/src/core/theme';
import { Screen } from '@/src/core/ui/Screen';
import { MilestoneStrip } from '@/src/core/ui/MilestoneTracker';
import { Button } from '@/src/core/ui/Button';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { StatusChip } from '../shared/StatusChip';
import { ListCard, ListRow } from '../shared/List';
import { SettingsButton } from '../shared/HeaderIconButton';
import { useAuthStore } from '@/src/core/auth/store';
import { displayName } from '@/src/core/auth/helpers';
import { formatDateShort } from '@/src/core/date';
import { formatCompactMoney, formatMoney } from '@/src/tenants/wayfarer/lib/format';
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

function withoutCurrency(value: number): string {
  return formatMoney(value).replace(/^KES\s*/, '');
}

const TAB_DETAIL: Record<string, string> = {
  assignments: 'Events where you are on the team',
  people: 'People directory and attendance',
  claims: 'Expense claims',
  pay: 'Your pay and event work',
  security: 'Gate log and on-site security',
  finance: 'Sales, costs and payments',
  events: 'Events, enquiries and schedules',
  master: 'Items, customers, suppliers and lists',
};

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

type AttentionRow = {
  key: string;
  title: string;
  subtitle: string;
  tone?: 'danger' | 'warn' | 'info';
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
};

function KpiCard({
  label,
  value,
  sub,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={s.kpiTop}>
        <Ionicons name={icon} size={15} color={COLORS.forest} />
        <Text style={s.kpiLabel} numberOfLines={1}>{label}</Text>
      </View>
      <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.kpiSub} numberOfLines={2}>{sub}</Text>
    </>
  );
  if (!onPress) return <View style={s.kpiCard}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.kpiCard, pressed ? { opacity: 0.82 } : null]}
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
  const { firstName } = usePersonName();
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

  const attentionRows: AttentionRow[] = [];
  if (claims && openClaimsCount > 0) {
    attentionRows.push({
      key: 'claims',
      title: 'Expense claims need action',
      subtitle: `${claims.pendingCount} pending · ${claims.awaitingCount} awaiting payment · ${formatMoney(openClaimsAmount)}`,
      tone: 'warn',
      icon: 'document-text-outline',
      onPress: () => router.push('/(tabs)/finance?tab=costs' as never),
    });
  }
  if (owner && breakages && breakages.pendingCount > 0) {
    attentionRows.push({
      key: 'breakages',
      title: 'Breakages pending decision',
      subtitle: `${breakages.pendingCount} awaiting approval · ${formatMoney(breakages.pendingAmount)}`,
      tone: 'warn',
      icon: 'warning-outline',
      onPress: () => router.push('/(tabs)/finance?tab=costs' as never),
    });
  }
  if (owner && stats && stats.attendance.unmarked > 0) {
    attentionRows.push({
      key: 'attendance',
      title: 'Attendance still unmarked',
      subtitle: `${stats.attendance.unmarked} crew not marked today`,
      tone: 'warn',
      icon: 'checkbox-outline',
      onPress: () => router.push('/(tabs)/people?tab=attendance' as never),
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
      title={`Hello, ${firstName}`}
      subtitle={todayLine()}
      titleSize="md"
      pageBackdrop
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={load}
      onRefresh={refresh}
      headerRight={<SettingsButton />}
    >
      <ImpersonationBanner />
      <PasswordChangeNotice />

      <LinearGradient
        colors={['#284C1C', '#224117', '#1B3810']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <View style={s.heroTop}>
          <Text style={s.heroLabel}>Revenue this month</Text>
          <View style={s.heroIcon}>
            <Ionicons name="trending-up" size={17} color={COLORS.lime} />
          </View>
        </View>
        <View style={s.heroAmountRow}>
          <Text style={s.heroCurrency}>KES</Text>
          <Text style={s.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
            {withoutCurrency(summary.totalRevenue)}
          </Text>
        </View>
        <View style={s.heroDivider} />
        <View style={s.heroMetaRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.heroMetaLabel}>Profit</Text>
            <Text style={s.heroProfit} numberOfLines={1}>
              {formatMoney(summary.totalProfit)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.heroMetaLabel}>Due</Text>
            <Text style={s.heroDue} numberOfLines={1}>
              {formatMoney(outstanding)}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {error && items.length > 0 ? (
        <Text style={s.inlineError}>{error}</Text>
      ) : null}

      {owner && stats ? (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Business at a glance</Text>
          <View style={s.kpiGrid}>
            <KpiCard
              label="Visitors on site"
              icon="person-add-outline"
              value={String(stats.gate.onSite)}
              sub={`${stats.gate.in} in · ${stats.gate.out} out today`}
              onPress={() => router.push('/(tabs)/security?tab=gate' as never)}
            />
            <KpiCard
              label="Attendance today"
              icon="checkbox-outline"
              value={`${stats.attendance.present}/${stats.attendance.crewToday}`}
              sub={`${stats.attendance.half} half · ${stats.attendance.absent} absent · ${stats.attendance.unmarked} unmarked`}
              onPress={() => setAttendanceOpen(true)}
            />
            <KpiCard
              label="Open expense claims"
              icon="document-text-outline"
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
              icon="people-outline"
              value={String(stats.casuals.total)}
              sub={`${stats.casuals.withEvent} on events · ${stats.casuals.withoutEvent} available`}
              onPress={() => router.push('/(tabs)/people')}
            />
            <KpiCard
              label="Open enquiries"
              icon="chatbubble-ellipses-outline"
              value={String(stats.enquiries.open)}
              sub={`${stats.enquiries.withQuotation} quoted · ${stats.enquiries.withProject} converted`}
              onPress={() => router.push('/(tabs)/events?tab=enquiries' as never)}
            />
            <KpiCard
              label="Pending breakages"
              icon="warning-outline"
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
              icon="document-text-outline"
              value={String(openClaimsCount)}
              sub={`${claims.pendingCount} pending · ${claims.awaitingCount} awaiting`}
              onPress={() => router.push('/(tabs)/finance?tab=costs' as never)}
            />
            <KpiCard
              label="Claims to settle"
              icon="cash-outline"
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
            style={s.seeAllRow}
          >
            <Text style={s.seeAll}>All events</Text>
            <Ionicons name="arrow-forward" size={15} color="#35432F" />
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
                style={({ pressed }) => [s.eventCard, pressed ? { opacity: 0.85 } : null]}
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
                    dot={false}
                  />
                </View>
                <View style={s.progressBox}>
                  <MilestoneStrip steps={progress.steps} caption={progress.caption} />
                </View>
                <View style={s.eventBottom}>
                  <Text style={s.eventStripLeft} numberOfLines={1}>
                    {event.crewCount} crew ·{' '}
                    {event.balanceDue > 0
                      ? `${formatMoney(event.balanceDue)} due`
                      : `${formatMoney(event.orderValue)} value`}
                  </Text>
                  {event.startDate ? (
                    <View style={s.datePill}>
                      <Text style={s.datePillText}>{formatDateShort(event.startDate)}</Text>
                    </View>
                  ) : null}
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
        <View style={s.attentionCard}>
          {attentionRows.length === 0 ? (
            <View style={s.attentionRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.attentionTitle}>All clear</Text>
                <Text style={s.attentionSub}>Nothing needs a decision right now.</Text>
              </View>
            </View>
          ) : (
            attentionRows.slice(0, 6).map((row, index) => (
              <Pressable
                key={row.key}
                onPress={row.onPress}
                accessibilityRole="button"
                accessibilityLabel={row.title}
                style={({ pressed }) => [
                  s.attentionRow,
                  index > 0 ? s.attentionDivider : null,
                  pressed ? { opacity: 0.78 } : null,
                ]}
              >
                {row.icon ? (
                  <View style={s.attentionIcon}>
                    <Ionicons name={row.icon} size={13} color={COLORS.forest} />
                  </View>
                ) : null}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.attentionTitle} numberOfLines={1}>{row.title}</Text>
                  <Text
                    style={[
                      s.attentionSub,
                      row.tone === 'danger' ? { color: COLORS.error } : null,
                    ]}
                    numberOfLines={2}
                  >
                    {row.subtitle}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
              </Pressable>
            ))
          )}
        </View>
      </View>
    </Screen>
  );
}

/** Roles that do not see the event portfolio (HR and field roles). */
function FieldHomeScreen({ role }: { role: WayfarerRole }) {
  const { firstName } = usePersonName();
  const actions = tabsForRole(role).filter((tab) => tab.name !== 'home');

  return (
    <Screen
      title={`Hello, ${firstName}`}
      subtitle={ROLE_LABELS[role]}
      titleSize="md"
      pageBackdrop
      headerRight={<SettingsButton />}
    >
      <ImpersonationBanner />
      <PasswordChangeNotice />
      <LinearGradient
        colors={['#284C1C', '#224117', '#1B3810']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.fieldHero}
      >
        <Text style={s.fieldRole}>{ROLE_LABELS[role]}</Text>
        <Text style={s.fieldTitle}>Your work</Text>
        <Text style={s.fieldSub}>Everything for today, without the event books.</Text>
      </LinearGradient>
      <ListCard>
        {actions.map((tab, index) => (
          <ListRow
            key={tab.name}
            first={index === 0}
            leading={<Ionicons name={tab.icon as keyof typeof Ionicons.glyphMap} size={20} color={COLORS.forest} />}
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
  inlineError: {
    color: COLORS.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    marginBottom: 12,
  },
  hero: {
    borderRadius: radius.xl,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginBottom: 26,
    minHeight: 169,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.86)',
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  heroIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
    marginTop: 8,
  },
  heroCurrency: {
    color: COLORS.heroText,
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
  heroAmount: {
    flexShrink: 1,
    color: COLORS.heroText,
    fontFamily: fontFamily.extraBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.9,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 10,
  },
  heroMetaRow: { flexDirection: 'row', gap: 16 },
  heroMetaLabel: {
    color: 'rgba(255,255,255,0.84)',
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 4,
  },
  heroProfit: {
    color: COLORS.lime,
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 19,
  },
  heroDue: {
    color: COLORS.heroText,
    fontFamily: fontFamily.mono,
    fontSize: 13.5,
    lineHeight: 19,
  },
  section: { marginBottom: 26 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: COLORS.text,
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    marginBottom: 8,
  },
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  seeAll: {
    color: '#35432F',
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.soft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E9EFE4',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    minHeight: 102,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kpiLabel: {
    flexShrink: 1,
    color: COLORS.text,
    fontFamily: fontFamily.bold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  kpiValue: {
    color: COLORS.text,
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  kpiSub: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  softCard: {
    backgroundColor: COLORS.soft,
    borderRadius: 20,
    padding: 16,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  eventCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
  },
  eventTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  eventName: {
    color: COLORS.text,
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 22,
  },
  eventMeta: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 2,
  },
  progressBox: {
    backgroundColor: COLORS.soft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 12,
  },
  eventBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 13,
  },
  eventStripLeft: {
    flex: 1,
    color: COLORS.textSecondary,
    fontFamily: fontFamily.mono,
    fontSize: 11.5,
    lineHeight: 16,
  },
  datePill: {
    backgroundColor: COLORS.successContainer,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  datePillText: {
    color: COLORS.forest,
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    lineHeight: 14,
  },
  attentionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    minHeight: 54,
  },
  attentionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E9EEE6',
  },
  attentionIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.successContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attentionTitle: {
    color: COLORS.text,
    fontFamily: fontFamily.bold,
    fontSize: 14.5,
    lineHeight: 19,
  },
  attentionSub: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  fieldHero: {
    borderRadius: radius.xl,
    padding: 20,
    marginBottom: spacing.lg,
  },
  fieldRole: { color: COLORS.heroMuted, fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
  fieldTitle: {
    color: COLORS.heroText,
    fontFamily: fontFamily.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    marginTop: 4,
  },
  fieldSub: { color: COLORS.heroMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, marginTop: 4 },
  fieldHint: {
    color: COLORS.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 16,
  },
});
