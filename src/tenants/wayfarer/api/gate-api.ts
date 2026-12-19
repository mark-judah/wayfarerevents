import { callScript } from '@/src/core/api/script-result';

export type GateTool = {
  name: string;
  quantity: number;
  returned?: boolean;
};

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
  idType: string | null;
  visitor: string | null;
  duplicateFlag: string | null;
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
  deliveryGoodsConfirmed?: boolean;
  project: string | null;
  projectName: string | null;
  vehicle: string | null;
  vehicleType: string | null;
  vehicleNo: string | null;
  vehicleRegistration: string | null;
  driverName: string | null;
  destination: string | null;
  mileage: number;
  purpose: string | null;
  items: string | null;
  tools: GateTool[];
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

export type GateLinkOption = {
  id: string;
  label: string;
  detail: string;
  photo?: string | null;
  idNumber?: string | null;
  employmentType?: string | null;
};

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
  idType?: string;
  employee?: string;
  visitPurpose?: string;
  supplier?: string;
  contractorService?: string;
  supplierActivity?: string;
  paymentMode?: string;
  purchaseOrder?: string;
  deliveryNote?: string;
  deliveryGoodsConfirmed?: boolean;
  project?: string;
  vehicle?: string;
  vehicleType?: string;
  vehicleRegistration?: string;
  driverName?: string;
  destination?: string;
  mileage?: number;
  purpose?: string;
  items?: string;
  tools?: { item_name: string; quantity: number; returned?: boolean }[];
  toolsReturned?: boolean;
  notes?: string;
  clientId: string;
};

export type SaveGateLogResult = {
  id: string;
  gateTime: string | null;
  direction: string;
  personType: string;
  personName: string;
  duplicateFlag?: string | null;
  warnings?: string[];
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
      id_type: input.idType ?? '',
      employee: input.employee ?? '',
      visit_purpose: input.visitPurpose ?? '',
      supplier: input.supplier ?? '',
      contractor_service: input.contractorService ?? '',
      supplier_activity: input.supplierActivity ?? '',
      payment_mode: input.paymentMode ?? '',
      purchase_order: input.purchaseOrder ?? '',
      delivery_note: input.deliveryNote ?? '',
      delivery_goods_confirmed: input.deliveryGoodsConfirmed ? 1 : 0,
      project: input.project ?? '',
      vehicle: input.vehicle ?? '',
      vehicle_type: input.vehicleType ?? '',
      vehicle_registration: input.vehicleRegistration ?? '',
      driver_name: input.driverName ?? '',
      destination: input.destination ?? '',
      mileage: input.mileage ?? 0,
      purpose: input.purpose ?? '',
      items: input.items ?? '',
      tools: input.tools ?? [],
      tools_returned: input.toolsReturned ? 1 : 0,
      notes: input.notes ?? '',
      client_id: input.clientId,
    },
  });
  return payload.data;
}

export type DeliveryNoteItem = {
  itemCode: string | null;
  itemName: string | null;
  description: string | null;
  qty: number;
  uom: string | null;
  warehouse: string | null;
};

export type DeliveryNoteInfo = {
  id: string;
  customer: string | null;
  customerName: string | null;
  postingDate: string | null;
  status: string | null;
  docstatus: number;
  project: string | null;
  projectName: string | null;
  items: DeliveryNoteItem[];
  itemCount: number;
  totalQty: number;
  grandTotal: number;
};

/** Delivery Note goods for the gate to verify and confirm before entry. */
export async function fetchDeliveryNote(name: string): Promise<DeliveryNoteInfo> {
  const payload = await callScript<DeliveryNoteInfo>({
    method: 'GET',
    url: '/api/method/getDeliveryNote',
    params: { name },
  });
  const data = payload.data;
  return {
    id: data?.id ?? name,
    customer: data?.customer ?? null,
    customerName: data?.customerName ?? null,
    postingDate: data?.postingDate ?? null,
    status: data?.status ?? null,
    docstatus: data?.docstatus ?? 0,
    project: data?.project ?? null,
    projectName: data?.projectName ?? null,
    items: Array.isArray(data?.items) ? data.items : [],
    itemCount: data?.itemCount ?? (Array.isArray(data?.items) ? data.items.length : 0),
    totalQty: data?.totalQty ?? 0,
    grandTotal: data?.grandTotal ?? 0,
  };
}

export type GateOptions = {
  purposes: string[];
  contractorServices: string[];
  supplierActivities: string[];
  paymentModes: string[];
  vehicleTypes: string[];
  personTypes: string[];
  tools: string[];
  eventTypes: string[];
  vehiclePurposes: string[];
};

export type PlateLookup = {
  plate: string | null;
  valid: boolean;
  format: string | null;
  vehicle: { id: string; plate: string; vehicleType: string | null } | null;
};

export async function lookupPlate(plate: string): Promise<PlateLookup> {
  const payload = await callScript<PlateLookup>({
    method: 'GET',
    url: '/api/method/lookupPlate',
    params: { plate },
  });
  return payload.data;
}

export type VisitorMatch = {
  visitor: {
    id: string;
    name: string;
    idType: string | null;
    idNumber: string | null;
    phone: string | null;
    company: string | null;
  } | null;
  matchedBy: string;
  flagged: boolean;
  flagReason: string | null;
  lastVisit: {
    id: string;
    gateTime: string | null;
    direction: string | null;
    personType: string | null;
    personName: string | null;
    company: string | null;
    phone: string | null;
    idNumber: string | null;
    idType: string | null;
    employee: string | null;
    employeeName: string | null;
    visitPurpose: string | null;
    purpose: string | null;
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
    vehicleType: string | null;
    vehicleRegistration: string | null;
    driverName: string | null;
    destination: string | null;
    items: string | null;
    notes: string | null;
  } | null;
};

