import { useEffect, useMemo, useState } from 'react';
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
import { listCustomers, type Customer } from '@/src/tenants/wayfarer/api/costs-api';
import {
  createCustomerReceipt,
  fetchReceivables,
  type Receivable,
} from '@/src/tenants/wayfarer/api/sales-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';

const MODES = [
  { value: 'M-Pesa', label: 'M-Pesa' },
  { value: 'Cash', label: 'Cash' },
];

export function NewReceiptScreen() {
  const params = useLocalSearchParams<{
    customer?: string;
    invoice?: string;
    amount?: string;
  }>();
  const presetCustomer = typeof params.customer === 'string' && params.customer ? params.customer : null;
  const presetInvoice = typeof params.invoice === 'string' ? params.invoice : '';
  const presetAmount = typeof params.amount === 'string' ? params.amount : '';
  const toast = useToast();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState<string | null>(presetCustomer);
  const [invoiceId, setInvoiceId] = useState(presetInvoice);
  const [openInvoices, setOpenInvoices] = useState<Receivable[]>([]);
  const [amount, setAmount] = useState(presetAmount);
  const [mode, setMode] = useState('M-Pesa');
  const [reference, setReference] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayISO());
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCustomers()
      .then((data) => {
        if (!active) return;
        setCustomers(data.filter((customer) => !customer.disabled));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(mapAxiosError(err).message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!customerId) return;
    let active = true;
    fetchReceivables(customerId)
      .then((data) => {
        if (active) setOpenInvoices(data.invoices);
      })
      .catch(() => {
        if (active) setOpenInvoices([]);
      });
    return () => {
      active = false;
    };
  }, [customerId]);

  const customerOptions = useMemo(
    () =>
      customers.map((customer) => ({
        value: customer.id,
        label: customer.name,
        sublabel: [customer.customerType, customer.phone].filter(Boolean).join(' · ') || undefined,
      })),
    [customers],
  );
  const invoiceOptions = useMemo(
    () => [
      { value: '', label: 'Auto-allocate to oldest open invoices' },
      ...openInvoices.map((invoice) => ({
        value: invoice.id,
        label: invoice.id,
        sublabel: `${formatMoney(invoice.outstandingAmount)} due · ${
          invoice.dueDate ? `due ${invoice.dueDate}` : invoice.date ?? ''
        }`,
      })),
    ],
    [openInvoices],
  );

  const submit = async () => {
    setError(null);
    if (!customerId) {
      setError('Choose the customer.');
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (mode !== 'Cash' && !reference.trim()) {
      setError(`Enter the payment reference for ${mode}.`);
      return;
    }
    setSaving(true);
    try {
      const receipt = await createCustomerReceipt({
        customer: customerId,
        amount: value,
        modeOfPayment: mode,
        referenceNo: reference.trim(),
        postingDate: receiptDate,
        salesInvoice: invoiceId || null,
        remarks: remarks.trim(),
      });
      const advance =
        receipt.unallocatedAmount > 0.005
          ? ` ${formatMoney(receipt.unallocatedAmount)} is unallocated (customer advance).`
          : '';
      toast.showSuccess(
        `Receipt ${receipt.id} recorded for ${formatMoney(receipt.amount)}.${advance}`,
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
      title="Record customer receipt"
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Record receipt" onPress={() => void submit()} loading={saving} />}
    >
      <Card title="Receipt">
        <Dropdown
          label="Customer"
          value={customerId}
          options={customerOptions}
          placeholder="Choose a customer"
          onChange={(value) => {
            setCustomerId(value || null);
            setInvoiceId('');
            setAmount('');
            setOpenInvoices([]);
            if (error) setError(null);
          }}
        />
        <Dropdown
          label="Apply to invoice (optional)"
          value={invoiceId}
          options={invoiceOptions}
          searchable={false}
          onChange={(value) => {
            setInvoiceId(value);
            const found = openInvoices.find((invoice) => invoice.id === value);
            if (found) setAmount(String(found.outstandingAmount));
            if (error) setError(null);
          }}
        />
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
        <Dropdown
          label="Received into"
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
          placeholder={mode === 'M-Pesa' ? 'M-Pesa transaction code' : 'Receipt number'}
          autoCapitalize="characters"
        />
        <DateSelector label="Receipt date" value={receiptDate} onChange={setReceiptDate} maxDate={todayISO()} />
        <Input
          label="Notes (optional)"
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Notes for the receipt"
          multiline
          style={s.multiline}
        />
      </Card>
      <Text style={s.note}>
        With no invoice chosen, the receipt is allocated to the customer{"'"}s oldest open
        invoices first; any remainder is recorded as a customer advance. The receipt also
        appears under Costs → Payments as money in.
      </Text>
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
