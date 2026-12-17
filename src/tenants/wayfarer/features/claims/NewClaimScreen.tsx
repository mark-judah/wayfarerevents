import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Input } from '@/src/core/ui/Input';
import { Segmented } from '@/src/core/ui/Segmented';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateRange, todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  createExpenseClaim,
  fetchClaimOptions,
  type ClaimOptions,
  type ClaimShift,
} from '@/src/tenants/wayfarer/api/my-work-api';

const SHIFT_OPTIONS: { value: ClaimShift; label: string }[] = [
  { value: 'Day', label: 'Day' },
  { value: 'Night', label: 'Night' },
  { value: 'Both', label: 'Both' },
];

export function NewClaimScreen() {
  const toast = useToast();
  const [options, setOptions] = useState<ClaimOptions | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [projectId, setProjectId] = useState<string | null>(null);
  const [expenseType, setExpenseType] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [shift, setShift] = useState<ClaimShift>('Day');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchClaimOptions()
      .then((data) => {
        if (!active) return;
        setOptions(data);
        setOptionsLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setOptionsLoading(false);
        setOptionsError(mapAxiosError(err).message);
      });
    return () => {
      active = false;
    };
  }, []);

  const projectOptions = useMemo(
    () =>
      (options?.projects ?? []).map((project) => ({
        label: project.name,
        value: project.id,
        sublabel: `${formatDateRange(project.startDate, project.endDate)} / ${project.status ?? 'Open'}`,
      })),
    [options],
  );

  const expenseTypeOptions = useMemo(
    () => (options?.expenseTypes ?? []).map((name) => ({ label: name, value: name })),
    [options],
  );

  const needsAttendance = useMemo(() => {
    if (!expenseType) return false;
    if (options?.attendanceExpenseTypes && options.attendanceExpenseTypes.length > 0) {
      return options.attendanceExpenseTypes.includes(expenseType);
    }
    return expenseType === 'Food' || expenseType === 'Meals';
  }, [expenseType, options]);

  const amountValue = Number(amount);
  const canSubmit =
    !!projectId &&
    !!expenseType &&
    Number.isFinite(amountValue) &&
    amountValue > 0 &&
    !saving &&
    !optionsLoading;

  const submit = async () => {
    if (!projectId || !expenseType) {
      setError('Choose an event and an expense type.');
      return;
    }
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const claim = await createExpenseClaim({
        project: projectId,
        expenseType,
        amount: amountValue,
        date,
        description,
        shift,
      });
      toast.showSuccess(`Claim ${claim.id} submitted for approval.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const noProjects = !!options && options.projects.length === 0;

  return (
    <Screen
      title="New claim"
      back
      footer={
        <Button
          label="Submit claim"
          onPress={submit}
          loading={saving}
          disabled={!canSubmit || noProjects}
        />
      }
    >
      {optionsLoading ? (
        <Spinner label="Loading your events…" />
      ) : optionsError ? (
        <Alert tone="danger">{optionsError}</Alert>
      ) : options ? (
        <>
          <Text style={s.lead}>
            File an expense for an event you are assigned to. The claim is created as a
            draft and sent to the Project Manager for approval.
          </Text>

          {noProjects ? (
            <Alert tone="warn">
              You have no event assignments yet. Ask the Project Manager to add you to an
              event before filing a claim.
            </Alert>
          ) : (
            <Card title="Expense details">
              <Dropdown
                label="Project / event"
                value={projectId}
                options={projectOptions}
                placeholder="Choose a project"
                onChange={(value) => {
                  setProjectId(value);
                  if (error) setError(null);
                }}
              />
              <Dropdown
                label="Expense type"
                value={expenseType}
                options={expenseTypeOptions}
                placeholder="Choose a type"
                onChange={(value) => {
                  setExpenseType(value);
                  if (error) setError(null);
                }}
              />
              <Input
                label="Amount"
                value={amount}
                onChangeText={(value) => {
                  setAmount(value);
                  if (error) setError(null);
                }}
                placeholder="0"
                keyboardType="decimal-pad"
              />
              <DateSelector value={date} onChange={setDate} maxDate={todayISO()} />
              <Text style={s.fieldLabel}>Shift worked</Text>
              <Segmented<ClaimShift>
                value={shift}
                options={SHIFT_OPTIONS}
                onChange={(next) => {
                  setShift(next);
                  if (error) setError(null);
                }}
              />
              {needsAttendance ? (
                <Alert tone="info">
                  {expenseType} claims are linked to attendance. There must be a Present or
                  Half Day attendance record for you on this event, date and shift. If it was
                  not marked, confirm with your team leader.
                </Alert>
              ) : null}
              <Input
                label="Description"
                value={description}
                onChangeText={setDescription}
                placeholder="What was the expense for?"
                multiline
                style={s.multiline}
              />
            </Card>
          )}

          {error ? <Alert tone="danger">{error}</Alert> : null}

          <Text style={s.note}>
            A project must be selected, and the claim is linked to it. You can claim
            only against events where your employee record is on the event team. Food
            and Meals claims also require matching attendance for the date and shift.
          </Text>
        </>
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
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  fieldLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
