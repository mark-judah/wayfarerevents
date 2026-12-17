import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
import { payExpenseClaim } from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';

const MODES = [
  { value: 'Cash', label: 'Cash' },
  { value: 'M-Pesa', label: 'M-Pesa' },
];

export function PayClaimScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    employeeName?: string;
    amount?: string;
  }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const employeeName = typeof params.employeeName === 'string' ? params.employeeName : '';
  const amount = Number(params.amount ?? '0') || 0;
  const toast = useToast();

  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [mode, setMode] = useState('Cash');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!id) {
    return <Screen title="Pay claim" back error="No claim was chosen." />;
  }

  const submit = async () => {
    setError(null);
    if (mode !== 'Cash' && !reference.trim()) {
      setError(`Enter the payment reference for ${mode}.`);
      return;
    }
    setSaving(true);
    try {
      await payExpenseClaim({
        id,
        paymentDate,
        modeOfPayment: mode,
        referenceNo: reference.trim(),
      });
      toast.showSuccess('Claim paid. The payment is recorded in the ledger.');
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Pay claim"
      back
      footer={<Button label={`Pay ${formatMoney(amount)}`} onPress={() => void submit()} loading={saving} />}
    >
      <Card>
        <Text style={s.eyebrow}>Expense claim</Text>
        <Text style={s.title}>{employeeName || id}</Text>
        <Text style={s.id}>{id}</Text>
        <View style={s.divider} />
        <Text style={s.amountLabel}>Amount to pay</Text>
        <Text style={s.amount}>{formatMoney(amount)}</Text>
      </Card>

      <Card title="Payment details">
        <DateSelector label="Payment date" value={paymentDate} onChange={setPaymentDate} maxDate={todayISO()} />
        <Dropdown
          label="Payment mode"
          value={mode}
          options={MODES}
          searchable={false}
          onChange={(value) => {
            setMode(value);
            if (error) setError(null);
          }}
        />
        <Input
          label={mode === 'Cash' ? 'Reference (optional for cash)' : 'Reference (required)'}
          value={reference}
          onChangeText={(value) => {
            setReference(value);
            if (error) setError(null);
          }}
          placeholder={mode === 'M-Pesa' ? 'M-Pesa transaction code' : 'Receipt / reference number'}
          autoCapitalize="characters"
        />
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        Paying creates a Payment Entry against the approved claim, marks the claim Paid and
        shows the payment date and reference on the casual{"'"}s claim.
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
  id: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginVertical: spacing.md,
  },
  amountLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  amount: {
    fontFamily: fontFamily.extraBold,
    fontSize: 30,
    color: COLORS.text,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
