import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { Card, Alert } from '@/src/core/ui/Card';
import { Dialog } from '@/src/core/ui/Dialog';
import { Segmented } from '@/src/core/ui/Segmented';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { showDialog } from '@/src/core/ui/DialogHost';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateRange, todayISO } from '@/src/core/date';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import {
  fetchEventTeam,
  updateEventCrew,
  type EventTeam,
  type EventTeamCrew,
} from '@/src/tenants/wayfarer/api/people-api';
import {
  fetchEventPayroll,
  runEventPayroll,
  type EventPayroll,
} from '@/src/tenants/wayfarer/api/costs-api';
import { formatDays, formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { StatusChip } from '../shared/StatusChip';
import { useAuthStore } from '@/src/core/auth/store';
import { canViewCosts, resolveRole, ROLE_LABELS } from '@/src/tenants/wayfarer/navigation';
import { EmploymentChip, NoPhotoChip, TeamLeaderChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';
import { VehiclePlanView } from '../gate/VehiclePlanView';

type ShiftValue = 'Day' | 'Night' | 'Both';

function asShift(value: string | null | undefined): ShiftValue {
  return value === 'Night' || value === 'Both' ? value : 'Day';
}

export function TeamScreen({ eventId }: { eventId: string }) {
  const toast = useToast();
  const viewerRole = resolveRole(useAuthStore((s) => s.roles));
  const canManagePayroll = canViewCosts(viewerRole);
  const [team, setTeam] = useState<EventTeam | null>(null);
  const [payroll, setPayroll] = useState<EventPayroll | null>(null);
  const [payrollError, setPayrollError] = useState<string | null>(null);
  const [payrollBusy, setPayrollBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leaderBusy, setLeaderBusy] = useState<string | null>(null);

  const [editingMember, setEditingMember] = useState<EventTeamCrew | null>(null);
  const [termsBusy, setTermsBusy] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [days, setDays] = useState('1');
  const [rate, setRate] = useState('0');
  const [role, setRole] = useState('');
  const [shift, setShift] = useState<ShiftValue>('Day');

  const [shiftMember, setShiftMember] = useState<EventTeamCrew | null>(null);
  const [shiftValue, setShiftValue] = useState<ShiftValue>('Day');
  const [shiftBusy, setShiftBusy] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!eventId) return;
    setError(null);
    try {
      const data = await fetchEventTeam(eventId);
      setTeam(data);
      if (data.viewer.canManageCrew) {
        try {
          setPayroll(await fetchEventPayroll(eventId));
          setPayrollError(null);
        } catch (err) {
          setPayrollError(mapAxiosError(err).message);
        }
      }
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const makeLeader = async (member: EventTeamCrew) => {
    setLeaderBusy(member.employee);
    setError(null);
    try {
      await updateEventCrew({
        eventId,
        employeeId: member.employee,
        isTeamLeader: true,
      });
      toast.showSuccess(`${member.name} is now team leader for this event.`);
      await load();
    } catch (err) {
      const message = mapAxiosError(err).message;
      setError(message);
      toast.showError(message);
    } finally {
      setLeaderBusy(null);
    }
  };

  const openShift = (member: EventTeamCrew) => {
    setShiftMember(member);
    setShiftValue(asShift(member.shift));
    setShiftError(null);
  };

  const saveShift = async () => {
    if (!shiftMember) return;
    setShiftBusy(true);
    setShiftError(null);
    try {
      await updateEventCrew({
        eventId,
        employeeId: shiftMember.employee,
        shift: shiftValue,
      });
      toast.showSuccess(`${shiftMember.name} is now on the ${shiftValue} shift.`);
      setShiftMember(null);
      await load();
    } catch (err) {
      setShiftError(mapAxiosError(err).message);
    } finally {
      setShiftBusy(false);
    }
  };

  const openTerms = (member: EventTeamCrew) => {
    setEditingMember(member);
    setTermsError(null);
    setDays(String(member.days ?? 1));
    setRate(String(member.rate ?? 0));
    setRole(member.role ?? '');
    setShift(asShift(member.shift));
  };

  const saveTerms = async () => {
    if (!editingMember) return;
    const daysValue = Number(days || '0');
    const rateValue = Number(rate || '0');
    if (!Number.isFinite(daysValue) || daysValue < 0) {
      setTermsError('Days must be zero or more.');
      return;
    }
    if (!Number.isFinite(rateValue) || rateValue < 0) {
      setTermsError('Rate per day must be zero or more.');
      return;
    }
    setTermsBusy(true);
    setTermsError(null);
    try {
      await updateEventCrew({
        eventId,
        employeeId: editingMember.employee,
        days: daysValue,
        rate: rateValue,
        role: role.trim(),
        shift,
      });
      toast.showSuccess(`Event terms updated for ${editingMember.name}.`);
      setEditingMember(null);
      await load();
    } catch (err) {
      setTermsError(mapAxiosError(err).message);
    } finally {
      setTermsBusy(false);
    }
  };

  const runPayroll = () => {
    if (!team) return;
    showDialog(
      'Run crew payroll?',
      `This creates and submits salary slips for the ${team.crew.length} crew on this event, deducting any approved internal breakages from this payroll.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Run payroll',
          onPress: async () => {
            setPayrollBusy(true);
            try {
              const result = await runEventPayroll(eventId);
              toast.showSuccess(
                `Payroll ${result.payrollEntry} created · net ${formatMoney(result.totalNet)}.`,
              );
              await load();
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setPayrollBusy(false);
            }
          },
        },
      ],
      { name: 'cash-outline', tone: 'success' },
    );
  };

  if (!eventId) {
    return <Screen title="Event team" back error="No event was chosen." />;
  }

  const canAct = !!team && (team.viewer.canManageCrew || team.viewer.isTeamLeader);
  const leader = team?.crew.find((member) => member.isTeamLeader) ?? null;

  return (
    <Screen
      title="Event team"
      back
      loading={loading && !team}
      error={!team ? error : null}
      onRetry={() => void load()}
      onRefresh={load}
    >
      {team ? (
        <>
          <View style={s.eventBlock}>
            <Text style={s.eyebrow}>Event</Text>
            <Text style={s.eventName} numberOfLines={2}>{team.event.name}</Text>
            <Text style={s.eventMeta} numberOfLines={1}>
              {formatDateRange(team.event.startDate, team.event.endDate)}
              {team.event.venue ? ` · ${team.event.venue}` : ''}
            </Text>
            <View style={s.viewerRow}>
              {team.viewer.isTeamLeader ? <TeamLeaderChip /> : null}
              {team.viewer.canManageCrew ? (
                <StatusChip label={ROLE_LABELS[viewerRole]} tone="success" dot={false} />
              ) : null}
            </View>
          </View>

          {error ? <Alert tone="danger">{error}</Alert> : null}

          {canAct ? (
            <View style={s.actions}>
              <Button
                label="Add existing crew"
                iconLeft="add-circle-outline"
                onPress={() =>
                  router.push({ pathname: '/crew/add', params: { event: eventId } })
                }
                style={s.action}
              />
              <Button
                label="Register new crew"
                iconLeft="person-add-outline"
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/crew/edit', params: { event: eventId } })
                }
                style={s.action}
              />
              <Button
                label="Take attendance"
                iconLeft="checkmark-done-outline"
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/attendance/[id]',
                    params: { id: eventId, date: todayISO() },
                  })
                }
                style={s.action}
              />
              <Button
                label="Report breakage"
                iconLeft="warning-outline"
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/breakage/new', params: { event: eventId } })
                }
                style={s.action}
              />
            </View>
          ) : null}

          <View style={s.listHead}>
            <Text style={s.listTitle}>Team ({team.crew.length})</Text>
            <Text style={s.listNote}>
              {leader ? `Leader: ${leader.name}` : 'No team leader yet'}
            </Text>
          </View>

          {team.crew.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="No one on the team yet"
              body={
                canAct
                  ? 'Add someone already in People, or register a new crew member, then pick a team leader.'
                  : 'The Project Manager will add crew to this event.'
              }
            />
          ) : (
            team.crew.map((member) => (
              <View key={member.employee} style={s.card}>
                <View style={s.row}>
                  <PersonPhoto photo={member.photo} name={member.name} size={48} />
                  <View style={s.body}>
                    <View style={s.nameRow}>
                      <Text style={s.name} numberOfLines={1}>{member.name}</Text>
                      {member.isTeamLeader ? <TeamLeaderChip /> : null}
                    </View>
                    <View style={s.chips}>
                      <EmploymentChip employmentType={member.employmentType} />
                      {!member.hasPhoto ? <NoPhotoChip /> : null}
                    </View>
                    <Text style={s.meta} numberOfLines={1}>
                      {[
                        member.shift === 'Both'
                          ? 'Day + Night'
                          : member.shift
                            ? `${member.shift} shift`
                            : null,
                        member.role,
                        member.phone,
                      ]
                        .filter(Boolean)
                        .join(' · ') || member.employee}
                    </Text>
                    {member.days != null && member.rate != null && member.amount != null ? (
                      <Text style={s.pay} numberOfLines={1}>
                        {formatDays(member.days)} × {formatMoney(member.rate)} ={' '}
                        {formatMoney(member.amount)}
                      </Text>
                    ) : null}
                  </View>
                </View>
                {canAct ? (
                  <View style={s.memberActions}>
                    {team.viewer.canManageCrew && !member.isTeamLeader ? (
                      <Button
                        label="Make team leader"
                        iconLeft="ribbon-outline"
                        size="sm"
                        loading={leaderBusy === member.employee}
                        disabled={leaderBusy != null || termsBusy}
                        onPress={() => void makeLeader(member)}
                        style={s.memberAction}
                      />
                    ) : null}
                    {team.viewer.canManageCrew ? (
                      <Button
                        label="Edit terms"
                        iconLeft="options-outline"
                        size="sm"
                        variant="outline"
                        disabled={leaderBusy != null || termsBusy}
                        onPress={() => openTerms(member)}
                        style={s.memberAction}
                      />
                    ) : (
                      <Button
                        label="Shift"
                        iconLeft="time-outline"
                        size="sm"
                        variant="outline"
                        disabled={shiftBusy}
                        onPress={() => openShift(member)}
                        style={s.memberAction}
                      />
                    )}
                    <Button
                      label="Profile"
                      iconLeft="person-circle-outline"
                      size="sm"
                      variant="outline"
                      onPress={() =>
                        router.push({
                          pathname: '/crew/edit',
                          params: { id: member.employee, event: eventId },
                        })
                      }
                      style={s.memberAction}
                    />
                  </View>
                ) : null}
              </View>
            ))
          )}

          {canAct ? (
            <>
              <View style={s.listHead}>
                <Text style={s.listTitle}>Vehicle plans</Text>
                <Text style={s.listNote}>Confirm arrival and actuals</Text>
              </View>
              <VehiclePlanView projectId={eventId} embedded />
            </>
          ) : null}

          {team.viewer.canManageCrew && canManagePayroll ? (
            <Card title="Payroll">
              {payrollError ? <Alert tone="warn">{payrollError}</Alert> : null}
              {payroll?.payrollEntry ? (
                <>
                  <Text style={s.payrollLine}>
                    Payroll {payroll.payrollEntry.id}
                    {payroll.payrollEntry.status ? ` · ${payroll.payrollEntry.status}` : ''}
                  </Text>
                  {payroll.slips.map((slip) => (
                    <View key={slip.name} style={s.slipRow}>
                      <View style={s.slipBody}>
                        <Text style={s.slipName} numberOfLines={1}>{slip.employeeName}</Text>
                        <Text style={s.meta} numberOfLines={1}>
                          Gross {formatMoney(slip.grossPay)}
                          {slip.breakages > 0 ? ` · breakages ${formatMoney(slip.breakages)}` : ''}
                          {slip.status ? ` · ${slip.status}` : ''}
                        </Text>
                      </View>
                      <Text style={s.slipNet}>{formatMoney(slip.netPay)}</Text>
                    </View>
                  ))}
                  <Button
                    label={`Pay crew · ${formatMoney(
                      payroll.slips.reduce((sum, slip) => sum + slip.netPay, 0),
                    )}`}
                    iconLeft="cash-outline"
                    onPress={() =>
                      router.push({
                        pathname: '/payroll/pay',
                        params: {
                          event: eventId,
                          payrollEntry: payroll.payrollEntry?.id ?? '',
                          amount: String(
                            payroll.slips.reduce((sum, slip) => sum + slip.netPay, 0),
                          ),
                          eventName: team.event.name,
                        },
                      })
                    }
                    style={s.payrollButton}
                  />
                </>
              ) : (
                <>
                  <Text style={s.payrollLine}>
                    Estimated wages:{' '}
                    {formatMoney(
                      team.crew.reduce((sum, member) => sum + (member.amount ?? 0), 0),
                    )}
                  </Text>
                  {payroll && !payroll.canRun && payroll.runBlockReason ? (
                    <Alert tone="warn">{payroll.runBlockReason}</Alert>
                  ) : null}
                  <Button
                    label="Run payroll"
                    iconLeft="cash-outline"
                    loading={payrollBusy}
                    disabled={!!payroll && !payroll.canRun}
                    onPress={runPayroll}
                    style={s.payrollButton}
                  />
                  <Text style={s.note}>
                    Payroll runs after the event ends and pays the days each person attended.
                    Approved internal breakages are deducted here, capped at each person&apos;s wages.
                  </Text>
                </>
              )}
            </Card>
          ) : null}

          <Text style={s.note}>
            A photo is required for each person before attendance can be marked. Team leaders
            can register crew, add existing crew, change shifts, mark attendance, report
            breakages and complete vehicle plans for the events they lead.
          </Text>

          <Dialog
            visible={!!editingMember}
            onClose={() => {
              if (!termsBusy) setEditingMember(null);
            }}
            title={editingMember ? `${editingMember.name} · event terms` : 'Event terms'}
            subtitle="These terms apply to this event only. The person's profile is unchanged."
            busy={termsBusy}
            actions={
              <>
                <Button
                  label="Cancel"
                  variant="ghost"
                  size="sm"
                  disabled={termsBusy}
                  onPress={() => setEditingMember(null)}
                />
                <Button
                  label="Save terms"
                  size="sm"
                  loading={termsBusy}
                  onPress={() => void saveTerms()}
                />
              </>
            }
          >
            <Text style={s.fieldLabel}>Shift for this event</Text>
            <Segmented<ShiftValue>
              value={shift}
              options={[
                { value: 'Day', label: 'Day' },
                { value: 'Night', label: 'Night' },
                { value: 'Both', label: 'Both' },
              ]}
              onChange={(value) => setShift(asShift(value))}
            />
            <Input
              label="Days"
              value={days}
              onChangeText={setDays}
              keyboardType="decimal-pad"
              placeholder="1"
            />
            <Input
              label="Rate per day (KES)"
              value={rate}
              onChangeText={setRate}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            <Input
              label="Role"
              value={role}
              onChangeText={setRole}
              placeholder="e.g. Usher, Stage Crew"
              autoCapitalize="words"
            />
            {termsError ? <Alert tone="danger">{termsError}</Alert> : null}
          </Dialog>

          <Dialog
            visible={!!shiftMember}
            onClose={() => {
              if (!shiftBusy) setShiftMember(null);
            }}
            title={shiftMember ? `${shiftMember.name} · shift` : 'Shift'}
            subtitle="Choose the shift this person works for this event."
            busy={shiftBusy}
            actions={
              <>
                <Button
                  label="Cancel"
                  variant="ghost"
                  size="sm"
                  disabled={shiftBusy}
                  onPress={() => setShiftMember(null)}
                />
                <Button
                  label="Save shift"
                  size="sm"
                  loading={shiftBusy}
                  onPress={() => void saveShift()}
                />
              </>
            }
          >
            <Text style={s.fieldLabel}>Shift for this event</Text>
            <Segmented<ShiftValue>
              value={shiftValue}
              options={[
                { value: 'Day', label: 'Day' },
                { value: 'Night', label: 'Night' },
                { value: 'Both', label: 'Both' },
              ]}
              onChange={(value) => setShiftValue(asShift(value))}
            />
            {shiftError ? <Alert tone="danger">{shiftError}</Alert> : null}
          </Dialog>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  eventBlock: { paddingTop: spacing.sm, marginBottom: spacing.md },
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
    marginTop: 2,
  },
  viewerRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  action: { flexGrow: 1, flexBasis: 150 },
  listHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  listTitle: { fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
  listNote: { flexShrink: 1, fontFamily: fontFamily.regular, fontSize: 12, color: COLORS.textMuted },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  body: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  pay: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  memberActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  memberAction: { flexGrow: 1 },
  fieldLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  payrollLine: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
    marginBottom: spacing.sm,
  },
  slipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  slipBody: { flex: 1, minWidth: 0 },
  slipName: { fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
  slipNet: { fontFamily: fontFamily.monoBold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
  payrollButton: { marginTop: spacing.md },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
});
