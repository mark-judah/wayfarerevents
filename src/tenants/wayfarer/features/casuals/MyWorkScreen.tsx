import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Spinner } from '@/src/core/ui/Spinner';
import { formatDateRange } from '@/src/core/date';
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

function statusTone(status: string | null): ChipTone {
  const value = (status ?? '').toLowerCase();
  if (value === 'open') return 'open';
  if (value === 'completed') return 'completed';
  if (value === 'cancelled') return 'cancelled';
  return 'neutral';
}

function AssignmentCard({ assignment }: { assignment: MyAssignment }) {
  const attendance = assignment.attendance;
  const marked = attendance.presentDays + attendance.halfDays + attendance.absentDays > 0;

  return (
    <Card>
      <View style={s.topRow}>
        <StatusChip label={assignment.status ?? 'Assigned'} tone={statusTone(assignment.status)} />
        <Text style={s.date}>{formatDateRange(assignment.startDate, assignment.endDate)}</Text>
      </View>
      <Text style={s.name} numberOfLines={2}>{assignment.name}</Text>
      {assignment.venue ? (
        <Text style={s.venue} numberOfLines={1}>{assignment.venue}</Text>
      ) : null}

      <View style={s.facts}>
        <Text style={s.fact}>{assignment.role ?? 'Crew'}</Text>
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
      loading={loading && !data}
      error={!data ? error : null}
      onRetry={load}
      onRefresh={refresh}
    >
      {data ? (
        <>
          <Text style={s.lead}>
            Events where <Text style={s.leadStrong}>{data.employee.name}</Text> is on the crew.
          </Text>
          {error ? <Text style={s.inlineError}>{error}</Text> : null}
          {data.assignments.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No events assigned"
              body="Your crew assignments will appear here once an event manager adds you to an event."
            />
          ) : (
            data.assignments.map((assignment) => (
              <AssignmentCard key={assignment.id} assignment={assignment} />
            ))
          )}
          <Text style={s.note}>
            Your role, days and rate come from the event crew table. This list is read-only.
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
