import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { listSuppliers, saveSupplier } from '@/src/tenants/wayfarer/api/costs-api';

const GROUPS = [
  { value: 'Local', label: 'Local' },
  { value: 'Services', label: 'Services' },
  { value: 'Contractor', label: 'Contractor' },
  { value: 'Raw Material', label: 'Raw Material' },
];

export function NewSupplierScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id ? params.id : '';
  const editing = id !== '';
  const toast = useToast();
  const [name, setName] = useState('');
  const [group, setGroup] = useState('Services');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    listSuppliers()
      .then((data) => {
        if (!active) return;
        const found = data.find((supplier) => supplier.id === id);
        if (found) {
          setName(found.name);
          setGroup(found.supplierGroup ?? 'Services');
          setContactPerson(found.contactPerson ?? '');
          setPhone(found.phone ?? '');
          setEmail(found.email ?? '');
          setLocation(found.location ?? '');
        } else {
          setLoadError('Supplier not found.');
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
      setError('Enter the supplier name.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveSupplier({
        id: id || undefined,
        supplierName: name.trim(),
        supplierGroup: group,
        contactPerson: contactPerson.trim(),
        contactPhone: phone.trim(),
        contactEmail: email.trim(),
        location: location.trim(),
      });
      toast.showSuccess(`Supplier ${saved.name} saved.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={editing ? 'Edit supplier' : 'New supplier'}
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Save supplier" onPress={() => void submit()} loading={saving} />}
    >
      <Card>
        <Input
          label="Supplier name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="Business or person name"
          autoCapitalize="words"
        />
        <Dropdown
          label="Supplier group"
          value={group}
          options={GROUPS}
          searchable={false}
          onChange={setGroup}
        />
        <Input label="Contact person" value={contactPerson} onChangeText={setContactPerson} />
        <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Input
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input label="Location" value={location} onChangeText={setLocation} />
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Text style={s.note}>The supplier can then be selected on purchase orders.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
