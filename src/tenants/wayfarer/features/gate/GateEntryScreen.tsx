import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Input } from '@/src/core/ui/Input';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  fetchGateOptions,
  saveGateLog,
  type GateLinkOption,
  type GateOptions,
  type SaveGateLogInput,
} from '@/src/tenants/wayfarer/api/gate-api';
import { LinkField } from './LinkField';
import { OptionField } from './OptionField';

const PERSON_TYPES = [
  { value: 'Visitor', label: 'Visitor' },
  { value: 'Supplier', label: 'Supplier' },
  { value: 'Contractor', label: 'Contractor' },
  { value: 'Staff', label: 'Staff' },
  { value: 'Casual', label: 'Casual' },
  { value: 'Company Vehicle', label: 'Company Vehicle' },
];

function newClientId(): string {
  return `gate-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function GateEntryScreen() {
  const toast = useToast();
  const [clientId] = useState(newClientId);
  const [personType, setPersonType] = useState('Visitor');
  const [options, setOptions] = useState<GateOptions | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [personName, setPersonName] = useState('');
  const [phone, setPhone] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [employee, setEmployee] = useState<GateLinkOption | null>(null);
  const [visitPurpose, setVisitPurpose] = useState<string | null>(null);
  const [staffVehicle, setStaffVehicle] = useState<GateLinkOption | null>(null);

  const [driverName, setDriverName] = useState('');
  const [vehicle, setVehicle] = useState<GateLinkOption | null>(null);
  const [vehicleRegistration, setVehicleRegistration] = useState('');
  const [destination, setDestination] = useState('');
  const [mileage, setMileage] = useState('');
  const [deliveryNote, setDeliveryNote] = useState<GateLinkOption | null>(null);

  const [supplier, setSupplier] = useState<GateLinkOption | null>(null);
  const [contractorService, setContractorService] = useState<string | null>(null);
  const [supplierActivity, setSupplierActivity] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<string | null>(null);
  const [purchaseOrder, setPurchaseOrder] = useState<GateLinkOption | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchGateOptions()
      .then((data) => {
        if (!active) return;
        setOptions(data);
        setOptionsLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setOptionsError(mapAxiosError(err).message);
        setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const addPurpose = (value: string) => {
    setOptions((current) =>
      current
        ? { ...current, purposes: [...new Set([...current.purposes, value])] }
        : current,
    );
  };
  const addContractorService = (value: string) => {
    setOptions((current) =>
      current
        ? {
            ...current,
            contractorServices: [...new Set([...current.contractorServices, value])],
          }
        : current,
    );
  };
  const addSupplierActivity = (value: string) => {
    setOptions((current) =>
      current
        ? {
            ...current,
            supplierActivities: [...new Set([...current.supplierActivities, value])],
          }
        : current,
    );
  };
  const addPaymentMode = (value: string) => {
    setOptions((current) =>
      current
        ? { ...current, paymentModes: [...new Set([...current.paymentModes, value])] }
        : current,
    );
  };

  const fail = (message: string) => {
    setError(message);
    return;
  };

  const submit = async () => {
    setError(null);
    let input: SaveGateLogInput;

    if (personType === 'Visitor') {
      if (!personName.trim()) return fail("Enter the visitor's name.");
      if (!idNumber.trim()) return fail("Enter the visitor's ID number.");
      if (!phone.trim()) return fail("Enter the visitor's phone number.");
      if (!employee) return fail('Choose the employee the visitor is seeing.');
      if (!visitPurpose) return fail('Choose the purpose of the visit.');
      input = {
        direction: 'In',
        personType,
        personName: personName.trim(),
        idNumber: idNumber.trim(),
        phone: phone.trim(),
        employee: employee.id,
        visitPurpose,
        clientId,
      };
    } else if (personType === 'Casual') {
      if (!employee) return fail('Search for and choose the casual employee.');
      input = { direction: 'In', personType, personName: '', employee: employee.id, clientId };
    } else if (personType === 'Staff') {
      if (!employee) return fail('Search for and choose the staff employee.');
      input = {
        direction: 'In',
        personType,
        personName: '',
        employee: employee.id,
        vehicle: staffVehicle?.id,
        vehicleRegistration: vehicleRegistration.trim(),
        clientId,
      };
    } else if (personType === 'Company Vehicle') {
      if (!driverName.trim()) return fail("Enter the driver's name.");
      if (!vehicle && !vehicleRegistration.trim()) {
        return fail('Choose a vehicle or enter its registration number.');
      }
      if (!visitPurpose) return fail('Choose the purpose of the trip.');
      if (!destination.trim()) return fail('Enter the destination.');
      const miles = Number(mileage);
      if (mileage && (!Number.isFinite(miles) || miles < 0)) {
        return fail('Enter a valid mileage.');
      }
      input = {
        direction: 'In',
        personType,
        personName: driverName.trim(),
        driverName: driverName.trim(),
        vehicle: vehicle?.id,
        vehicleRegistration: vehicleRegistration.trim(),
        visitPurpose,
        destination: destination.trim(),
        mileage: miles || 0,
        deliveryNote: deliveryNote?.id,
        clientId,
      };
    } else if (personType === 'Contractor') {
      if (!supplier) return fail('Choose the contractor supplier.');
      if (!contractorService) return fail('Choose the contractor service.');
      if (!vehicleRegistration.trim()) {
        return fail('Enter the contractor vehicle registration.');
      }
      if (!driverName.trim()) return fail("Enter the contractor driver's name.");
      input = {
        direction: 'In',
        personType,
        personName: driverName.trim(),
        phone: phone.trim(),
        supplier: supplier.id,
        contractorService,
        vehicleRegistration: vehicleRegistration.trim(),
        driverName: driverName.trim(),
        clientId,
      };
    } else {
      if (!supplier) return fail('Choose the supplier.');
      if (!personName.trim()) return fail('Enter the person you are checking in.');
      if (!supplierActivity) return fail('Choose the supplier activity.');
      if (!paymentMode) return fail('Choose the payment mode.');
      input = {
        direction: 'In',
        personType,
        personName: personName.trim(),
        phone: phone.trim(),
        supplier: supplier.id,
        supplierActivity,
        paymentMode,
        vehicle: vehicle?.id,
        vehicleRegistration: vehicleRegistration.trim(),
        deliveryNote: deliveryNote?.id,
        purchaseOrder: purchaseOrder?.id,
        clientId,
      };
    }

    setSaving(true);
    try {
      const result = await saveGateLog(input);
      toast.showSuccess(
        result.alreadyRecorded ? 'Arrival already recorded.' : 'Arrival recorded.',
      );
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const purposeOptions = options?.purposes ?? [];

  return (
    <Screen
      title="New arrival"
      back
      footer={<Button label="Record arrival" onPress={submit} loading={saving} />}
    >
      <Card title="Who is arriving">
        <Dropdown
          label="Person type"
          value={personType}
          options={PERSON_TYPES}
          searchable={false}
          onChange={setPersonType}
        />
      </Card>

      {optionsLoading ? <Spinner label="Loading gate options…" /> : null}
      {optionsError ? <Alert tone="warn">{optionsError}</Alert> : null}

      {personType === 'Visitor' ? (
        <Card title="Visitor">
          <Input
            label="Visitor name"
            value={personName}
            onChangeText={(value) => {
              setPersonName(value);
              if (error) setError(null);
            }}
            placeholder="Name on the ID"
            autoCapitalize="words"
          />
          <Input
            label="ID number"
            value={idNumber}
            onChangeText={setIdNumber}
            placeholder="National ID / passport"
            autoCapitalize="characters"
          />
          <Input
            label="Visitor phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            keyboardType="phone-pad"
          />
          <LinkField
            label="Employee they are visiting"
            doctype="Employee"
            value={employee}
            onChange={setEmployee}
            placeholder="Search employees"
          />
          <OptionField
            kind="purpose"
            label="Visit purpose"
            value={visitPurpose}
            options={purposeOptions}
            onChange={setVisitPurpose}
            onCreated={addPurpose}
          />
        </Card>
      ) : null}

      {personType === 'Casual' ? (
        <Card title="Casual employee">
          <LinkField
            label="Casual employee"
            doctype="Employee"
            employeeType="casual"
            value={employee}
            onChange={setEmployee}
            placeholder="Search casual employees"
          />
          <Text style={s.hint}>Check the person in or out after selecting their employee record.</Text>
        </Card>
      ) : null}

      {personType === 'Staff' ? (
        <Card title="Staff member">
          <LinkField
            label="Staff employee"
            doctype="Employee"
            employeeType="staff"
            value={employee}
            onChange={setEmployee}
            placeholder="Search staff employees"
          />
          <LinkField
            label="Vehicle"
            doctype="Vehicle"
            value={staffVehicle}
            onChange={setStaffVehicle}
            placeholder="Optional vehicle"
          />
          <Input
            label="Vehicle registration"
            value={vehicleRegistration}
            onChangeText={setVehicleRegistration}
            placeholder="Optional registration / plate"
            autoCapitalize="characters"
          />
        </Card>
      ) : null}

      {personType === 'Company Vehicle' ? (
        <Card title="Company vehicle">
          <Input
            label="Driver"
            value={driverName}
            onChangeText={setDriverName}
            placeholder="Driver name"
            autoCapitalize="words"
          />
          <LinkField
            label="Vehicle"
            doctype="Vehicle"
            value={vehicle}
            onChange={setVehicle}
            placeholder="Search vehicles"
          />
          <Input
            label="Vehicle registration"
            value={vehicleRegistration}
            onChangeText={setVehicleRegistration}
            placeholder="Registration / plate number"
            autoCapitalize="characters"
          />
          <OptionField
            kind="purpose"
            label="Purpose"
            value={visitPurpose}
            options={purposeOptions}
            onChange={setVisitPurpose}
            onCreated={addPurpose}
          />
          <Input
            label="Destination"
            value={destination}
            onChangeText={setDestination}
            placeholder="Where is it going?"
            autoCapitalize="words"
          />
          <Input
            label="Mileage"
            value={mileage}
            onChangeText={setMileage}
            placeholder="0"
            keyboardType="decimal-pad"
          />
          <LinkField
            label="Delivery note"
            doctype="Delivery Note"
            value={deliveryNote}
            onChange={setDeliveryNote}
            placeholder="Optional delivery note"
          />
        </Card>
      ) : null}

      {personType === 'Contractor' ? (
        <Card title="Contractor">
          <LinkField
            label="Contractor supplier"
            doctype="Supplier"
            supplierKind="contractor"
            value={supplier}
            onChange={setSupplier}
            placeholder="Search contractor suppliers"
          />
          <OptionField
            kind="contractor_service"
            label="Service"
            value={contractorService}
            options={options?.contractorServices ?? []}
            onChange={setContractorService}
            onCreated={addContractorService}
          />
          <Input
            label="Vehicle registration"
            value={vehicleRegistration}
            onChangeText={setVehicleRegistration}
            placeholder="Registration / plate number"
            autoCapitalize="characters"
          />
          <Input
            label="Driver name"
            value={driverName}
            onChangeText={setDriverName}
            placeholder="Driver name"
            autoCapitalize="words"
          />
          <Input
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Optional phone"
            keyboardType="phone-pad"
          />
        </Card>
      ) : null}

      {personType === 'Supplier' ? (
        <Card title="Supplier">
          <LinkField
            label="Supplier"
            doctype="Supplier"
            supplierKind="supplier"
            value={supplier}
            onChange={setSupplier}
            placeholder="Search suppliers"
          />
          <Input
            label="Actual person"
            value={personName}
            onChangeText={setPersonName}
            placeholder="Person at the gate"
            autoCapitalize="words"
          />
          <Input
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Optional phone"
            keyboardType="phone-pad"
          />
          <LinkField
            label="Vehicle"
            doctype="Vehicle"
            value={vehicle}
            onChange={setVehicle}
            placeholder="Optional vehicle"
          />
          <Input
            label="Vehicle registration"
            value={vehicleRegistration}
            onChangeText={setVehicleRegistration}
            placeholder="Optional registration"
            autoCapitalize="characters"
          />
          <LinkField
            label="Delivery note"
            doctype="Delivery Note"
            value={deliveryNote}
            onChange={setDeliveryNote}
            placeholder="Optional delivery note"
          />
          <LinkField
            label="Purchase order"
            doctype="Purchase Order"
            value={purchaseOrder}
            onChange={setPurchaseOrder}
            placeholder="Optional purchase order"
          />
          <OptionField
            kind="supplier_activity"
            label="Activity"
            value={supplierActivity}
            options={options?.supplierActivities ?? []}
            onChange={setSupplierActivity}
            onCreated={addSupplierActivity}
          />
          <OptionField
            kind="payment_mode"
            label="Payment mode"
            value={paymentMode}
            options={options?.paymentModes ?? []}
            onChange={setPaymentMode}
            onCreated={addPaymentMode}
          />
        </Card>
      ) : null}

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <View style={s.noteWrap}>
        <Text style={s.note}>
          The gate time and your security officer account are recorded automatically.
          The entry is saved once even if the connection retries. To record an exit,
          tap Check out on the open visit in the gate log.
        </Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  hint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.xs,
  },
  noteWrap: { marginTop: spacing.sm },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
});
