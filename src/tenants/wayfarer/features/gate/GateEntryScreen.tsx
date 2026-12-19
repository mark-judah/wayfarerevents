import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Input } from '@/src/core/ui/Input';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { DecisionChip } from '@/src/core/ui/DecisionChip';
import { Dialog } from '@/src/core/ui/Dialog';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { showDialog } from '@/src/core/ui/DialogHost';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateTime } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  fetchDeliveryNote,
  fetchGateOptions,
  lookupPlate,
  lookupVisitor,
  saveGateLog,
  type DeliveryNoteInfo,
  type GateLinkOption,
  type GateOptions,
  type SaveGateLogInput,
  type VisitorMatch,
} from '@/src/tenants/wayfarer/api/gate-api';
import { saveSupplier } from '@/src/tenants/wayfarer/api/costs-api';
import { splitFullName } from '@/src/tenants/wayfarer/lib/people-rules';
import {
  GATE_ID_TYPES,
  normalizePlate,
  validGateId,
  type GateIdType,
} from '@/src/tenants/wayfarer/lib/gate-rules';
import { PersonPhoto } from '../shared/PersonPhoto';
import { LinkField } from './LinkField';
import { OptionField } from './OptionField';

const STANDARD_PERSON_TYPES = [
  'Visitor',
  'Supplier',
  'Contractor',
  'Staff',
  'Casual',
  'Company Vehicle',
];

type ToolRow = { id: string; name: string; quantity: string };

function newClientId(): string {
  return `gate-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function newToolRow(): ToolRow {
  return {
    id: `tool-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    quantity: '1',
  };
}

