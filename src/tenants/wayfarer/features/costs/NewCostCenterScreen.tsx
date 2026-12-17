import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { createCostCenter, listCostCenters, type CostCenter } from '@/src/tenants/wayfarer/api/costs-api';

export function NewCostCenterScreen() {
  const toast = useToast();
  const [groups, setGroups] = useState<CostCenter[]>([]);
  const [name, setName] = useState('');
  const [parent, setParent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCostCenters({ group: 'groups' })
      .then((data) => {
        if (!active) return;
        setGroups(data);
        const events = data.find((item) => item.name.toLowerCase().includes('event'));
        setParent(events?.id ?? data[0]?.id ?? null);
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

  const options = useMemo(
    () =>
      groups.map((group) => ({
        value: group.id,
        label: group.fullName,
        sublabel: group.company ?? undefined,
      })),
    [groups],
  );

  const submit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Enter the cost centre name.');
      return;
    }
    if (!parent) {
      setError('Choose the parent cost centre group.');
      return;
    }
    const parentGroup = groups.find((group) => group.id === parent);
    setSaving(true);
    try {
      const created = await createCostCenter({
        name: name.trim(),
        parent,
        company: parentGroup?.company ?? undefined,
      });
      toast.showSuccess(`Cost centre ${created.id} created.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New cost centre"
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Add cost centre" onPress={() => void submit()} loading={saving} />}
    >
      <Text style={s.lead}>
        Add a cost centre under a group (for example Events). It can then be used on
        expense claims and purchase orders.
      </Text>
      <Card>
        <Input
          label="Cost centre name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="e.g. Warehouse crew"
          autoCapitalize="words"
        />
        <Dropdown
          label="Parent group"
          value={parent}
          options={options}
          placeholder="Choose a cost centre group"
          onChange={setParent}
        />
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
});
