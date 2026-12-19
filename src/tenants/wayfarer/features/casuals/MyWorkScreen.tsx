import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Spinner } from '@/src/core/ui/Spinner';
import { formatDateRange, todayISO } from '@/src/core/date';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  spacing,
} from '@/src/core/theme';
import type { MyAssignment } from '@/src/tenants/wayfarer/api/my-work-api';
import { formatDays, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { useMyWorkStore } from '@/src/tenants/wayfarer/state/my-work-store';
import { StatusChip, type ChipTone } from '../shared/StatusChip';
import { EmploymentChip, TeamLeaderChip } from '../shared/PersonChips';
import { SettingsButton } from '../shared/HeaderIconButton';

function statusTone(status: string | null): ChipTone {
  const value = (status ?? '').toLowerCase();
  if (value === 'open') return 'open';
  if (value === 'completed') return 'completed';
  if (value === 'cancelled') return 'cancelled';
  return 'neutral';
}

function AssignmentCard({
  assignment,
  employmentType,
}: {
  assignment: MyAssignment;
  employmentType?: string | null;
}) {
  const attendance = assignment.attendance;
  const marked = attendance.presentDays + attendance.halfDays + attendance.absentDays > 0;
  const isLeader = assignment.isTeamLeader === true;

  return (
    <Card>
      <View style={s.topRow}>
        <View style={s.chips}>
          <StatusChip label={assignment.status ?? 'Assigned'} tone={statusTone(assignment.status)} />
          <EmploymentChip employmentType={employmentType} />
          {isLeader ? <TeamLeaderChip /> : null}
        </View>
        <Text style={s.date}>{formatDateRange(assignment.startDate, assignment.endDate)}</Text>
      </View>
      <Text style={s.name} numberOfLines={2}>{assignment.name}</Text>
      {assignment.venue ? (
        <Text style={s.venue} numberOfLines={1}>{assignment.venue}</Text>
      ) : null}

      <View style={s.facts}>
        <Text style={s.fact}>{assignment.role ?? 'Team member'}</Text>
        <Text style={s.fact}>{formatDays(assignment.days)}</Text>
        <Text style={s.fact}>{formatMoney(assignment.rate)}/day</Text>
      </View>

      <View style={s.footer}>
        <View style={s.attendance}>
          {marked ? (
            <>
              <Text style={s.attendanceLabel}>Attendance</Text>
              <Text style={s.attendanceValue}>
                {attendance.presentDays} present / {attendance.halfDays} half /{' '}
                {attendance.absentDays} absent
              </Text>
            </>
          ) : (
            <Text style={s.attendanceLabel}>No attendance marked yet</Text>
          )}
        </View>
        <Text style={s.amount}>{formatMoney(assignment.amount)}</Text>
      </View>

      {isLeader ? (
        <View style={s.leaderActions}>
          <Button
            label="Team"
            size="sm"
            onPress={() => router.push({ pathname: '/team/[id]', params: { id: assignment.id } })}
            style={s.leaderAction}
          />
          <Button
            label="Add crew"
            size="sm"
            variant="outline"
            onPress={() =>
              router.push({ pathname: '/crew/add', params: { event: assignment.id } })
            }
            style={s.leaderAction}
          />
          <Button
            label="Register crew"
            size="sm"
            variant="outline"
            onPress={() =>
              router.push({ pathname: '/crew/edit', params: { event: assignment.id } })
            }
            style={s.leaderAction}
          />
          <Button
            label="Mark attendance"
            size="sm"
            variant="outline"
            onPress={() =>
              router.push({
                pathname: '/attendance/[id]',
                params: { id: assignment.id, date: todayISO() },
              })
            }
            style={s.leaderAction}
          />
          <Button
            label="Report breakage"
            size="sm"
            variant="outline"
            onPress={() =>
              router.push({ pathname: '/breakage/new', params: { event: assignment.id } })
            }
            style={s.leaderAction}
          />
        </View>
      ) : null}
    </Card>
  );
}

export function MyWorkScreen() {
  const data = useMyWorkStore((s) => s.data);
  const loading = useMyWorkStore((s) => s.loading);
  const error = useMyWorkStore((s) => s.error);
  const load = useMyWorkStore((s) => s.load);
  const refresh = useMyWorkStore((s) => s.refresh);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen
      title="My events"
      headerRight={<SettingsButton />}
      loading={loading && !data}
      error={!data ? error : null}
      onRetry={load}
      onRefresh={refresh}
    >
      {data ? (
        <>
          <Text style={s.lead}>
            Events where <Text style={s.leadStrong}>{data.employee.name}</Text> is on the team.
          </Text>
          {error ? <Text style={s.inlineError}>{error}</Text> : null}
          {data.assignments.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No events assigned"
              body="Your event assignments will appear here once a Project Manager adds you to an event."
            />
          ) : (
            data.assignments.map((assignment) => (
              <AssignmentCard
                key={assignment.id}
                assignment={assignment}
                employmentType={data.employee.employmentType}
              />
            ))
          )}
          <Text style={s.note}>
            Team leaders can open their event team to add or register crew, change shifts,
            mark attendance, report breakages and complete vehicle plans for the events they
            lead.
          </Text>
        </>
      ) : loading ? (
        <Spinner label="Loading your events…" />
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  leadStrong: { fontFamily: fontFamily.medium, color: COLORS.text },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.md,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  leaderActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  leaderAction: { flexGrow: 1, flexBasis: 140 },
  date: {
    flexShrink: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    textAlign: 'right',
  },
  name: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    lineHeight: 26,
    color: COLORS.text,
    marginTop: spacing.sm,
  },
  venue: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  fact: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: COLORS.textSecondary },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
    paddingTop: spacing.md,
    marginTop: spacing.md,
  },
  attendance: { flex: 1 },
  attendanceLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  attendanceValue: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  amount: { fontFamily: fontFamily.medium, fontSize: fontSize.md, color: COLORS.text },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
