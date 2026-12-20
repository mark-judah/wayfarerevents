import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dialog } from '@/src/core/ui/Dialog';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { FilterPills } from '@/src/core/ui/FilterPills';
import { Input } from '@/src/core/ui/Input';
import { SearchField } from '@/src/core/ui/SearchField';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { useAuthStore } from '@/src/core/auth/store';
import { canViewContacts, resolveRole } from '@/src/tenants/wayfarer/navigation';
import {
  listCostCenters,
  listCustomers,
  listItems,
  listSuppliers,
  type CatalogItem,
  type CostCenter,
  type Customer,
  type Supplier,
} from '@/src/tenants/wayfarer/api/costs-api';
import {
  createGateOption,
  fetchGateOptions,
  fetchVehicles,
  type GateOptionKind,
  type GateOptions,
  type VehicleRecord,
} from '@/src/tenants/wayfarer/api/gate-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { StatusChip } from '../shared/StatusChip';
import { ListCard, ListMeta, ListTitle, ListTop } from '../shared/List';
import { HeaderIconButton, SettingsButton } from '../shared/HeaderIconButton';
import { ShiftSettingsScreen } from '../attendance/ShiftSettingsScreen';

type MasterView =
  | 'items'
  | 'customers'
  | 'suppliers'
  | 'vehicles'
  | 'centres'
  | 'event_types'
  | 'purposes'
  | 'person_types'
  | 'tools'
  | 'vehicle_purposes'
  | 'shifts';

type OptionView =
  | 'event_types'
  | 'purposes'
  | 'person_types'
  | 'tools'
  | 'vehicle_purposes';

const VIEW_OPTIONS: { value: MasterView; label: string }[] = [
  { value: 'items', label: 'Items' },
  { value: 'customers', label: 'Customers' },
  { value: 'suppliers', label: 'Suppliers' },
  { value: 'vehicles', label: 'Vehicles' },
  { value: 'centres', label: 'Cost centres' },
  { value: 'event_types', label: 'Event types' },
  { value: 'purposes', label: 'Visit purposes' },
  { value: 'person_types', label: 'Person types' },
  { value: 'tools', label: 'Tools declared' },
  { value: 'vehicle_purposes', label: 'Vehicle purposes' },
  { value: 'shifts', label: 'Shift times' },
];

const OPTION_VIEW_CONFIG: Record<
  OptionView,
  { label: string; singular: string; kind: GateOptionKind; field: keyof GateOptions }
> = {
  event_types: {
    label: 'Event types',
    singular: 'event type',
    kind: 'event_type',
    field: 'eventTypes',
  },
  purposes: {
    label: 'Visit purposes',
    singular: 'visit purpose',
    kind: 'purpose',
    field: 'purposes',
  },
  person_types: {
    label: 'Person types',
    singular: 'person type',
    kind: 'person_type',
    field: 'personTypes',
  },
  tools: {
    label: 'Tools declared',
    singular: 'tool',
    kind: 'tool',
    field: 'tools',
  },
  vehicle_purposes: {
    label: 'Vehicle purposes',
    singular: 'vehicle purpose',
    kind: 'vehicle_purpose',
    field: 'vehiclePurposes',
  },
};

function isOptionView(view: MasterView): view is OptionView {
  return (
    view === 'event_types' ||
    view === 'purposes' ||
    view === 'person_types' ||
    view === 'tools' ||
    view === 'vehicle_purposes'
  );
}

