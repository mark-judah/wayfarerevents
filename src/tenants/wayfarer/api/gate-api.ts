import { callScript } from '@/src/core/api/script-result';

export type GateDirectionFilter = 'All' | 'In' | 'Out';
export type GateDirection = 'In' | 'Out';

export type GateLogEntry = {
  id: string;
  gateTime: string | null;
  direction: string;
  personType: string;
  personName: string;
  company: string | null;
  phone: string | null;
  idNumber: string | null;
  employee: string | null;
  employeeName: string | null;
  visitPurpose: string | null;
  supplier: string | null;
  supplierName: string | null;
  contractorService: string | null;
  supplierActivity: string | null;
  paymentMode: string | null;
  purchaseOrder: string | null;
  deliveryNote: string | null;
  deliveryNoteName: string | null;
  project: string | null;
  projectName: string | null;
  vehicle: string | null;
  vehicleNo: string | null;
  vehicleRegistration: string | null;
  driverName: string | null;
  destination: string | null;
  mileage: number;
  purpose: string | null;
  items: string | null;
  notes: string | null;
  securityOfficer: string | null;
  createdAt: string | null;
  /** An In visit with a matching checkout Out entry. */
  checkedOut: boolean;
};

export type GateLogPage = {
  data: GateLogEntry[];
  meta: { hasMore: boolean; nextOffset: number | null };
};

type ListMeta = { hasMore?: unknown; nextOffset?: unknown };

export async function fetchGateLogs(params: {
  direction: GateDirectionFilter;
  q: string;
  limit?: number;
  offset?: number;
}): Promise<GateLogPage> {
  const payload = await callScript<GateLogEntry[]>({
    method: 'GET',
    url: '/api/method/listGateLogs',
    params: {
      direction: params.direction,
      q: params.q,
      limit: params.limit ?? 50,
      offset: params.offset ?? 0,
    },
  });
  const meta = (payload.meta ?? {}) as ListMeta;
  return {
    data: Array.isArray(payload.data) ? payload.data : [],
    meta: {
      hasMore: meta.hasMore === true,
      nextOffset: typeof meta.nextOffset === 'number' ? meta.nextOffset : null,
    },
  };
}

export type GateLinkDoctype =
  | 'Supplier'
  | 'Purchase Order'
  | 'Delivery Note'
  | 'Project'
  | 'Vehicle'
  | 'Employee';

export type GateLinkOption = { id: string; label: string; detail: string };

export async function searchGateLinks(params: {
  doctype: GateLinkDoctype;
  q: string;
  employeeType?: 'casual' | 'staff';
  supplierKind?: 'supplier' | 'contractor';
}): Promise<GateLinkOption[]> {
  const payload = await callScript<GateLinkOption[]>({
    method: 'GET',
    url: '/api/method/searchGateLinks',
    params: {
      doctype: params.doctype,
      q: params.q,
      employee_type: params.employeeType ?? '',
      supplier_kind: params.supplierKind ?? '',
    },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export type SaveGateLogInput = {
  direction: GateDirection;
  personType: string;
  personName: string;
  company?: string;
  phone?: string;
  idNumber?: string;
  employee?: string;
  visitPurpose?: string;
  supplier?: string;
  contractorService?: string;
  supplierActivity?: string;
  paymentMode?: string;
  purchaseOrder?: string;
  deliveryNote?: string;
  project?: string;
  vehicle?: string;
  vehicleRegistration?: string;
  driverName?: string;
  destination?: string;
  mileage?: number;
  purpose?: string;
  items?: string;
  notes?: string;
  clientId: string;
};

export type SaveGateLogResult = {
  id: string;
  gateTime: string | null;
  direction: string;
  personType: string;
  personName: string;
  alreadyRecorded: boolean;
};

export async function saveGateLog(input: SaveGateLogInput): Promise<SaveGateLogResult> {
  const payload = await callScript<SaveGateLogResult>({
    method: 'POST',
    url: '/api/method/saveGateLog',
    data: {
      direction: input.direction,
      person_type: input.personType,
      person_name: input.personName,
      company: input.company ?? '',
      phone: input.phone ?? '',
      id_number: input.idNumber ?? '',
      employee: input.employee ?? '',
      visit_purpose: input.visitPurpose ?? '',
      supplier: input.supplier ?? '',
      contractor_service: input.contractorService ?? '',
      supplier_activity: input.supplierActivity ?? '',
      payment_mode: input.paymentMode ?? '',
      purchase_order: input.purchaseOrder ?? '',
      delivery_note: input.deliveryNote ?? '',
      project: input.project ?? '',
      vehicle: input.vehicle ?? '',
      vehicle_registration: input.vehicleRegistration ?? '',
      driver_name: input.driverName ?? '',
      destination: input.destination ?? '',
      mileage: input.mileage ?? 0,
      purpose: input.purpose ?? '',
      items: input.items ?? '',
      notes: input.notes ?? '',
      client_id: input.clientId,
    },
  });
  return payload.data;
}

export type GateOptions = {
  purposes: string[];
  contractorServices: string[];
  supplierActivities: string[];
  paymentModes: string[];
};

export async function fetchGateOptions(): Promise<GateOptions> {
  const payload = await callScript<GateOptions>({
    method: 'GET',
    url: '/api/method/getGateOptions',
  });
  return payload.data;
}

export type GateOptionKind =
  | 'purpose'
  | 'contractor_service'
  | 'supplier_activity'
  | 'payment_mode';

export async function createGateOption(
  kind: GateOptionKind,
  value: string,
): Promise<{ value: string; created: boolean }> {
  const payload = await callScript<{ value: string; created: boolean }>({
    method: 'POST',
    url: '/api/method/createGateOption',
    data: { kind, value },
  });
  return payload.data;
}