function EmployeePhoto({ employee }: { employee: GateLinkOption }) {
  const hasPhoto = !!employee.photo;
  return (
    <View style={s.employeeCard}>
      <PersonPhoto photo={employee.photo} name={employee.label} size={56} />
      <View style={s.employeeBody}>
        <Text style={s.employeeName} numberOfLines={1}>{employee.label}</Text>
        <Text style={s.employeeMeta} numberOfLines={2}>
          {[employee.employmentType, employee.idNumber ? `ID ${employee.idNumber}` : 'No ID on profile']
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {hasPhoto ? (
          <Text style={s.employeePhotoOk}>Compare the person with this photo.</Text>
        ) : (
          <Text style={s.employeePhotoMissing}>
            No photo on file — ask their team leader or Project Manager to upload one.
          </Text>
        )}
      </View>
    </View>
  );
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
  const [idType, setIdType] = useState<GateIdType>('National ID');
  const [idNumber, setIdNumber] = useState('');
  const [employee, setEmployee] = useState<GateLinkOption | null>(null);
  const [visitPurpose, setVisitPurpose] = useState<string | null>(null);

  const [driverName, setDriverName] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [vehicleRegistration, setVehicleRegistration] = useState('');
  const [plateInfo, setPlateInfo] = useState<string | null>(null);
  const [plateError, setPlateError] = useState<string | null>(null);
  const [destination, setDestination] = useState('');
  const [mileage, setMileage] = useState('');
  const [deliveryNote, setDeliveryNote] = useState<GateLinkOption | null>(null);
  const [deliveryNoteInfo, setDeliveryNoteInfo] = useState<DeliveryNoteInfo | null>(null);
  const [deliveryNoteLoading, setDeliveryNoteLoading] = useState(false);
  const [deliveryNoteError, setDeliveryNoteError] = useState<string | null>(null);
  const [deliveryConfirmed, setDeliveryConfirmed] = useState(false);
  const deliveryRequest = useRef(0);

  const [supplier, setSupplier] = useState<GateLinkOption | null>(null);
  const [supplierDialogKind, setSupplierDialogKind] = useState<'supplier' | 'contractor' | null>(null);
  const [supplierName, setSupplierName] = useState('');
  const [supplierContact, setSupplierContact] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [supplierLocation, setSupplierLocation] = useState('');
  const [supplierSaving, setSupplierSaving] = useState(false);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [contractorService, setContractorService] = useState<string | null>(null);
  const [supplierActivity, setSupplierActivity] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<string | null>(null);
  const [purchaseOrder, setPurchaseOrder] = useState<GateLinkOption | null>(null);
  const [gateProject, setGateProject] = useState<GateLinkOption | null>(null);
  const [tools, setTools] = useState<ToolRow[]>([]);

  const [visitorMatch, setVisitorMatch] = useState<VisitorMatch | null>(null);
  const [visitorLoading, setVisitorLoading] = useState(false);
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
  const addPersonType = (value: string) => {
    setOptions((current) =>
      current
        ? { ...current, personTypes: [...new Set([...current.personTypes, value])] }
        : current,
    );
  };
  const addTool = (value: string) => {
    setOptions((current) =>
      current
        ? { ...current, tools: [...new Set([...current.tools, value])] }
        : current,
    );
  };
  const resetDeliveryNote = () => {
    deliveryRequest.current += 1;
    setDeliveryNote(null);
    setDeliveryNoteInfo(null);
    setDeliveryNoteError(null);
    setDeliveryNoteLoading(false);
    setDeliveryConfirmed(false);
  };

  const changePersonType = (value: string) => {
    setPersonType(value);
    setError(null);
    setVisitorMatch(null);
    if (!['Visitor', 'Contractor'].includes(value) && STANDARD_PERSON_TYPES.includes(value)) {
      setTools([]);
    }
    if (!['Supplier', 'Company Vehicle'].includes(value)) {
      resetDeliveryNote();
    }
  };

  const changeDeliveryNote = (option: GateLinkOption | null) => {
    setDeliveryNote(option);
    setDeliveryNoteInfo(null);
    setDeliveryNoteError(null);
    setDeliveryConfirmed(false);
    const requestId = deliveryRequest.current + 1;
    deliveryRequest.current = requestId;
    if (!option) {
      setDeliveryNoteLoading(false);
      return;
    }
    setDeliveryNoteLoading(true);
    fetchDeliveryNote(option.id)
      .then((info) => {
        if (requestId !== deliveryRequest.current) return;
        setDeliveryNoteInfo(info);
      })
      .catch((err) => {
        if (requestId !== deliveryRequest.current) return;
        setDeliveryNoteError(mapAxiosError(err).message);
      })
      .finally(() => {
        if (requestId === deliveryRequest.current) setDeliveryNoteLoading(false);
      });
  };

  const openSupplierDialog = (kind: 'supplier' | 'contractor') => {
    setSupplierDialogKind(kind);
    setSupplierName('');
    setSupplierContact('');
    setSupplierPhone('');
    setSupplierEmail('');
    setSupplierLocation('');
    setSupplierError(null);
  };

  const addGateSupplier = async () => {
    if (!supplierDialogKind) return;
    const name = supplierName.trim();
    if (!name) {
      setSupplierError(
        `Enter the ${supplierDialogKind === 'contractor' ? 'contractor' : 'supplier'} name.`,
      );
      return;
    }
    setSupplierSaving(true);
    setSupplierError(null);
    try {
      const saved = await saveSupplier({
        supplierName: name,
        supplierGroup: supplierDialogKind === 'contractor' ? 'Contractor' : 'Services',
        supplierType: 'Company',
        contactPerson: supplierContact.trim(),
        contactPhone: supplierPhone.trim(),
        contactEmail: supplierEmail.trim(),
        location: supplierLocation.trim(),
      });
      setSupplier({
        id: saved.id,
        label: saved.name,
        detail: [saved.supplierGroup, saved.id].filter(Boolean).join(' · '),
      });
      toast.showSuccess(
        `${supplierDialogKind === 'contractor' ? 'Contractor' : 'Supplier'} ${saved.name} added.`,
      );
      setSupplierDialogKind(null);
    } catch (err) {
      setSupplierError(mapAxiosError(err).message);
    } finally {
      setSupplierSaving(false);
    }
  };

  const fail = (message: string) => {
    setError(message);
    return;
  };

  const checkVisitor = async () => {
    if (personType !== 'Visitor') return;
    if (!validGateId(idType, idNumber)) {
      setVisitorMatch(null);
      return;
    }
    setVisitorLoading(true);
    try {
      const match = await lookupVisitor({
        idNumber: idNumber.trim(),
        idType,
        name: personName.trim(),
        phone: phone.trim(),
        plate: normalizePlate(vehicleRegistration),
      });
      setVisitorMatch(match);
      if (match) {
        const visitor = match.visitor;
        const last = match.lastVisit;
        if (visitor || last) {
          if (!personName.trim()) setPersonName(visitor?.name ?? last?.personName ?? '');
          if (!phone.trim()) setPhone(visitor?.phone ?? last?.phone ?? '');
          if (visitor?.idType) setIdType(visitor.idType as GateIdType);
          if (!visitPurpose && (last?.visitPurpose || last?.purpose)) {
            setVisitPurpose(last?.visitPurpose ?? last?.purpose ?? null);
          }
          if (!employee && last?.employee) {
            setEmployee({
              id: last.employee,
              label: last.employeeName ?? last.employee,
              detail: last.employeeName ?? last.employee,
            });
          }
          if (!driverName.trim() && last?.driverName && !personName.trim()) {
            setDriverName(last.driverName);
          }
          if (!vehicleRegistration.trim() && last?.vehicleRegistration) {
            setVehicleRegistration(last.vehicleRegistration);
            if (!vehicleType && last.vehicleType) setVehicleType(last.vehicleType);
          }
        }
      }
    } catch {
      // Lookup is best-effort; the server validates again on save.
    } finally {
      setVisitorLoading(false);
    }
  };

  const checkPlate = async () => {
    const plate = normalizePlate(vehicleRegistration);
    if (!plate) {
      setPlateInfo(null);
      setPlateError(null);
      return;
    }
    try {
      const info = await lookupPlate(plate);
      if (!info.valid) {
        setPlateError('Not a recognised number plate format (for example KDA 123A or KAA 123).');
        setPlateInfo(null);
        return;
      }
      setPlateError(null);
      if (info.vehicle) {
        setPlateInfo(
          `Registered vehicle${info.vehicle.vehicleType ? ` (${info.vehicle.vehicleType})` : ''}.`,
        );
        if (!vehicleType && info.vehicle.vehicleType) setVehicleType(info.vehicle.vehicleType);
      } else {
        setPlateInfo(
          `Valid format (${info.format ?? 'standard'}) — a new vehicle will be recorded.`,
        );
      }
    } catch (err) {
      setPlateError(mapAxiosError(err).message);
    }
  };

  const updateTool = (id: string, patch: Partial<ToolRow>) => {
    setTools((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const customPersonType = !STANDARD_PERSON_TYPES.includes(personType);
  const requiresId =
    ['Visitor', 'Contractor', 'Supplier', 'Company Vehicle'].includes(personType) ||
    customPersonType;
  const showTools = ['Visitor', 'Contractor'].includes(personType) || customPersonType;
  const vehicleRequired = ['Contractor', 'Company Vehicle'].includes(personType);
  const nameField = (value: string, label: string, placeholder: string, setValue: (v: string) => void) => (
    <Input
      label={label}
      value={value}
      onChangeText={(next) => {
        setValue(next);
        if (error) setError(null);
      }}
      placeholder={placeholder}
      autoCapitalize="words"
    />
  );
  const identityFields = (
    <>
      <Dropdown
        label="ID type"
        value={idType}
        options={GATE_ID_TYPES}
        searchable={false}
        onChange={(value) => {
          setIdType(value as GateIdType);
          setVisitorMatch(null);
        }}
      />
      <Input
        label="ID number"
        value={idNumber}
        onChangeText={(value) => {
          setIdNumber(value);
          setVisitorMatch(null);
          if (error) setError(null);
        }}
        onBlur={() => void checkVisitor()}
        placeholder={idType === 'National ID' ? 'Kenyan ID, 7 or 8 digits' : 'ID number'}
        autoCapitalize="characters"
      />
      {personType === 'Visitor' && visitorLoading ? (
        <Text style={s.lookupHint}>Looking up visitor records…</Text>
      ) : null}
    </>
  );

  const submit = async () => {
    setError(null);
    let input: SaveGateLogInput;
    const cleanId = idNumber.trim();

    if (requiresId) {
      if (!cleanId) return fail('Enter the person’s ID number.');
      if (!validGateId(idType, cleanId)) {
        return fail(`Enter a valid ${idType} number.`);
      }
    }
    const plate = normalizePlate(vehicleRegistration);
    if (vehicleType && !plate) return fail('Enter the vehicle number plate.');
    if (plate && !vehicleType) {
      return fail('Choose the vehicle type for the number plate.');
    }
    if (vehicleRequired && (!vehicleType || !plate)) {
      return fail('Choose the vehicle type and enter the number plate.');
    }
    if (deliveryNote && !deliveryConfirmed) {
      return fail('Confirm the goods on the delivery note before recording arrival.');
    }

    const toolRows = tools
      .filter((row) => row.name.trim())
      .map((row) => {
        const quantity = Number(row.quantity);
        return {
          item_name: row.name.trim(),
          quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
        };
      });

    if (personType === 'Visitor' || customPersonType) {
      if (!splitFullName(personName)) {
        return fail("Enter the visitor's full name with at least two names.");
      }
      if (!cleanId) return fail("Enter the visitor's ID number.");
      if (!validGateId(idType, cleanId)) return fail(`Enter a valid ${idType} number.`);
      if (!phone.trim()) return fail("Enter the visitor's phone number.");
      if (personType === 'Visitor' && !employee) {
        return fail('Choose the employee the visitor is seeing.');
      }
      if (!visitPurpose) return fail('Choose the purpose of the visit.');
      input = {
        direction: 'In',
        personType,
        personName: personName.trim(),
        idType,
        idNumber: cleanId,
        phone: phone.trim(),
        employee: employee?.id,
        visitPurpose,
        vehicleType: vehicleType || undefined,
        vehicleRegistration: plate || undefined,
        tools: toolRows.length ? toolRows : undefined,
        project: gateProject?.id,
        clientId,
      };
    } else if (personType === 'Casual') {
      if (!employee) return fail('Search for and choose the casual employee.');
      input = {
        direction: 'In',
        personType,
        personName: '',
        employee: employee.id,
        vehicleType: vehicleType || undefined,
        vehicleRegistration: plate || undefined,
        project: gateProject?.id,
        clientId,
      };
    } else if (personType === 'Staff') {
      if (!employee) return fail('Search for and choose the staff employee.');
      input = {
        direction: 'In',
        personType,
        personName: '',
        employee: employee.id,
        vehicleType: vehicleType || undefined,
        vehicleRegistration: plate || undefined,
        project: gateProject?.id,
        clientId,
      };
    } else if (personType === 'Company Vehicle') {
      if (!splitFullName(driverName)) {
        return fail("Enter the driver's full name with at least two names.");
      }
      if (!cleanId) return fail("Enter the driver's ID number.");
      if (!validGateId(idType, cleanId)) return fail(`Enter a valid ${idType} number.`);
      if (!vehicleType || !plate) {
        return fail('Choose the vehicle type and enter the number plate.');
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
        idType,
        idNumber: cleanId,
        vehicleType,
        vehicleRegistration: plate,
        visitPurpose,
        destination: destination.trim(),
        mileage: miles || 0,
        deliveryNote: deliveryNote?.id,
        deliveryGoodsConfirmed: deliveryNote ? deliveryConfirmed : undefined,
        project: gateProject?.id,
        clientId,
      };
    } else if (personType === 'Contractor') {
      if (!supplier) return fail('Choose the contractor supplier.');
      if (!contractorService) return fail('Choose the contractor service.');
      if (!splitFullName(driverName)) {
        return fail("Enter the contractor driver's full name with at least two names.");
      }
      if (!cleanId) return fail("Enter the contractor driver's ID number.");
      if (!validGateId(idType, cleanId)) return fail(`Enter a valid ${idType} number.`);
      if (!vehicleType || !plate) {
        return fail('Choose the vehicle type and enter the contractor vehicle plate.');
      }
      input = {
        direction: 'In',
        personType,
        personName: driverName.trim(),
        phone: phone.trim(),
        idType,
        idNumber: cleanId,
        supplier: supplier.id,
        contractorService,
        vehicleType,
        vehicleRegistration: plate,
        driverName: driverName.trim(),
        tools: toolRows.length ? toolRows : undefined,
        project: gateProject?.id,
        clientId,
      };
    } else if (personType === 'Supplier') {
      if (!supplier) return fail('Choose the supplier.');
      if (!splitFullName(personName)) {
        return fail("Enter the supplier person's full name with at least two names.");
      }
      if (!cleanId) return fail("Enter the person's ID number.");
      if (!validGateId(idType, cleanId)) return fail(`Enter a valid ${idType} number.`);
      if (!supplierActivity) return fail('Choose the supplier activity.');
      if (!paymentMode) return fail('Choose the payment mode.');
      input = {
        direction: 'In',
        personType,
        personName: personName.trim(),
        phone: phone.trim(),
        idType,
        idNumber: cleanId,
        supplier: supplier.id,
        supplierActivity,
        paymentMode,
        vehicleType: vehicleType || undefined,
        vehicleRegistration: plate || undefined,
        deliveryNote: deliveryNote?.id,
        deliveryGoodsConfirmed: deliveryNote ? deliveryConfirmed : undefined,
        purchaseOrder: purchaseOrder?.id,
        project: gateProject?.id,
        clientId,
      };
    } else {
      return fail('Choose a valid person type.');
    }

    setSaving(true);
    try {
      const result = await saveGateLog(input);
      const notes: string[] = [];
      if (result.duplicateFlag) notes.push(result.duplicateFlag);
      for (const warning of result.warnings ?? []) notes.push(warning);
      if (result.alreadyRecorded) {
        toast.showSuccess('Arrival already recorded.');
        router.back();
        return;
      }
      if (notes.length) {
        showDialog(
          result.duplicateFlag ? 'Recorded — check this person' : 'Recorded with warnings',
          notes.join('\n\n'),
          [{ text: 'OK', onPress: () => router.back() }],
          { name: 'warning-outline', tone: 'warn' },
        );
      } else {
        toast.showSuccess('Arrival recorded.');
        router.back();
      }
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const purposeOptions = options?.purposes ?? [];
  const vehicleOptions = [
    { value: '', label: 'No vehicle' },
    ...(options?.vehicleTypes ?? []).map((type) => ({ value: type, label: type })),
  ];

  return (
    <Screen
      title="New arrival"
      back
      footer={<Button label="Record arrival" onPress={submit} loading={saving} />}
    >
      <Card title="Who is arriving">
        <OptionField
          kind="person_type"
          label="Person type"
          value={personType}
          options={options?.personTypes ?? []}
          onChange={changePersonType}
          onCreated={addPersonType}
          searchable={false}
        />
        <LinkField
          label="Event / project (optional)"
          doctype="Project"
          value={gateProject}
          onChange={setGateProject}
          placeholder="Link this movement to an event"
        />
      </Card>

      {optionsLoading ? <Spinner label="Loading gate options…" /> : null}
      {optionsError ? <Alert tone="warn">{optionsError}</Alert> : null}

      {personType === 'Visitor' || customPersonType ? (
        <>
          <Card title={customPersonType ? personType : 'Visitor'}>
            {nameField(personName, 'Visitor name', 'First and last name on the ID', setPersonName)}
            {identityFields}
            <Input
              label="Visitor phone"
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                if (error) setError(null);
              }}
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
          {visitorMatch ? (
            <Card title="Visitor record">
              {visitorMatch.flagged && visitorMatch.flagReason ? (
                <Alert tone="warn">{visitorMatch.flagReason}</Alert>
              ) : null}
              {visitorMatch.visitor || visitorMatch.lastVisit ? (
                <View style={s.matchBox}>
                  <Text style={s.matchTitle}>
                    {visitorMatch.visitor
                      ? `Returning visitor: ${visitorMatch.visitor.name}`
                      : `Previous visit: ${visitorMatch.lastVisit?.personName ?? 'visitor'}`}
                  </Text>
                  {visitorMatch.lastVisit?.gateTime ? (
                    <Text style={s.matchMeta}>
                      Last visit {formatDateTime(visitorMatch.lastVisit.gateTime)}
                      {visitorMatch.lastVisit.vehicleRegistration
                        ? ` · ${visitorMatch.lastVisit.vehicleType ?? 'Vehicle'} ${visitorMatch.lastVisit.vehicleRegistration}`
                        : ''}
                    </Text>
                  ) : null}
                  <Text style={s.matchHint}>
                    Empty fields were filled from their record. Check and update anything that
                    changed.
                  </Text>
                </View>
              ) : null}
            </Card>
          ) : null}
        </>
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
          {employee ? <EmployeePhoto employee={employee} /> : null}
          <Text style={s.hint}>
            Compare the person at the gate with the photo before checking them in.
          </Text>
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
          {employee ? <EmployeePhoto employee={employee} /> : null}
        </Card>
      ) : null}

      {personType === 'Company Vehicle' ? (
        <Card title="Company vehicle">
          {nameField(driverName, 'Driver', 'First and last name', setDriverName)}
          {identityFields}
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
            onChange={changeDeliveryNote}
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
          <Button
            label="Add new contractor"
            iconLeft="add-circle-outline"
            size="sm"
            variant="outline"
            onPress={() => openSupplierDialog('contractor')}
            style={s.addSupplierButton}
          />
          <OptionField
            kind="contractor_service"
            label="Service"
            value={contractorService}
            options={options?.contractorServices ?? []}
            onChange={setContractorService}
            onCreated={addContractorService}
          />
          {nameField(driverName, 'Driver name', 'First and last name', setDriverName)}
          {identityFields}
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
          <Button
            label="Add new supplier"
            iconLeft="add-circle-outline"
            size="sm"
            variant="outline"
            onPress={() => openSupplierDialog('supplier')}
            style={s.addSupplierButton}
          />
          {nameField(personName, 'Actual person', 'First and last name', setPersonName)}
          {identityFields}
          <Input
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Optional phone"
            keyboardType="phone-pad"
          />
          <LinkField
            label="Delivery note"
            doctype="Delivery Note"
            value={deliveryNote}
            onChange={changeDeliveryNote}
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

      {deliveryNote ? (
        <Card title="Delivery note goods">
          {deliveryNoteLoading ? (
            <Spinner label="Loading goods on this delivery note…" />
          ) : deliveryNoteError ? (
            <>
              <Alert tone="warn">{deliveryNoteError}</Alert>
              <Button
                label="Try again"
                size="sm"
                variant="outline"
                onPress={() => changeDeliveryNote(deliveryNote)}
              />
            </>
          ) : deliveryNoteInfo ? (
            <>
              <Text style={s.dnMeta}>
                {[
                  deliveryNoteInfo.id,
                  deliveryNoteInfo.customerName,
                  deliveryNoteInfo.postingDate,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {deliveryNoteInfo.projectName ? (
                <Text style={s.dnMeta}>Event: {deliveryNoteInfo.projectName}</Text>
              ) : null}
              {deliveryNoteInfo.items.length === 0 ? (
                <Text style={s.hint}>This delivery note has no goods listed.</Text>
              ) : (
                <View style={s.goodsList}>
                  {deliveryNoteInfo.items.map((item, index) => (
                    <View
                      key={`${item.itemCode ?? 'item'}-${index}`}
                      style={[s.goodsRow, index > 0 ? s.goodsDivider : null]}
                    >
                      <View style={s.goodsBody}>
                        <Text style={s.goodsName}>
                          {item.itemName ?? item.itemCode ?? 'Item'}
                        </Text>
                        {item.description &&
                        item.description !== (item.itemName ?? item.itemCode) ? (
                          <Text style={s.goodsDesc} numberOfLines={2}>
                            {item.description}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={s.goodsQty}>
                        {item.qty} {item.uom ?? ''}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
              <Text style={s.hint}>
                Check the goods at the gate against this list, then confirm before recording
                arrival.
              </Text>
              <View style={s.confirmRow}>
                <DecisionChip
                  label={deliveryConfirmed ? 'Goods confirmed' : 'Confirm goods received'}
                  selected={deliveryConfirmed}
                  onPress={() => {
                    setDeliveryConfirmed((value) => !value);
                    if (error) setError(null);
                  }}
                />
              </View>
            </>
          ) : null}
        </Card>
      ) : null}

      <Card title={vehicleRequired ? 'Vehicle (required)' : 'Vehicle (optional)'}>
        <Dropdown
          label="Vehicle type"
          value={vehicleType}
          options={vehicleOptions}
          searchable={false}
          onChange={(value) => {
            setVehicleType(value);
            setPlateError(null);
            setPlateInfo(null);
            if (!value) setVehicleRegistration('');
          }}
        />
        <Input
          label="Number plate"
          value={vehicleRegistration}
          onChangeText={(value) => {
            setVehicleRegistration(value.toUpperCase());
            setPlateError(null);
            setPlateInfo(null);
            if (error) setError(null);
          }}
          onBlur={() => void checkPlate()}
          placeholder="e.g. KDA 123A"
          autoCapitalize="characters"
          error={plateError}
        />
        {plateInfo ? <Text style={s.plateInfo}>{plateInfo}</Text> : null}
        <Text style={s.hint}>
          Motorbikes, cars, pickups and lorries are recorded with their number plate. Choose
          the type and plate together.
        </Text>
      </Card>

      {showTools ? (
        <Card title="Tools declared">
          <Text style={s.hint}>
            List the tools or equipment the person is bringing in. At checkout, security
            confirms the tools were returned.
          </Text>
          {tools.map((row, index) => (
            <View key={row.id} style={s.toolRow}>
              <View style={s.toolName}>
                <OptionField
                  kind="tool"
                  label={index === 0 ? 'Tool / item' : ''}
                  value={row.name || null}
                  options={options?.tools ?? []}
                  onChange={(value) => updateTool(row.id, { name: value })}
                  onCreated={addTool}
                />
              </View>
              <View style={s.toolQty}>
                <Input
                  label={index === 0 ? 'Qty' : ''}
                  value={row.quantity}
                  onChangeText={(value) => updateTool(row.id, { quantity: value })}
                  keyboardType="decimal-pad"
                  placeholder="1"
                />
              </View>
              <Pressable
                onPress={() => setTools((current) => current.filter((item) => item.id !== row.id))}
                accessibilityRole="button"
                accessibilityLabel="Remove tool"
                hitSlop={8}
                style={s.removeTool}
              >
                <Ionicons name="close-circle-outline" size={24} color={COLORS.textSecondary} />
              </Pressable>
            </View>
          ))}
          <Button
            label="Add tool"
            iconLeft="add"
            size="sm"
            variant="outline"
            onPress={() => setTools((current) => [...current, newToolRow()])}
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

      <Dialog
        visible={!!supplierDialogKind}
        onClose={() => {
          if (!supplierSaving) setSupplierDialogKind(null);
        }}
        closeButton
        align="left"
        title={supplierDialogKind === 'contractor' ? 'Add contractor' : 'Add supplier'}
        subtitle={
          supplierDialogKind === 'contractor'
            ? 'Saved in the Contractor group and selected for this gate entry.'
            : 'Saved in the Services group and selected for this gate entry.'
        }
        busy={supplierSaving}
        actions={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              size="sm"
              disabled={supplierSaving}
              onPress={() => setSupplierDialogKind(null)}
            />
            <Button
              label={supplierDialogKind === 'contractor' ? 'Add contractor' : 'Add supplier'}
              size="sm"
              loading={supplierSaving}
              onPress={() => void addGateSupplier()}
            />
          </>
        }
      >
        <Input
          label={supplierDialogKind === 'contractor' ? 'Contractor name' : 'Supplier name'}
          value={supplierName}
          onChangeText={(value) => {
            setSupplierName(value);
            if (supplierError) setSupplierError(null);
          }}
          placeholder="Business or person name"
          autoCapitalize="words"
        />
        <Input
          label="Contact person (optional)"
          value={supplierContact}
          onChangeText={setSupplierContact}
          placeholder="Who to ask for"
          autoCapitalize="words"
        />
        <Input
          label="Phone (optional)"
          value={supplierPhone}
          onChangeText={setSupplierPhone}
          placeholder="Phone number"
          keyboardType="phone-pad"
        />
        <Input
          label="Email (optional)"
          value={supplierEmail}
          onChangeText={setSupplierEmail}
          placeholder="Email address"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input
          label="Location (optional)"
          value={supplierLocation}
          onChangeText={setSupplierLocation}
          placeholder="Area or town"
          autoCapitalize="words"
        />
        {supplierError ? <Alert tone="danger">{supplierError}</Alert> : null}
      </Dialog>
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
  lookupHint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    marginBottom: spacing.md,
  },
  noteWrap: { marginTop: spacing.sm },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  plateInfo: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.primary,
    marginBottom: spacing.md,
  },
  addSupplierButton: { alignSelf: 'flex-start', marginTop: -spacing.sm, marginBottom: spacing.md },
  dnMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: spacing.xs,
  },
  goodsList: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  goodsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  goodsDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  goodsBody: { flex: 1, minWidth: 0 },
  goodsName: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: COLORS.text,
  },
  goodsDesc: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  goodsQty: {
    fontFamily: fontFamily.monoBold,
    fontSize: fontSize.sm,
    color: COLORS.ink,
  },
  confirmRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  employeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  employeeBody: { flex: 1 },
  employeeName: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: COLORS.text,
  },
  employeeMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  employeePhotoOk: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.success,
    marginTop: 4,
  },
  employeePhotoMissing: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.warn,
    marginTop: 4,
  },
  matchBox: {
    backgroundColor: COLORS.infoContainer,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  matchTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: COLORS.onInfoContainer,
  },
  matchMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.onInfoContainer,
    marginTop: 3,
  },
  matchHint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.onInfoContainer,
    marginTop: spacing.xs,
    lineHeight: 16,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  toolName: { flex: 1 },
  toolQty: { width: 74 },
  removeTool: { paddingBottom: 18 },
});