export async function lookupVisitor(params: {
  idNumber?: string;
  idType?: string;
  name?: string;
  phone?: string;
  plate?: string;
}): Promise<VisitorMatch | null> {
  const payload = await callScript<{ match: VisitorMatch | null }>({
    method: 'GET',
    url: '/api/method/lookupVisitor',
    params: {
      id_number: params.idNumber ?? '',
      id_type: params.idType ?? '',
      name: params.name ?? '',
      phone: params.phone ?? '',
      plate: params.plate ?? '',
    },
  });
  return payload.data.match;
}

export async function fetchGateOptions(): Promise<GateOptions> {
  const payload = await callScript<GateOptions>({
    method: 'GET',
    url: '/api/method/getGateOptions',
  });
  const data = payload.data ?? ({} as GateOptions);
  return {
    purposes: Array.isArray(data.purposes) ? data.purposes : [],
    contractorServices: Array.isArray(data.contractorServices) ? data.contractorServices : [],
    supplierActivities: Array.isArray(data.supplierActivities) ? data.supplierActivities : [],
    paymentModes: Array.isArray(data.paymentModes) ? data.paymentModes : [],
    vehicleTypes: Array.isArray(data.vehicleTypes) ? data.vehicleTypes : [],
    personTypes: Array.isArray(data.personTypes) ? data.personTypes : [],
    tools: Array.isArray(data.tools) ? data.tools : [],
    eventTypes: Array.isArray(data.eventTypes) ? data.eventTypes : [],
    vehiclePurposes: Array.isArray(data.vehiclePurposes) ? data.vehiclePurposes : [],
  };
}

export type GateOptionKind =
  | 'purpose'
  | 'contractor_service'
  | 'supplier_activity'
  | 'payment_mode'
  | 'person_type'
  | 'tool'
  | 'event_type'
  | 'vehicle_purpose';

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

export type VehiclePlan = {
  id: string;
  date: string;
  vehicle: string;
  plate: string;
  vehicleType: string | null;
  project: string | null;
  projectName: string | null;
  driverName: string | null;
  destination: string | null;
  purpose: string | null;
  notes: string | null;
  status: string;
  vehicleArrived: boolean | null;
  tasksCompleted: boolean | null;
  actualNotes: string | null;
  completedBy: string | null;
  completedByName: string | null;
  completedOn: string | null;
  canComplete: boolean;
};

export type VehiclePlanVehicle = {
  id: string;
  plate: string;
  vehicleType: string | null;
};

export type VehiclePlanDay = {
  date: string;
  plans: VehiclePlan[];
  vehicles: VehiclePlanVehicle[];
  purposes: string[];
};

export async function fetchVehiclePlans(
  date?: string,
  project?: string,
): Promise<VehiclePlanDay> {
  const payload = await callScript<VehiclePlanDay>({
    method: 'GET',
    url: '/api/method/getVehiclePlans',
    params: {
      ...(date ? { date } : {}),
      ...(project ? { project } : {}),
    },
  });
  const data = payload.data;
  return {
    date: data?.date ?? date ?? '',
    plans: Array.isArray(data?.plans) ? data.plans : [],
    vehicles: Array.isArray(data?.vehicles) ? data.vehicles : [],
    purposes: Array.isArray(data?.purposes) ? data.purposes : [],
  };
}

export async function saveVehiclePlan(input: {
  vehicle: string;
  project?: string | null;
  planDate: string;
  driverName?: string;
  destination?: string;
  purpose?: string;
  notes?: string;
}): Promise<VehiclePlan> {
  const payload = await callScript<VehiclePlan>({
    method: 'POST',
    url: '/api/method/saveVehiclePlan',
    data: {
      vehicle: input.vehicle,
      project: input.project ?? '',
      plan_date: input.planDate,
      driver_name: input.driverName ?? '',
      destination: input.destination ?? '',
      purpose: input.purpose ?? '',
      notes: input.notes ?? '',
    },
  });
  return payload.data;
}

export async function completeVehiclePlan(input: {
  id: string;
  vehicleArrived: boolean;
  tasksCompleted: boolean;
  actualNotes?: string;
}): Promise<VehiclePlan> {
  const payload = await callScript<VehiclePlan>({
    method: 'POST',
    url: '/api/method/completeVehiclePlan',
    data: {
      id: input.id,
      vehicle_arrived: input.vehicleArrived ? 1 : 0,
      tasks_completed: input.tasksCompleted ? 1 : 0,
      actual_notes: input.actualNotes ?? '',
    },
  });
  return payload.data;
}

export type VehicleRecord = {
  id: string;
  plate: string;
  vehicleType: string | null;
  make: string | null;
  model: string | null;
};

export async function fetchVehicles(q = '', id = ''): Promise<VehicleRecord[]> {
  const payload = await callScript<VehicleRecord[]>({
    method: 'GET',
    url: '/api/method/listVehicles',
    params: { q, ...(id ? { id } : {}) },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function saveVehicle(input: {
  id?: string;
  licensePlate: string;
  vehicleType: string;
  make?: string;
  model?: string;
}): Promise<VehicleRecord> {
  const payload = await callScript<VehicleRecord>({
    method: 'POST',
    url: '/api/method/saveVehicle',
    data: {
      id: input.id ?? '',
      license_plate: input.licensePlate,
      vehicle_type: input.vehicleType,
      make: input.make ?? '',
      model: input.model ?? '',
    },
  });
  return payload.data;
}
