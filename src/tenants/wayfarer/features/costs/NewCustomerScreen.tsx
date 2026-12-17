import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Input } from '@/src/core/ui/Input';
import { Segmented } from '@/src/core/ui/Segmented';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { listCustomers, saveCustomer } from '@/src/tenants/wayfarer/api/costs-api';

type CustomerType = 'Company' | 'Individual' | 'Partnership';

const TYPE_OPTIONS: { value: CustomerType; label: string }[] = [
  { value: 'Company', label: 'Company' },
  { value: 'Individual', label: 'Individual' },
  { value: 'Partnership', label: 'Partnership' },
];

export function NewCustomerScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id ? params.id : '';
  const editing = id !== '';
  const toast = useToast();

  const [name, setName] = useState('');
  const [type, setType] = useState<CustomerType>('Company');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    listCustomers()
      .then((data) => {
        if (!active) return;
        const found = data.find((customer) => customer.id === id);
        if (found) {
          setName(found.name);
          const foundType = found.customerType;
          if (foundType === 'Individual' || foundType === 'Partnership' || foundType === 'Company') {
            setType(foundType);
          }
          setPhone(found.phone ?? '');
          setEmail(found.email ?? '');
        } else {
          setLoadError('Customer not found.');
        }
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
  }, [id]);

  const submit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Enter the customer name.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveCustomer({
        id: id || undefined,
        customerName: name.trim(),
        customerType: type,
        phone: phone.trim(),
        email: email.trim(),
      });
      toast.showSuccess(`Customer ${saved.name} saved.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={editing ? 'Edit customer' : 'New customer'}
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Save customer" onPress={() => void submit()} loading={saving} />}
    >
      <Card>
        <Input
          label="Customer name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="Person or business name"
          autoCapitalize="words"
        />
        <Text style={s.fieldLabel}>Customer type</Text>
        <Segmented<CustomerType> value={type} options={TYPE_OPTIONS} onChange={setType} />
        <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Input
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Text style={s.note}>Customers can be selected on quotations, sales orders and invoices.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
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
