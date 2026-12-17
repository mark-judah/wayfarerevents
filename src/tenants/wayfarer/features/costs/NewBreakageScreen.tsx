import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { Segmented } from '@/src/core/ui/Segmented';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { canViewCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { fetchCasualList } from '@/src/tenants/wayfarer/api/casuals-api';
import {
  createBreakage,
  listCustomers,
  type BreakageType,
  type Customer,
} from '@/src/tenants/wayfarer/api/costs-api';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { fetchMyWork } from '@/src/tenants/wayfarer/api/my-work-api';
import { mapCasualSummary, type CasualSummary } from '@/src/tenants/wayfarer/lib/casual-mappers';
import { PhotoPicker } from '../shared/PhotoPicker';

const TYPE_OPTIONS: { value: BreakageType; label: string }[] = [
  { value: 'Internal', label: 'Internal' },
  { value: 'External', label: 'External' },
  { value: 'Customer', label: 'Customer' },
];

export function NewBreakageScreen() {
  const params = useLocalSearchParams<{ event?: string }>();
  const fixedEvent = typeof params.event === 'string' ? params.event : '';
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const isManager = canViewCasuals(role);

  const [type, setType] = useState<BreakageType>('Internal');
  const [eventId, setEventId] = useState(fixedEvent);
  const [eventOptions, setEventOptions] = useState<{ value: string; label: string }[]>([]);
  const [casuals, setCasuals] = useState<CasualSummary[]>([]);
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [outsiderName, setOutsiderName] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [outsiderCompany, setOutsiderCompany] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (isManager) {
      listCustomers()
        .then((data) => {
          if (active) setCustomers(data.filter((customer) => !customer.disabled));
        })
        .catch(() => {});
    }
    if (!fixedEvent) {
      if (isManager) {
        fetchEventList({ status: 'All', limit: 200 })
          .then((page) => {
            if (!active) return;
            setEventOptions([
              { value: '', label: 'No event' },
              ...page.data.map((event) => ({ value: event.id, label: event.name ?? event.id })),
            ]);
          })
          .catch(() => {});
      } else {
        fetchMyWork()
          .then((work) => {
            if (!active) return;
            const led = work.assignments
              .filter((assignment) => assignment.isTeamLeader === true)
              .map((assignment) => ({ value: assignment.id, label: assignment.name }));
            setEventOptions(led);
            if (led.length > 0 && !eventId) setEventId(led[0].value);
          })
          .catch(() => {});
      }
    }
    if (isManager || fixedEvent) {
      fetchCasualList({ group: 'all', employmentType: 'casual', limit: 200 })
        .then((page) => {
          if (active) setCasuals(page.data.map(mapCasualSummary));
        })
        .catch(() => {});
    } else {
      fetchCasualList({ group: 'all', employmentType: 'casual', limit: 200 })
        .then((page) => {
          if (active) setCasuals(page.data.map(mapCasualSummary));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [eventId, fixedEvent, isManager]);

  const casualOptions = useMemo(
    () =>
      casuals.map((person) => ({
        value: person.id,
        label: person.name,
        sublabel: [person.phone, person.idNumber].filter(Boolean).join(' · ') || person.id,
      })),
    [casuals],
  );

  const submit = async () => {
    setError(null);
    if (!isManager && !eventId) {
      setError('Choose the event this breakage belongs to.');
      return;
    }
    if (type === 'Internal' && !employeeId) {
      setError('Choose the casual who caused the breakage.');
      return;
    }
    if (type === 'External' && !outsiderName.trim()) {
      setError('Enter the outsider or company name.');
      return;
    }
    if (type === 'Customer' && !customerId) {
      setError('Choose the customer.');
      return;
    }
    const amountValue = Number(amount);
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    setSaving(true);
    try {
      const created = await createBreakage({
        breakageType: type,
        employee: type === 'Internal' ? employeeId : null,
        outsiderName: type === 'External' ? outsiderName.trim() : undefined,
        outsiderCompany: type === 'External' ? outsiderCompany.trim() : undefined,
        customer: type === 'Customer' ? customerId : undefined,
        project: eventId || null,
        amount: amountValue,
        breakageDate: date,
        description: description.trim(),
        photo,
      });
      toast.showSuccess(
        type === 'Internal'
          ? `Breakage ${created.id} recorded. It will be deducted after Project Manager approval.`
          : type === 'Customer'
            ? `Customer breakage ${created.id} recorded. Approve it, then charge the customer.`
            : `External breakage ${created.id} recorded.`,
      );
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Report breakage"
      back
      footer={<Button label="Record breakage" onPress={() => void submit()} loading={saving} />}
    >
      <Card title="Breakage">
        <Segmented<BreakageType>
          value={type}
          options={TYPE_OPTIONS}
          onChange={(value) => {
            setType(value);
            if (error) setError(null);
          }}
        />
        {!fixedEvent ? (
          <Dropdown
            label={isManager ? 'Event (optional)' : 'Event'}
            value={eventId}
            options={eventOptions}
            placeholder="Choose the event"
            onChange={setEventId}
          />
        ) : null}
        {type === 'Internal' ? (
          <Dropdown
            label="Casual"
            value={employeeId}
            options={casualOptions}
            placeholder="Choose the casual"
            onChange={(value) => {
              setEmployeeId(value);
              if (error) setError(null);
            }}
          />
        ) : type === 'External' ? (
          <>
            <Input
              label="Outsider name"
              value={outsiderName}
              onChangeText={(value) => {
                setOutsiderName(value);
                if (error) setError(null);
              }}
              placeholder="Person or company not in the company"
              autoCapitalize="words"
            />
            <Input
              label="Outsider company (optional)"
              value={outsiderCompany}
              onChangeText={setOutsiderCompany}
              placeholder="Company name"
              autoCapitalize="words"
            />
          </>
        ) : (
          <Dropdown
            label="Customer"
            value={customerId}
            options={customers.map((customer) => ({
              value: customer.id,
              label: customer.name,
              sublabel: customer.phone ?? customer.email ?? undefined,
            }))}
            placeholder="Choose the customer to charge"
            onChange={(value) => {
              setCustomerId(value);
              if (error) setError(null);
            }}
          />
        )}
        <Input
          label="Amount (KES)"
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (error) setError(null);
          }}
          placeholder="0"
          keyboardType="decimal-pad"
        />
        <DateSelector label="Date" value={date} onChange={setDate} maxDate={todayISO()} />
        <Input
          label="What was broken?"
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the item and damage"
          multiline
          style={s.multiline}
        />
      </Card>
      <Card title="Photo (optional)">
        <PhotoPicker value={photo} name="Breakage" onChange={setPhoto} />
      </Card>
      {type === 'Internal' ? (
        <Text style={s.note}>
          Internal breakages are approved by the Project Manager, then deducted from the
          casual{"'"}s next payroll (capped at that payroll{"'"}s wages, remainder carried forward).
          External breakages are recorded only and never deducted from a casual{"'"}s pay.
        </Text>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginBottom: spacing.md,
  },
});
