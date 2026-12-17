import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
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
import {
  listCustomers,
  listItems,
  type CatalogItem,
  type Customer,
} from '@/src/tenants/wayfarer/api/costs-api';
import { createQuotation } from '@/src/tenants/wayfarer/api/sales-api';
import {
  newSalesLine,
  SalesLinesEditor,
  salesLinesToInputs,
  type SalesLineRow,
} from './SalesLinesEditor';

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function NewQuotationScreen() {
  const toast = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [quoteDate, setQuoteDate] = useState(todayISO());
  const [validTill, setValidTill] = useState(addDays(todayISO(), 14));
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<SalesLineRow[]>([newSalesLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([listCustomers(), listItems('', { salesOnly: true })])
      .then((result) => {
        if (!active) return;
        setCustomers(result[0].filter((customer) => !customer.disabled));
        setItems(result[1]);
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

  const customerOptions = useMemo(
    () =>
      customers.map((customer) => ({
        value: customer.id,
        label: customer.name,
        sublabel: [customer.customerType, customer.phone].filter(Boolean).join(' · ') || undefined,
      })),
    [customers],
  );

  const submit = async () => {
    setError(null);
    if (!customerId) {
      setError('Choose the customer.');
      return;
    }
    const payloadItems = salesLinesToInputs(lines);
    if (payloadItems.length === 0) {
      setError('Add at least one item.');
      return;
    }
    if (payloadItems.some((line) => !Number.isFinite(line.qty) || line.qty <= 0)) {
      setError('Each line needs a quantity greater than zero.');
      return;
    }
    if (payloadItems.some((line) => line.rate != null && (!Number.isFinite(line.rate) || line.rate < 0))) {
      setError('Each rate must be zero or more.');
      return;
    }
    setSaving(true);
    try {
      const quote = await createQuotation({
        customer: customerId,
        transactionDate: quoteDate,
        validTill,
        remarks: remarks.trim(),
        items: payloadItems,
      });
      toast.showSuccess(`Quotation ${quote.id} created.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New quotation"
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Create quotation" onPress={() => void submit()} loading={saving} />}
    >
      <Text style={s.lead}>
        Prepare a quotation for a customer. It can be turned into a sales order from the
        Sales screen.
      </Text>
      <Card title="Customer and dates">
        <Dropdown
          label="Customer"
          value={customerId}
          options={customerOptions}
          placeholder="Choose a customer"
          onChange={(value) => {
            setCustomerId(value);
            if (error) setError(null);
          }}
        />
        <DateSelector label="Quotation date" value={quoteDate} onChange={setQuoteDate} />
        <DateSelector label="Valid until" value={validTill} onChange={setValidTill} />
        <Input
          label="Notes (optional)"
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Terms or notes for the customer"
          multiline
          style={s.multiline}
        />
      </Card>
      <Card title="Items">
        <SalesLinesEditor lines={lines} items={items} onChange={setLines} />
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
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
  multiline: { minHeight: 80, textAlignVertical: 'top' },
});