export function MasterDataScreen() {
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const showContacts = canViewContacts(role);
  const [view, setView] = useState<MasterView>('items');
  const [q, setQ] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [centres, setCentres] = useState<CostCenter[]>([]);
  const [gateOptions, setGateOptions] = useState<GateOptions | null>(null);

  const [addingOpen, setAddingOpen] = useState(false);
  const [newValue, setNewValue] = useState('');
  const [optionError, setOptionError] = useState<string | null>(null);
  const [optionSaving, setOptionSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setReloadKey((value) => value + 1);
    }, []),
  );

  useEffect(() => {
    if (view === 'shifts') return;
    let active = true;
    const timer = setTimeout(
      () => {
        if (isOptionView(view)) {
          fetchGateOptions()
            .then((data) => {
              if (active) {
                setGateOptions(data);
                setError(null);
              }
            })
            .catch((err) => {
              if (active) setError(mapAxiosError(err).message);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
          return;
        }
        if (view === 'items') {
          listItems(q)
            .then((data) => {
              if (active) {
                setItems(data);
                setError(null);
              }
            })
            .catch((err) => {
              if (active) setError(mapAxiosError(err).message);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        } else if (view === 'customers') {
          listCustomers(q)
            .then((data) => {
              if (active) {
                setCustomers(data);
                setError(null);
              }
            })
            .catch((err) => {
              if (active) setError(mapAxiosError(err).message);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        } else if (view === 'suppliers') {
          listSuppliers(q)
            .then((data) => {
              if (active) {
                setSuppliers(data);
                setError(null);
              }
            })
            .catch((err) => {
              if (active) setError(mapAxiosError(err).message);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        } else if (view === 'vehicles') {
          fetchVehicles(q)
            .then((data) => {
              if (active) {
                setVehicles(data);
                setError(null);
              }
            })
            .catch((err) => {
              if (active) setError(mapAxiosError(err).message);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        } else {
          listCostCenters({ q })
            .then((data) => {
              if (active) {
                setCentres(data);
                setError(null);
              }
            })
            .catch((err) => {
              if (active) setError(mapAxiosError(err).message);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        }
      },
      isOptionView(view) ? 0 : q.trim() ? 250 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [view, q, reloadKey]);

  const changeView = (next: MasterView) => {
    setView(next);
    setQ('');
    setLoading(next !== 'shifts');
    setError(null);
  };

  const addRoute =
    view === 'items'
      ? '/item/new'
      : view === 'customers'
        ? '/customer/new'
        : view === 'suppliers'
          ? '/supplier/new'
          : view === 'vehicles'
            ? '/vehicle/new'
            : '/cost-center/new';

  const addLabel =
    view === 'items'
      ? 'New item'
      : view === 'customers'
        ? 'New customer'
        : view === 'suppliers'
          ? 'New supplier'
          : view === 'vehicles'
            ? 'New vehicle'
            : view === 'centres'
              ? 'New cost centre'
              : `New ${isOptionView(view) ? OPTION_VIEW_CONFIG[view].singular : 'option'}`;

  const optionList = useMemo(() => {
    if (!isOptionView(view) || !gateOptions) return [];
    const all = gateOptions[OPTION_VIEW_CONFIG[view].field] ?? [];
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((value) => value.toLowerCase().includes(needle));
  }, [view, gateOptions, q]);

  const singular = isOptionView(view) ? OPTION_VIEW_CONFIG[view].singular : 'option';

  const addOption = async () => {
    if (!isOptionView(view)) return;
    const cleaned = newValue.trim();
    if (!cleaned) {
      setOptionError(`Enter the ${singular}.`);
      return;
    }
    setOptionSaving(true);
    setOptionError(null);
    try {
      const result = await createGateOption(OPTION_VIEW_CONFIG[view].kind, cleaned);
      setGateOptions((current) => {
        if (!current) return current;
        const field = OPTION_VIEW_CONFIG[view].field;
        return { ...current, [field]: [...new Set([...(current[field] ?? []), result.value])] };
      });
      toast.showSuccess(
        result.created
          ? `${cleaned} added. It is now available in the dropdowns.`
          : `${cleaned} is already in the list.`,
      );
      setAddingOpen(false);
      setNewValue('');
    } catch (err) {
      setOptionError(mapAxiosError(err).message);
    } finally {
      setOptionSaving(false);
    }
  };

  return (
    <Screen
      title="Master data"
      subtitle="Items, people, finance and operational lists"
      headerRight={
        <View style={s.headerActions}>
          <SettingsButton />
          {showContacts ? (
            <HeaderIconButton
              icon="people-circle-outline"
              label="Contacts"
              onPress={() => router.push('/contacts')}
            />
          ) : null}
        </View>
      }
      onRefresh={() => setReloadKey((value) => value + 1)}
    >
      <FilterPills<MasterView> value={view} options={VIEW_OPTIONS} onChange={changeView} />
      {view !== 'shifts' ? (
        <>
          <SearchField
            value={q}
            onChangeText={setQ}
            placeholder={`Search ${isOptionView(view) ? OPTION_VIEW_CONFIG[view].label.toLowerCase() : view}…`}
            showAction={false}
          />
          <Button
            label={addLabel}
            iconLeft="add"
            size="sm"
            onPress={() => {
              if (isOptionView(view)) {
                setNewValue('');
                setOptionError(null);
                setAddingOpen(true);
              } else {
                router.push(addRoute);
              }
            }}
            style={s.addButton}
          />
        </>
      ) : null}

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {loading ? <SkeletonRows count={4} /> : null}
      {view === 'shifts' ? <ShiftSettingsScreen embedded /> : null}

      {!loading && view === 'items' ? (
        items.length === 0 ? (
          <EmptyState
            icon="pricetag-outline"
            title="No items found"
            body="Add a catalog item or change the search."
          />
        ) : (
          items.map((item) => (
            <ListCard
              key={item.id}
              onPress={() => router.push({ pathname: '/item/new', params: { id: item.id } })}
              accessibilityLabel={`Edit ${item.name}`}
            >
              <ListTop
                left={<ListTitle lines={1}>{item.name}</ListTitle>}
                right={
                  <Text style={s.rate}>
                    {item.standardRate > 0 ? formatMoney(item.standardRate) : 'No rate'}
                  </Text>
                }
              />
              <ListMeta>
                {[item.itemCode, item.itemGroup, item.uom].filter(Boolean).join(' · ')}
              </ListMeta>
              <View style={s.chips}>
                {item.isSalesItem ? <StatusChip label="Sales" tone="success" dot={false} /> : null}
                {item.isPurchaseItem ? <StatusChip label="Purchases" tone="info" dot={false} /> : null}
                {item.isStockItem ? <StatusChip label="Stock" tone="neutral" dot={false} /> : null}
                {item.disabled ? <StatusChip label="Disabled" tone="danger" dot={false} /> : null}
              </View>
            </ListCard>
          ))
        )
      ) : null}

      {!loading && view === 'customers' ? (
        customers.length === 0 ? (
          <EmptyState
            icon="person-outline"
            title="No customers found"
            body="Add a customer or change the search."
          />
        ) : (
          customers.map((customer) => (
            <ListCard
              key={customer.id}
              onPress={() => router.push({ pathname: '/customer/new', params: { id: customer.id } })}
              accessibilityLabel={`Edit ${customer.name}`}
            >
              <ListTop
                left={<ListTitle lines={1}>{customer.name}</ListTitle>}
                right={customer.disabled ? <StatusChip label="Disabled" tone="danger" dot={false} /> : undefined}
              />
              <ListMeta>
                {[customer.customerType, customer.phone, customer.email].filter(Boolean).join(' · ') || customer.id}
              </ListMeta>
            </ListCard>
          ))
        )
      ) : null}

      {!loading && view === 'suppliers' ? (
        suppliers.length === 0 ? (
          <EmptyState
            icon="business-outline"
            title="No suppliers found"
            body="Add a supplier or change the search."
          />
        ) : (
          suppliers.map((supplier) => (
            <ListCard
              key={supplier.id}
              onPress={() => router.push({ pathname: '/supplier/new', params: { id: supplier.id } })}
              accessibilityLabel={`Edit ${supplier.name}`}
            >
              <ListTop
                left={<ListTitle lines={1}>{supplier.name}</ListTitle>}
                right={supplier.disabled ? <StatusChip label="Disabled" tone="danger" dot={false} /> : undefined}
              />
              <ListMeta>
                {[supplier.supplierGroup, supplier.contactPerson, supplier.phone, supplier.email]
                  .filter(Boolean)
                  .join(' · ') || supplier.id}
              </ListMeta>
            </ListCard>
          ))
        )
      ) : null}

      {!loading && view === 'vehicles' ? (
        vehicles.length === 0 ? (
          <EmptyState
            icon="car-outline"
            title="No vehicles found"
            body="Add a vehicle or change the search."
          />
        ) : (
          vehicles.map((vehicle) => (
            <ListCard
              key={vehicle.id}
              onPress={() => router.push({ pathname: '/vehicle/new', params: { id: vehicle.id } })}
              accessibilityLabel={`Edit vehicle ${vehicle.plate}`}
            >
              <ListTop
                left={<ListTitle lines={1}>{vehicle.plate}</ListTitle>}
                right={
                  vehicle.vehicleType ? (
                    <StatusChip label={vehicle.vehicleType} tone="info" dot={false} />
                  ) : undefined
                }
              />
              <ListMeta>
                {[vehicle.make, vehicle.model].filter(Boolean).join(' · ') ||
                  'No make or model recorded'}
              </ListMeta>
            </ListCard>
          ))
        )
      ) : null}

      {!loading && view === 'centres' ? (
        centres.length === 0 ? (
          <EmptyState
            icon="business-outline"
            title="No cost centres found"
            body="Add a cost centre or change the search."
          />
        ) : (
          centres.map((centre) => (
            <ListCard key={centre.id}>
              <ListTop
                left={<ListTitle lines={1}>{centre.name}</ListTitle>}
                right={
                  <StatusChip
                    label={centre.isGroup ? 'Group' : 'Cost centre'}
                    tone={centre.isGroup ? 'neutral' : 'info'}
                    dot={false}
                  />
                }
              />
              <ListMeta>
                {[centre.parent, centre.company].filter(Boolean).join(' · ')}
              </ListMeta>
            </ListCard>
          ))
        )
      ) : null}

      {!loading && isOptionView(view) ? (
        optionList.length === 0 ? (
          <EmptyState
            icon="list-outline"
            title={`No ${OPTION_VIEW_CONFIG[view].label.toLowerCase()}`}
            body={`Add a ${singular} to use it in the dropdowns.`}
          />
        ) : (
          optionList.map((option) => (
            <ListCard key={option}>
              <ListTop
                left={<ListTitle lines={1}>{option}</ListTitle>}
                right={<StatusChip label="Available" tone="neutral" dot={false} />}
              />
              <ListMeta>
                Used in{' '}
                {view === 'event_types'
                  ? 'new enquiries'
                  : view === 'tools'
                    ? 'gate declarations'
                    : view === 'vehicle_purposes'
                      ? 'vehicle plans'
                      : 'gate entry dropdowns'}
                .
              </ListMeta>
            </ListCard>
          ))
        )
      ) : null}

      {!loading && view === 'items' && items.length >= 200 ? (
        <Text style={s.hint}>Search to find items beyond the first 200.</Text>
      ) : null}

      <Dialog
        visible={addingOpen}
        onClose={() => {
          if (!optionSaving) setAddingOpen(false);
        }}
        closeButton
        align="left"
        title={`Add ${singular}`}
        subtitle="This becomes available in the dropdowns everywhere."
        busy={optionSaving}
        actions={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              size="sm"
              disabled={optionSaving}
              onPress={() => setAddingOpen(false)}
            />
            <Button label="Add" size="sm" loading={optionSaving} onPress={() => void addOption()} />
          </>
        }
      >
        <Input
          label={singular.charAt(0).toUpperCase() + singular.slice(1)}
          value={newValue}
          onChangeText={(text) => {
            setNewValue(text);
            if (optionError) setOptionError(null);
          }}
          placeholder={`New ${singular}`}
          autoCapitalize="sentences"
        />
        {optionError ? <Alert tone="danger">{optionError}</Alert> : null}
      </Dialog>
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addButton: { alignSelf: 'flex-start', marginBottom: spacing.md },
  hint: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  rate: { fontFamily: fontFamily.monoBold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.xs },
});
