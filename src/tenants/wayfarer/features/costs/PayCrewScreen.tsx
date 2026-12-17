import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { payCrewWages } from '@/src/tenants/wayfarer/api/costs-api';

const PAID_FROM_OPTIONS = [
  { value: 'M-Pesa - WCL', label: 'M-Pesa - WCL' },
  { value: 'Cash - WCL', label: 'Cash - WCL' },
];

export function PayCrewScreen() {
  const params = useLocalSearchParams<{
    event?: string;
    payrollEntry?: string;
    amount?: string;
    eventName?: string;
  }>();
  const eventId = typeof params.event === 'string' ? params.event : '';
  const payrollEntry = typeof params.payrollEntry === 'string' ? params.payrollEntry : '';
  const eventName = typeof params.eventName === 'string' ? params.eventName : '';
  const amount = Number(params.amount ?? '0') || 0;
  const toast = useToast();

  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paidFrom, setPaidFrom] = useState('M-Pesa - WCL');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!eventId) {
    return <Screen title="Pay crew" back error="No event was chosen." />;
  }

  const submit = async () => {
    setError(null);
    if (!reference.trim()) {
      setError('Enter the payment reference (M-Pesa bulk code or cheque number).');
      return;
    }
    setSaving(true);
    try {
      const result = await payCrewWages({
        eventId,
        payrollEntry: payrollEntry || undefined,
        paidFrom,
        referenceNo: reference.trim(),
        paymentDate,
      });
      toast.showSuccess(`Crew wages paid (${result.journalEntry}).`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Pay crew"
      back
      footer={<Button label="Pay crew wages" onPress={() => void submit()} loading={saving} />}
    >
      <Card>
        <Text style={s.eyebrow}>Event</Text>
        <Text style={s.title}>{eventName || eventId}</Text>
        {payrollEntry ? <Text style={s.meta}>Payroll {payrollEntry}</Text> : null}
        {amount > 0 ? <Text style={s.amount}>Wages due: KES {Math.round(amount).toLocaleString()}</Text> : null}
      </Card>
      <Card title="Payment details">
        <DateSelector label="Payment date" value={paymentDate} onChange={setPaymentDate} maxDate={todayISO()} />
        <Dropdown
          label="Paid from"
          value={paidFrom}
          options={PAID_FROM_OPTIONS}
          searchable={false}
          onChange={setPaidFrom}
        />
        <Input
          label="Reference"
          value={reference}
          onChangeText={(value) => {
            setReference(value);
            if (error) setError(null);
          }}
          placeholder="M-Pesa bulk code or cheque number"
          autoCapitalize="characters"
        />
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Text style={s.note}>
        Pays the submitted salary slips for this event{"'"}s payroll entry and records the
        payment in the Payments ledger.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  eyebrow: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  title: {
    fontFamily: fontFamily.extraBold,
    fontSize: fontSize.xl,
    color: COLORS.text,
    marginTop: 4,
  },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  amount: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: COLORS.text,
    marginTop: spacing.sm,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
