import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/src/core/ui/Screen';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DecisionChip } from '@/src/core/ui/DecisionChip';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { formatDateLong, formatDateRange } from '@/src/core/date';
import { borderRadius, COLORS, fontFamily, fontSize, shadow, spacing } from '@/src/core/theme';
import type { AttendanceStatus } from '@/src/tenants/wayfarer/api/attendance-api';
import { formatDays, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { useAttendanceStore } from '@/src/tenants/wayfarer/state/attendance-store';
import { StatusChip } from '../shared/StatusChip';

const STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'Present', label: 'Present' },
  { value: 'Half Day', label: 'Half' },
  { value: 'Absent', label: 'Absent' },
];

const STATUS_TONE = {
  Present: 'success',
  'Half Day': 'warn',
  Absent: 'danger',
} as const;

function SummaryCell({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <View style={s.summaryCell}>
      <Text style={[s.summaryValue, tone ? { color: tone } : null]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </View>
  );
}

export function AttendanceScreen({ eventId, date }: { eventId: string; date: string }) {
  const toast = useToast();
  const event = useAttendanceStore((s) => s.event);
  const storeEventId = useAttendanceStore((s) => s.eventId);
  const storeDate = useAttendanceStore((s) => s.date);
  const crew = useAttendanceStore((s) => s.crew);
  const marks = useAttendanceStore((s) => s.marks);
  const loading = useAttendanceStore((s) => s.loading);
  const saving = useAttendanceStore((s) => s.saving);
  const error = useAttendanceStore((s) => s.error);
  const dirty = useAttendanceStore((s) => s.dirty);
  const load = useAttendanceStore((s) => s.load);
  const setMark = useAttendanceStore((s) => s.setMark);
  const setAllMarks = useAttendanceStore((s) => s.setAllMarks);
  const save = useAttendanceStore((s) => s.save);

  useEffect(() => {
    if (eventId) load(eventId, date);
  }, [date, eventId, load]);

  // The store is shared between event screens; never show the previous event's
  // crew or error for a frame while the new one loads.
  const sameTarget = storeEventId === eventId && storeDate === date;
  const shownEvent = sameTarget ? event : null;
  const shownCrew = sameTarget ? crew : [];
  const shownMarks = sameTarget ? marks : {};
  const shownError = sameTarget ? error : null;

  const summary = { present: 0, half: 0, absent: 0, unmarked: 0 };
  for (const member of shownCrew) {
    const status = shownMarks[member.employee];
    if (status === 'Present') summary.present += 1;
    else if (status === 'Half Day') summary.half += 1;
    else if (status === 'Absent') summary.absent += 1;
    else summary.unmarked += 1;
  }

  const markableCrew = shownCrew.filter((member) => !member.conflictProject);
  const allPresent =
    markableCrew.length > 0 &&
    markableCrew.every((member) => shownMarks[member.employee] === 'Present');

  const onSave = async () => {
    const result = await save();
    if (result.ok) {
      toast.showSuccess(
        `${result.saved ?? 0} attendance ${result.saved === 1 ? 'row' : 'rows'} saved.`,
      );
    } else {
      toast.showError(result.error ?? 'Attendance could not be saved.');
    }
  };

  if (!eventId) {
    return <Screen title="Attendance" back error="No event was chosen." />;
  }

  return (
    <Screen
      title="Mark attendance"
      back
      loading={!shownEvent && !shownError}
      error={!shownEvent && shownError ? shownError : null}
      onRetry={() => load(eventId, date)}
      onRefresh={() => load(eventId, date)}
      footer={
        <Button
          label={dirty ? 'Save attendance' : 'No changes'}
          onPress={onSave}
          loading={saving}
          disabled={!dirty || shownCrew.length === 0 || loading}
        />
      }
    >
      <View style={s.eventBlock}>
        <Text style={s.eyebrow}>Event</Text>
        <Text style={s.eventName} numberOfLines={2}>{shownEvent?.name ?? eventId}</Text>
        <Text style={s.eventMeta} numberOfLines={1}>
          {formatDateRange(shownEvent?.startDate, shownEvent?.endDate)}
        </Text>
        <Text style={s.attendanceDate}>Attendance for {formatDateLong(date)}</Text>
      </View>

      <View style={s.summary}>
        <SummaryCell label="Present" value={summary.present} tone={COLORS.success} />
        <View style={s.summaryDivider} />
        <SummaryCell label="Half" value={summary.half} tone={COLORS.warn} />
        <View style={s.summaryDivider} />
        <SummaryCell label="Absent" value={summary.absent} tone={COLORS.danger} />
        <View style={s.summaryDivider} />
        <SummaryCell label="Unmarked" value={summary.unmarked} tone={COLORS.textSecondary} />
      </View>

      {shownError && shownEvent ? <Alert tone="danger">{shownError}</Alert> : null}

      {loading && shownCrew.length === 0 ? (
        <SkeletonRows count={4} />
      ) : shownCrew.length === 0 ? (
        <Text style={s.muted}>No crew is attached to this event.</Text>
      ) : (
        <>
          <View style={s.crewToolbar}>
            <Text style={s.crewTitle}>
              Crew ({shownCrew.length})
            </Text>
            <Button
              label={allPresent ? 'All present' : 'Mark all present'}
              variant="outline"
              size="sm"
              iconLeft="checkmark-done-outline"
              disabled={allPresent || loading}
              onPress={() => setAllMarks('Present')}
            />
          </View>

          <View style={s.crewList}>
            {shownCrew.map((member, index) => {
              const status = shownMarks[member.employee];
              return (
                <View key={member.employee} style={[s.crewRow, index > 0 && s.divider]}>
                  <View style={s.crewHeader}>
                    <View style={s.crewBody}>
                      <Text style={s.crewName} numberOfLines={1}>{member.name}</Text>
                      <Text style={s.crewMeta} numberOfLines={1}>
                        {member.role ?? 'Crew'} / {formatDays(member.days)} /{' '}
                        {formatMoney(member.rate)}/day
                      </Text>
                    </View>
                    {member.conflictProject ? (
                      <StatusChip label="Other event" tone="warn" />
                    ) : status ? (
                      <StatusChip label={status} tone={STATUS_TONE[status]} />
                    ) : null}
                  </View>
                  {member.conflictProject ? (
                    <Text style={s.conflict}>
                      Already marked on another event that day. It cannot be marked
                      again from this event.
                    </Text>
                  ) : null}
                  <View style={s.chips}>
                    {STATUS_OPTIONS.map((option) => (
                      <DecisionChip
                        key={option.value}
                        label={option.label}
                        selected={status === option.value}
                        disabled={!!member.conflictProject}
                        onPress={() => setMark(member.employee, option.value)}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}

      <Text style={s.note}>
        Attendance is saved per person per day with this event in
        Attendance.custom_project. Changing a submitted day cancels and re-submits it.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  eventBlock: {
    backgroundColor: COLORS.hero,
    borderRadius: 24,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  eyebrow: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.heroAccent,
    marginBottom: 2,
  },
  eventName: {
    fontFamily: fontFamily.extraBold,
    fontSize: 24,
    lineHeight: 28,
    color: COLORS.heroText,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.heroMuted,
    marginTop: 2,
  },
  attendanceDate: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    color: COLORS.heroAccent,
    marginTop: spacing.sm,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: COLORS.divider,
  },
  summaryLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  summaryValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 22,
    lineHeight: 27,
    color: COLORS.text,
  },
  crewToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  crewTitle: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  crewList: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.xl,
    paddingHorizontal: 16,
    marginBottom: spacing.sm,
    ...shadow.sm,
  },
  crewRow: { paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  crewHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  crewBody: { flex: 1 },
  crewName: { fontFamily: fontFamily.semiBold, fontSize: 14, color: COLORS.text },
  crewMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  chips: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  conflict: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.warn,
    lineHeight: 16,
    marginTop: spacing.xs,
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    paddingVertical: spacing.md,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.lg,
  },
});
