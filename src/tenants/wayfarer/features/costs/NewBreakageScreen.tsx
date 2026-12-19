import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
import { COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { canViewCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { fetchCasualList } from '@/src/tenants/wayfarer/api/casuals-api';
import {
  createBreakage,
  listCustomers,
  type BreakageType,
  type CatalogItem,
  type Customer,
} from '@/src/tenants/wayfarer/api/costs-api';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { fetchMyWork } from '@/src/tenants/wayfarer/api/my-work-api';
import { fetchEventTeam, type EventTeamCrew } from '@/src/tenants/wayfarer/api/people-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { mapCasualSummary, type CasualSummary } from '@/src/tenants/wayfarer/lib/casual-mappers';
import { PhotoPicker } from '../shared/PhotoPicker';
import { ItemPicker } from './ItemPicker';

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
  const [teamCrew, setTeamCrew] = useState<EventTeamCrew[]>([]);
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [outsiderName, setOutsiderName] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [outsiderCompany, setOutsiderCompany] = useState('');
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [qty, setQty] = useState('1');
  const [rate, setRate] = useState('');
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
      if (!fixedEvent) {
        fetchEventList({ status: 'All', limit: 200 })
          .then((page) => {
            if (!active) return;
            setEventOptions([
              { value: '', label: 'No event' },
              ...page.data.map((event) => ({ value: event.id, label: event.name ?? event.id })),
            ]);
          })
          .catch(() => {});
      }
      fetchCasualList({ group: 'all', employmentType: 'casual', limit: 200 })
        .then((page) => {
          if (active) setCasuals(page.data.map(mapCasualSummary));
        })
        .catch(() => {});
    } else {
      if (!fixedEvent) {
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
      if (eventId) {
        fetchEventTeam(eventId)
          .then((data) => {
            if (!active) return;
            const crew = data.crew.filter((member) => member.employmentType === 'Casual');
            setTeamCrew(crew);
            setEmployeeId((current) =>
              current && crew.some((member) => member.employee === current) ? current : null,
            );
          })
          .catch(() => {
            if (active) setTeamCrew([]);
          });
      }
    }
    return () => {
      active = false;
    };
  }, [eventId, fixedEvent, isManager]);

  const typeOptions = useMemo(
    () => (isManager ? TYPE_OPTIONS : TYPE_OPTIONS.filter((option) => option.value !== 'Customer')),
    [isManager],
  );

  const casualOptions = useMemo(() => {
    if (isManager) {
      return casuals.map((person) => ({
        value: person.id,
        label: person.name,
        sublabel: [person.phone, person.idNumber].filter(Boolean).join(' · ') || person.id,
      }));
    }
    return teamCrew.map((member) => ({
      value: member.employee,
      label: member.name,
      sublabel:
        [member.phone, member.idNumber].filter(Boolean).join(' · ') || member.employee,
    }));
  }, [casuals, teamCrew, isManager]);

  const amountValue = useMemo(() => {
    const quantity = Number(qty);
    const unitRate = Number(rate);
    if (!Number.isFinite(quantity) || !Number.isFinite(unitRate)) return 0;
    return Math.max(0, quantity * unitRate);
  }, [qty, rate]);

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
    if (!item) {
      setError('Choose the ERP item that was broken.');
      return;
    }
    const quantity = Number(qty);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Enter a quantity greater than zero.');
      return;
    }
    const unitRate = Number(rate);
    if (!Number.isFinite(unitRate) || unitRate <= 0) {
      setError('Enter a rate greater than zero for the item.');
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
        item: item.id,
        qty: quantity,
        rate: unitRate,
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
          options={typeOptions}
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
        <ItemPicker
          label="Item broken"
          value={item}
          onChange={(next) => {
            setItem(next);
            setRate(next && next.standardRate > 0 ? String(next.standardRate) : '');
            if (error) setError(null);
          }}
          placeholder="Search ERP items"
        />
        <View style={s.quantityRow}>
          <View style={s.quantityCol}>
            <Input
              label="Quantity"
              value={qty}
              onChangeText={(value) => {
                setQty(value);
                if (error) setError(null);
              }}
              placeholder="1"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={s.quantityCol}>
            <Input
              label="Rate per unit (KES)"
              value={rate}
              onChangeText={(value) => {
                setRate(value);
                if (error) setError(null);
              }}
              placeholder="0"
              keyboardType="decimal-pad"
            />
          </View>
        </View>
        <View style={s.amountBox}>
          <Text style={s.amountLabel}>Breakage amount</Text>
          <Text style={s.amountValue}>{formatMoney(amountValue)}</Text>
        </View>
        <DateSelector label="Date" value={date} onChange={setDate} maxDate={todayISO()} />
        <Input
          label="Damage notes (optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="What happened or condition of the item"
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
  quantityRow: { flexDirection: 'row', gap: spacing.sm },
  quantityCol: { flex: 1 },
  amountBox: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  amountLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  amountValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.ink,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginBottom: spacing.md,
  },
});
