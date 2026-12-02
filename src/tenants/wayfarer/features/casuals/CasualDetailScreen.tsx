import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { formatDays, formatMoney, initials } from '@/src/tenants/wayfarer/lib/format';
import { useCasualDetailStore } from '@/src/tenants/wayfarer/state/casual-detail-store';
import { StatusChip } from '../shared/StatusChip';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function CasualDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;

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
    return <Screen title="Casual" back error="No casual was chosen." />;
  }

  return (
    <Screen
      title="Casual"
      back
      loading={loading && !detail}
      error={!detail ? error : null}
      onRetry={() => load(id)}
      onRefresh={refresh}
    >
      {detail ? (
        <>
          <View style={s.hero}>
            <View style={s.heroRow}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{initials(detail.employee.name)}</Text>
              </View>
              <View style={s.heroBody}>
                <Text style={s.heroName} numberOfLines={2}>{detail.employee.name}</Text>
                <Text style={s.heroMeta} numberOfLines={1}>
                  {detail.employee.id}
                  {detail.employee.designation ? ` / ${detail.employee.designation}` : ''}
                </Text>
              </View>
              <StatusChip
                label={detail.employee.status}
                tone={detail.employee.statusTone}
                inverse
              />
            </View>
            <View style={s.heroStats}>
              <View style={s.heroStat}>
                <Text style={s.heroStatLabel}>Events</Text>
                <Text style={s.heroStatValue}>{detail.eventCount}</Text>
              </View>
              <View style={s.heroStat}>
                <Text style={s.heroStatLabel}>Worked</Text>
                <Text style={s.heroStatValue}>{detail.summary.workedDays}d</Text>
              </View>
              <View style={s.heroStat}>
                <Text style={s.heroStatLabel}>Last in</Text>
                <Text style={s.heroStatValue} numberOfLines={1}>
                  {detail.summary.lastDateLabel}
                </Text>
              </View>
            </View>
          </View>

          <Card title="Employee">
            <InfoRow label="Company" value={detail.employee.company ?? '—'} />
            {detail.employee.phone ? <InfoRow label="Phone" value={detail.employee.phone} /> : null}
            {detail.employee.email ? <InfoRow label="Email" value={detail.employee.email} /> : null}
            {detail.employee.idNumber ? <InfoRow label="ID number" value={detail.employee.idNumber} /> : null}
            {detail.employee.location ? <InfoRow label="Location" value={detail.employee.location} /> : null}
            {detail.employee.userId ? <InfoRow label="User" value={detail.employee.userId} /> : null}
            <InfoRow label="Joined" value={detail.employee.dateOfJoiningLabel} />
          </Card>

          {detail.employee.nextOfKin || detail.employee.nextOfKinPhone ? (
            <Card title="Next of kin">
              {detail.employee.nextOfKin ? (
                <InfoRow label="Name" value={detail.employee.nextOfKin} />
              ) : null}
              {detail.employee.nextOfKinPhone ? (
                <InfoRow label="Phone" value={detail.employee.nextOfKinPhone} />
              ) : null}
            </Card>
          ) : null}

          <Card title="Attendance">
            <InfoRow label="Present days" value={String(detail.summary.presentDays)} />
            <InfoRow label="Half days" value={String(detail.summary.halfDays)} />
            <InfoRow label="Absent days" value={String(detail.summary.absentDays)} />
            <InfoRow label="Worked days" value={String(detail.summary.workedDays)} />
            <InfoRow label="Last attendance" value={detail.summary.lastDateLabel} />
          </Card>

          <Card title={`Event assignments (${detail.assignments.length})`}>
            {detail.assignments.length === 0 ? (
              <Text style={s.muted}>Not assigned to an event.</Text>
            ) : (
              detail.assignments.map((assignment, index) => (
                <Pressable
                  key={`${assignment.id}-${index}`}
                  onPress={() =>
                    router.push({ pathname: '/event/[id]', params: { id: assignment.id } })
                  }
                  style={({ pressed }) => [
                    s.assignment,
                    index > 0 && s.rowDivider,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={s.assignmentTop}>
                    <Text style={s.assignmentName} numberOfLines={1}>{assignment.name}</Text>
                    <StatusChip label={assignment.status} tone={assignment.statusTone} />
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
          </Card>

          <Card title={`Attendance history (${detail.attendance.length})`}>
            {detail.attendance.length === 0 ? (
              <Text style={s.muted}>No attendance recorded.</Text>
            ) : (
              detail.attendance.slice(0, 100).map((row, index) => (
                <View key={row.id} style={[s.historyRow, index > 0 && s.rowDivider]}>
                  <View style={s.historyBody}>
                    <Text style={s.historyDate}>{row.dateLabel}</Text>
                    <Text style={s.historyEvent} numberOfLines={1}>{row.eventName}</Text>
                  </View>
                  <StatusChip label={row.status} tone={row.statusTone} />
                </View>
              ))
            )}
          </Card>

          <Text style={s.note}>
            The event a casual attended comes from Attendance.custom_project. Assignments
            come from the event&apos;s crew table.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: COLORS.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    color: COLORS.onPrimaryContainer,
  },
  heroBody: { flex: 1 },
  heroName: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xl,
    lineHeight: 32,
    color: COLORS.heroText,
  },
  heroMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.heroMuted,
    marginTop: 1,
  },
  heroStats: {
    flexDirection: 'row',
    gap: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 253, 248, 0.18)',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
  },
  heroStat: { flex: 1 },
  heroStatLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.heroAccent,
  },
  heroStatValue: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.lg,
    color: COLORS.heroText,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  infoLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  infoValue: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    textAlign: 'right',
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    paddingVertical: spacing.xs,
  },
  assignment: { paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  assignmentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  assignmentName: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: COLORS.text,
  },
  assignmentMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  assignmentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  assignmentAmount: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  assignmentAttendance: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  historyBody: { flex: 1 },
  historyDate: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  historyEvent: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
