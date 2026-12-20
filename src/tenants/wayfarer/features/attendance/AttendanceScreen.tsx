import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/src/core/ui/Screen';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DecisionChip } from '@/src/core/ui/DecisionChip';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Segmented } from '@/src/core/ui/Segmented';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { formatDateLong, formatDateRange, todayISO } from '@/src/core/date';
import { borderRadius, COLORS, fontFamily, spacing } from '@/src/core/theme';
import type { AttendanceShift, AttendanceStatus } from '@/src/tenants/wayfarer/api/attendance-api';
import { formatDays, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { useAttendanceStore } from '@/src/tenants/wayfarer/state/attendance-store';
import { StatusChip } from '../shared/StatusChip';
import { EmploymentChip, NoPhotoChip, TeamLeaderChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';

const STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'Present', label: 'Present' },
  { value: 'Half Day', label: 'Half' },
  { value: 'Absent', label: 'Absent' },
];

const SHIFT_OPTIONS: { value: AttendanceShift; label: string }[] = [
  { value: 'Day', label: 'Day shift' },
  { value: 'Night', label: 'Night shift' },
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
  const [shift, setShift] = useState<AttendanceShift>('Day');
  const [selectedDate, setSelectedDate] = useState(date);
  const event = useAttendanceStore((s) => s.event);
  const storeEventId = useAttendanceStore((s) => s.eventId);
  const storeDate = useAttendanceStore((s) => s.date);
  const storeShift = useAttendanceStore((s) => s.shift);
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

  useFocusEffect(
    useCallback(() => {
      if (eventId) load(eventId, selectedDate, shift);
    }, [eventId, load, selectedDate, shift]),
  );

  // The store is shared between event screens; never show the previous event's
  // crew or error for a frame while the new one loads.
  const sameTarget = storeEventId === eventId && storeDate === selectedDate && storeShift === shift;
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

  const markableCrew = shownCrew.filter(
    (member) => !member.conflictProject && member.hasPhoto !== false,
  );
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
      onRetry={() => load(eventId, selectedDate, shift)}
      onRefresh={() => load(eventId, selectedDate, shift)}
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
        <Text style={s.attendanceDate}>Attendance for {formatDateLong(selectedDate)}</Text>
      </View>

      <DateSelector
        label="Attendance date"
        value={selectedDate}
        onChange={setSelectedDate}
        maxDate={todayISO()}
        compact
      />

      <Segmented<AttendanceShift>
        value={shift}
        options={SHIFT_OPTIONS}
        onChange={setShift}
      />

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
        <Text style={s.muted}>
          No one is assigned to the {shift.toLowerCase()} shift on this event team.
        </Text>
      ) : (
        <>
          <View style={s.crewToolbar}>
            <Text style={s.crewTitle}>
              Team ({shownCrew.length})
            </Text>
            <Button
              label={allPresent ? 'All present' : 'Mark all present'}
              variant="outline"
              size="sm"
              iconLeft="checkmark-done-outline"
              disabled={allPresent || loading || markableCrew.length === 0}
              onPress={() => setAllMarks('Present')}
            />
          </View>

          <View style={s.crewList}>
            {shownCrew.map((member, index) => {
              const status = shownMarks[member.employee];
              const missingPhoto = member.hasPhoto === false;
              const metaParts = [
                member.role,
                member.employmentType ? `${member.employmentType}` : null,
                member.rate != null
                  ? `${formatDays(member.days)} / ${formatMoney(member.rate)}/day`
                  : null,
              ].filter(Boolean);
              return (
                <View key={member.employee} style={[s.crewRow, index > 0 && s.divider]}>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/crew/edit',
                        params: { id: member.employee, event: eventId },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Open profile for ${member.name}`}
                    style={({ pressed }) => [s.crewHeader, pressed ? { opacity: 0.8 } : null]}
                  >
                    <PersonPhoto photo={member.photo} name={member.name} size={44} />
                    <View style={s.crewBody}>
                      <Text style={s.crewName} numberOfLines={1}>{member.name}</Text>
                      <View style={s.badgeRow}>
                        <EmploymentChip employmentType={member.employmentType} />
                        {member.shift === 'Both' ? (
                          <StatusChip label="Day + Night" tone="info" dot={false} />
                        ) : null}
                        {member.isTeamLeader ? <TeamLeaderChip /> : null}
                        {missingPhoto ? <NoPhotoChip /> : null}
                      </View>
                      <Text style={s.crewMeta} numberOfLines={1}>
                        {metaParts.join(' / ') || member.employee}
                      </Text>
                    </View>
                    {member.conflictProject ? (
                      <StatusChip label="Other event" tone="warn" />
                    ) : status ? (
                      <StatusChip label={status} tone={STATUS_TONE[status]} />
                    ) : null}
                  </Pressable>
                  {member.conflictProject ? (
                    <Text style={s.conflict}>
                      Already marked on another event that day. It cannot be marked
                      again from this event.
                    </Text>
                  ) : null}
                  {missingPhoto ? (
                    <View style={s.photoMissing}>
                      <Text style={s.conflict}>
                        Add a photo for {member.name} before marking attendance.
                      </Text>
                      <Button
                        label="Add photo"
                        size="sm"
                        variant="outline"
                        iconLeft="camera-outline"
                        onPress={() =>
                          router.push({
                            pathname: '/crew/photo',
                            params: { id: member.employee, event: eventId },
                          })
                        }
                      />
                    </View>
                  ) : null}
                  <View style={s.chips}>
                    {STATUS_OPTIONS.map((option) => (
                      <DecisionChip
                        key={option.value}
                        label={option.label}
                        selected={status === option.value}
                        disabled={!!member.conflictProject || missingPhoto}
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
        Attendance is saved per person, day and shift with this event. A photo is required
        for every person before attendance can be saved. A person assigned to Both gets a
        Day record and a Night record. Changing a submitted day cancels and re-submits it.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  eventBlock: {
    paddingTop: spacing.sm,
    marginBottom: spacing.md,
  },
  eyebrow: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  eventName: {
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    color: COLORS.ink,
  },
  eventMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: spacing.xs,
  },
  attendanceDate: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: spacing.sm,
  },
  shiftTools: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: -spacing.xs, marginBottom: spacing.md },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.md,
  },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: COLORS.divider,
  },
  summaryLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  summaryValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 20,
    lineHeight: 26,
    color: COLORS.ink,
  },
  crewToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  crewTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  crewList: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  crewRow: { paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  crewHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  crewBody: { flex: 1 },
  crewName: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, marginBottom: 2 },
  photoMissing: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  crewMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  chips: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  conflict: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.warn,
    lineHeight: 16,
    marginTop: spacing.xs,
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    paddingVertical: spacing.md,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.lg,
  },
});
