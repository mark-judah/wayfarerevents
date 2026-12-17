import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { showDialog } from '@/src/core/ui/DialogHost';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { formatDays, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { useCasualDetailStore } from '@/src/tenants/wayfarer/state/casual-detail-store';
import { StatusChip } from '../shared/StatusChip';
import { EmploymentChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';
import { resetCrewPassword } from '@/src/tenants/wayfarer/api/people-api';
import { useAuthStore } from '@/src/core/auth/store';
import { canViewEvents, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { DetailHero, DetailNote, DetailRow, Section, SummaryCard } from '../shared/Detail';

export function CasualDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const canOpenEvent = canViewEvents(role);
  const [resetting, setResetting] = useState(false);

  const detail = useCasualDetailStore((s) => s.detail);
  const loading = useCasualDetailStore((s) => s.loading);
  const error = useCasualDetailStore((s) => s.error);
  const load = useCasualDetailStore((s) => s.load);
  const refresh = useCasualDetailStore((s) => s.refresh);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const state = useCasualDetailStore.getState();
      if (state.id === id && state.detail) void refresh();
      else void load(id);
    }, [id, load, refresh]),
  );

  if (!id) {
    return <Screen title="Person" back error="No person was chosen." />;
  }

  const employee = detail?.employee;

  const confirmReset = () => {
    if (!employee) return;
    showDialog(
      'Reset password?',
      `${employee.name}'s password will be reset to their phone number and they will be asked to change it when they next sign in.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset password',
          onPress: async () => {
            setResetting(true);
            try {
              await resetCrewPassword(employee.id);
              toast.showSuccess(`${employee.name}'s password was reset to their phone number.`);
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setResetting(false);
            }
          },
        },
      ],
      { name: 'key-outline', tone: 'warn' },
    );
  };

  return (
    <Screen
      title="Person"
      back
      loading={loading && !detail}
      error={!detail ? error : null}
      onRetry={() => load(id)}
      onRefresh={refresh}
    >
      {detail && employee ? (
        <>
          <View style={s.photoWrap}>
            <PersonPhoto photo={employee.photo} name={employee.name} size={96} />
          </View>
          <DetailHero
            chips={
              <>
                <StatusChip label={employee.status} tone={employee.statusTone} />
                <EmploymentChip employmentType={employee.employmentType} />
              </>
            }
            title={employee.name}
            subtitle={
              employee.designation
                ? `${employee.id} · ${employee.designation}`
                : employee.id
            }
            meta={[
              ...(employee.location
                ? [{ icon: 'location-outline' as const, text: employee.location }]
                : []),
              ...(employee.phone
                ? [{ icon: 'call-outline' as const, text: employee.phone }]
                : []),
            ]}
          />

          <SummaryCard>
            <View style={s.metricRow}>
              <Metric label="Events" value={String(detail.eventCount)} />
              <Metric label="Worked" value={`${detail.summary.workedDays}d`} />
              <Metric label="Last in" value={detail.summary.lastDateLabel} />
            </View>
            <View style={s.progressTrack}>
              <View
                style={[
                  s.progressFill,
                  {
                    width: `${
                      detail.summary.workedDays > 0
                        ? Math.round(
                            (detail.summary.presentDays / detail.summary.workedDays) * 100,
                          )
                        : 0
                    }%`,
                  },
                ]}
              />
            </View>
            <Text style={s.progressLabel}>
              {detail.summary.presentDays} present · {detail.summary.halfDays} half ·{' '}
              {detail.summary.absentDays} absent
            </Text>
          </SummaryCard>

          <Section title="Employee">
            <DetailRow label="Employment type" value={employee.employmentType} />
            <DetailRow label="Company" value={employee.company ?? '—'} />
            <DetailRow label="Phone" value={employee.phone ?? '—'} />
            <DetailRow label="Email" value={employee.email ?? '—'} />
            <DetailRow label="ID number" value={employee.idNumber ?? '—'} />
            <DetailRow label="Location" value={employee.location ?? '—'} />
            <DetailRow label="Photo" value={employee.photo ? 'Uploaded' : 'Not uploaded'} />
            <DetailRow label="App account" value={employee.hasAccount ? 'Yes' : 'Not yet created'} />
            <DetailRow label="User" value={employee.userId ?? '—'} />
            <DetailRow label="Joined" value={employee.dateOfJoiningLabel} />
          </Section>

          <Section title="Person actions">
            <View style={s.actions}>
              <Button
                label="Edit profile"
                iconLeft="create-outline"
                variant="outline"
                onPress={() => router.push({ pathname: '/crew/edit', params: { id: employee.id } })}
                style={s.actionBtn}
              />
              <Button
                label="Reset password"
                iconLeft="key-outline"
                variant="outline"
                loading={resetting}
                onPress={confirmReset}
                style={s.actionBtn}
              />
            </View>
          </Section>

          {employee.nextOfKin || employee.nextOfKinPhone ? (
            <Section title="Next of kin">
              <DetailRow label="Name" value={employee.nextOfKin ?? '—'} />
              <DetailRow label="Phone" value={employee.nextOfKinPhone ?? '—'} />
            </Section>
          ) : null}

          <Section title="Attendance summary">
            <DetailRow label="Present days" value={String(detail.summary.presentDays)} />
            <DetailRow label="Half days" value={String(detail.summary.halfDays)} />
            <DetailRow label="Absent days" value={String(detail.summary.absentDays)} />
            <DetailRow label="Worked days" value={String(detail.summary.workedDays)} />
            <DetailRow label="Last attendance" value={detail.summary.lastDateLabel} />
          </Section>

          <Section title={`Event history (${detail.assignments.length})`}>
            {detail.assignments.length === 0 ? (
              <Text style={s.muted}>Not assigned to an event.</Text>
            ) : (
              detail.assignments.map((assignment, index) => (
                <Pressable
                  key={`${assignment.id}-${index}`}
                  disabled={!canOpenEvent}
                  accessibilityRole={canOpenEvent ? 'button' : undefined}
                  onPress={
                    canOpenEvent
                      ? () => router.push({ pathname: '/event/[id]', params: { id: assignment.id } })
                      : undefined
                  }
                  style={({ pressed }) => [s.assignment, pressed && canOpenEvent && { opacity: 0.8 }]}
                >
                  <View style={s.assignmentTop}>
                    <Text style={s.assignmentName} numberOfLines={1}>{assignment.name}</Text>
                    <StatusChip label={assignment.status} tone={assignment.statusTone} dot={false} />
                  </View>
                  <Text style={s.assignmentMeta} numberOfLines={1}>
                    {assignment.dateRange} / {assignment.role}
                  </Text>
                  <View style={s.assignmentBottom}>
                    <Text style={s.assignmentMeta}>
                      {formatDays(assignment.days)} / {formatMoney(assignment.rate)}/day
                    </Text>
                    <Text style={s.assignmentAmount}>{formatMoney(assignment.amount)}</Text>
                  </View>
                  <Text style={s.assignmentAttendance}>
                    {assignment.attendance.presentDays} present / {assignment.attendance.halfDays}{' '}
                    half / {assignment.attendance.absentDays} absent
                  </Text>
                </Pressable>
              ))
            )}
          </Section>

          <Section title={`Attendance history (${detail.attendance.length})`}>
            {detail.attendance.length === 0 ? (
              <Text style={s.muted}>No attendance recorded.</Text>
            ) : (
              detail.attendance.slice(0, 100).map((row) => (
                <View key={row.id} style={s.historyRow}>
                  <View style={s.historyBody}>
                    <Text style={s.historyDate}>{row.dateLabel}</Text>
                    <Text style={s.historyEvent} numberOfLines={1}>{row.eventName}</Text>
                  </View>
                  <StatusChip label={row.status} tone={row.statusTone} dot={false} />
                </View>
              ))
            )}
          </Section>

          <DetailNote>
            The event a casual attended comes from Attendance.custom_project. Assignments come
            from the event team table.
          </DetailNote>
        </>
      ) : null}
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.metric}>
      <Text style={s.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.metricLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  photoWrap: { marginBottom: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  actionBtn: { flexGrow: 1, flexBasis: 160 },
  metricRow: { flexDirection: 'row', gap: spacing.md },
  metric: { flex: 1 },
  metricValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.4,
    color: COLORS.text,
  },
  metricLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceVariant,
    overflow: 'hidden',
    marginTop: spacing.lg,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: COLORS.brand,
  },
  progressLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 6,
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    paddingVertical: spacing.sm,
  },
  assignment: {
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  assignmentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  assignmentName: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  assignmentMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  assignmentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  assignmentAmount: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    color: COLORS.text,
  },
  assignmentAttendance: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  historyBody: { flex: 1 },
  historyDate: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.text,
  },
  historyEvent: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
});
