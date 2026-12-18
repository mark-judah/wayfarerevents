import { callScript } from '@/src/core/api/script-result';

export type CostClaim = {
  id: string;
  employee: string;
  employeeName: string;
  project: string | null;
  projectName: string | null;
  date: string | null;
  createdAt?: string | null;
  approvedBy?: string | null;
  status: string | null;
  displayStatus: string;
  approvalStatus: string | null;
  docstatus: number;
  claimed: number;
  sanctioned: number;
  reimbursed: number;
  shift: string | null;
  attendance: string | null;
  paymentDate: string | null;
  paymentReference: string | null;
  paymentEntry: string | null;
  modeOfPayment: string | null;
  costCenter: string | null;
};

export async function listAllClaims(params?: {
  status?: string;
  event?: string;
  q?: string;
}): Promise<CostClaim[]> {
  const payload = await callScript<CostClaim[]>({
    method: 'GET',
    url: '/api/method/listAllClaims',
    params: {
      status: params?.status ?? 'all',
      event: params?.event ?? '',
      q: params?.q ?? '',
    },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function payExpenseClaim(params: {
  id: string;
  paymentDate: string;
  modeOfPayment: string;
  referenceNo?: string;
}): Promise<{
  id: string;
  paymentEntry: string;
  claimStatus: string | null;
  amount: number;
  paymentDate: string;
  reference: string | null;
  modeOfPayment: string;
  paidFrom: string;
}> {
  const payload = await callScript<{
    id: string;
    paymentEntry: string;
    claimStatus: string | null;
    amount: number;
    paymentDate: string;
    reference: string | null;
    modeOfPayment: string;
    paidFrom: string;
  }>({
    method: 'POST',
    url: '/api/method/payExpenseClaim',
    data: {
      id: params.id,
      payment_date: params.paymentDate,
      mode_of_payment: params.modeOfPayment,
      reference_no: params.referenceNo ?? '',
    },
  });
  return payload.data;
}

export type CostCenter = {
  id: string;
  name: string;
  fullName: string;
  parent: string | null;
  isGroup: boolean;
  company: string | null;
  disabled: boolean;
};

export async function listCostCenters(params?: {
  q?: string;
  group?: 'groups' | 'leaf';
}): Promise<CostCenter[]> {
  const payload = await callScript<CostCenter[]>({
    method: 'GET',
    url: '/api/method/listCostCenters',
    params: { q: params?.q ?? '', group: params?.group ?? '' },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createCostCenter(params: {
  name: string;
  parent: string;
  company?: string;
}): Promise<{ id: string; name: string; parent: string; company: string }> {
  const payload = await callScript<{ id: string; name: string; parent: string; company: string }>({
    method: 'POST',
    url: '/api/method/createCostCenter',
    data: { name: params.name, parent: params.parent, company: params.company ?? '' },
  });
  return payload.data;
}

export type BreakageType = 'Internal' | 'External' | 'Customer';

export type Breakage = {
  id: string;
  breakageType: BreakageType;
  employee: string | null;
  employeeName: string | null;
  outsiderName: string | null;
  outsiderCompany: string | null;
  customer: string | null;
  customerName: string | null;
  salesInvoice: string | null;
  project: string | null;
  projectName: string | null;
  item: string | null;
  itemName: string | null;
  qty: number;
  rate: number;
  date: string | null;
  amount: number;
  deductedAmount: number;
  outstanding: number;
  description: string | null;
  photo: string | null;
  status: string;
  recordedBy: string | null;
  approvedBy: string | null;
  decisionNote: string | null;
  salarySlip: string | null;
};

export async function listBreakages(params?: {
  event?: string;
  status?: string;
}): Promise<Breakage[]> {
  const payload = await callScript<Breakage[]>({
    method: 'GET',
    url: '/api/method/listBreakages',
    params: { event: params?.event ?? '', status: params?.status ?? 'all' },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createBreakage(params: {
  breakageType: BreakageType;
  employee?: string | null;
  outsiderName?: string;
  outsiderCompany?: string;
  customer?: string | null;
  project?: string | null;
  item: string;
  qty: number;
  rate: number;
  breakageDate: string;
  description?: string;
  photo?: string | null;
}): Promise<{
  id: string;
  status: string;
  amount: number;
  item: string | null;
  itemName: string | null;
  qty: number;
  rate: number;
}> {
  const payload = await callScript<{
    id: string;
    status: string;
    amount: number;
    item: string | null;
    itemName: string | null;
    qty: number;
    rate: number;
  }>({
    method: 'POST',
    url: '/api/method/createBreakage',
    data: {
      breakage_type: params.breakageType,
      employee: params.employee ?? '',
      outsider_name: params.outsiderName ?? '',
      outsider_company: params.outsiderCompany ?? '',
      customer: params.customer ?? '',
      project: params.project ?? '',
      item: params.item,
      qty: params.qty,
      rate: params.rate,
      breakage_date: params.breakageDate,
      description: params.description ?? '',
      photo: params.photo ?? '',
    },
  });
  return payload.data;
}

export async function chargeBreakage(params: {
  id: string;
}): Promise<{
  id: string;
  customer: string;
  customerName: string;
  amount: number;
  grandTotal: number;
  status: string;
  salesInvoice: string;
}> {
  const payload = await callScript<{
    id: string;
    customer: string;
    customerName: string;
    amount: number;
    grandTotal: number;
    status: string;
    salesInvoice: string;
  }>({
    method: 'POST',
    url: '/api/method/chargeBreakage',
    data: { id: params.id },
  });
  return payload.data;
}

export async function decideBreakage(params: {
  id: string;
  action: 'approve' | 'reject';
  note?: string;
}): Promise<{ id: string; status: string }> {
  const payload = await callScript<{ id: string; status: string }>({
    method: 'POST',
    url: '/api/method/decideBreakage',
    data: { id: params.id, action: params.action, note: params.note ?? '' },
  });
  return payload.data;
}

export type PurchaseOrder = {
  id: string;
  supplier: string;
  supplierName: string;
  date: string | null;
  scheduleDate: string | null;
  amount: number;
  currency: string | null;
  status: string | null;
  project: string | null;
  eventName: string | null;
  costCenter: string | null;
  docstatus: number;
  remarks: string | null;
};

export async function listPurchaseOrders(params?: {
  status?: string;
  event?: string;
  q?: string;
}): Promise<PurchaseOrder[]> {
  const payload = await callScript<PurchaseOrder[]>({
    method: 'GET',
    url: '/api/method/listPurchaseOrders',
    params: {
      status: params?.status ?? 'all',
      event: params?.event ?? '',
      q: params?.q ?? '',
    },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createPurchaseOrder(params: {
  supplier: string;
  project?: string | null;
  costCenter?: string | null;
  transactionDate: string;
  expectedDate: string;
  remarks?: string;
  items: { item_code?: string; description: string; qty: number; rate: number }[];
}): Promise<{
  id: string;
  status: string;
  supplier: string;
  supplierName: string;
  amount: number;
  currency: string;
  date: string;
  project: string | null;
  costCenter: string | null;
}> {
  const payload = await callScript<{
    id: string;
    status: string;
    supplier: string;
    supplierName: string;
    amount: number;
    currency: string;
    date: string;
    project: string | null;
    costCenter: string | null;
  }>({
    method: 'POST',
    url: '/api/method/createPurchaseOrder',
    data: {
      supplier: params.supplier,
      project: params.project ?? '',
      cost_center: params.costCenter ?? '',
      transaction_date: params.transactionDate,
      expected_date: params.expectedDate,
      remarks: params.remarks ?? '',
      items: params.items,
    },
  });
  return payload.data;
}

export type PaymentLedgerEntry = {
  id: string;
  source: string;
  date: string | null;
  direction: 'In' | 'Out';
  category: string;
  party: string | null;
  partyName: string | null;
  amount: number;
  mode: string | null;
  reference: string | null;
  document: string | null;
  event: string | null;
  eventName: string | null;
  costCenter: string | null;
  remarks: string | null;
};

export async function listPayments(params?: {
  fromDate?: string;
  toDate?: string;
  direction?: 'all' | 'in' | 'out';
  category?: string;
}): Promise<PaymentLedgerEntry[]> {
  const payload = await callScript<PaymentLedgerEntry[]>({
    method: 'GET',
    url: '/api/method/listPayments',
    params: {
      from_date: params?.fromDate ?? '',
      to_date: params?.toDate ?? '',
      direction: params?.direction ?? 'all',
      category: params?.category ?? 'all',
    },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export type PayrollSlip = {
  name: string;
  employee: string;
  employeeName: string;
  startDate: string | null;
  endDate: string | null;
  grossPay: number;
  totalDeduction: number;
  breakages: number;
  netPay: number;
  status: string | null;
  docstatus: number;
};

export type EventPayroll = {
  event: {
    id: string;
    name: string;
    status: string | null;
    startDate: string | null;
    endDate: string | null;
    costCenter: string | null;
  };
  payrollEntry: {
    id: string;
    status: string | null;
    postingDate: string | null;
    startDate: string | null;
    endDate: string | null;
  } | null;
  slips: PayrollSlip[];
  owed: { employee: string; name: string; amount: number }[];
  canRun: boolean;
  runBlockReason: string | null;
};

export async function fetchEventPayroll(eventId: string): Promise<EventPayroll> {
  const payload = await callScript<EventPayroll>({
    method: 'GET',
    url: '/api/method/getEventPayroll',
    params: { event: eventId },
  });
  return payload.data;
}

export async function runEventPayroll(eventId: string): Promise<{
  payrollEntry: string;
  slips: PayrollSlip[];
  totalGross: number;
  totalNet: number;
  breakagesDeducted: number;
}> {
  const payload = await callScript<{
    payrollEntry: string;
    slips: PayrollSlip[];
    totalGross: number;
    totalNet: number;
    breakagesDeducted: number;
  }>({
    method: 'POST',
    url: '/api/method/runEventPayroll',
    data: { event: eventId },
  });
  return payload.data;
}

export async function payCrewWages(params: {
  eventId: string;
  payrollEntry?: string;
  paidFrom: string;
  referenceNo: string;
  paymentDate: string;
}): Promise<{
  journalEntry: string;
  amount: number;
  paymentDate: string;
  reference: string;
  paidFrom: string;
}> {
  const payload = await callScript<{
    journalEntry: string;
    amount: number;
    paymentDate: string;
    reference: string;
    paidFrom: string;
  }>({
    method: 'POST',
    url: '/api/method/payCrewWages',
    data: {
      event: params.eventId,
      payroll_entry: params.payrollEntry ?? '',
      paid_from: params.paidFrom,
      reference_no: params.referenceNo,
      payment_date: params.paymentDate,
    },
  });
  return payload.data;
}

export type MyPayment = {
  id: string;
  document: string;
  kind: 'claim' | 'wages';
  label: string;
  date: string | null;
  amount: number;
  reference: string | null;
  mode: string | null;
  eventId: string | null;
  eventName: string | null;
  status: string | null;
};

export async function fetchMyPayments(): Promise<{
  employee: { id: string; name: string };
  payments: MyPayment[];
}> {
  const payload = await callScript<{
    employee: { id: string; name: string };
    payments: MyPayment[];
  }>({
    method: 'GET',
    url: '/api/method/listMyPayments',
  });
  return payload.data;
}

export type Supplier = {
  id: string;
  name: string;
  supplierGroup: string | null;
  supplierType: string | null;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  location: string | null;
  disabled: boolean;
};

export async function listSuppliers(q = ''): Promise<Supplier[]> {
  const payload = await callScript<Supplier[]>({
    method: 'GET',
    url: '/api/method/listSuppliers',
    params: { q },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function saveSupplier(params: {
  id?: string;
  supplierName: string;
  supplierGroup?: string;
  supplierType?: string;
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
  location?: string;
}): Promise<Supplier> {
  const payload = await callScript<Supplier>({
    method: 'POST',
    url: '/api/method/saveSupplier',
    data: {
      id: params.id ?? '',
      supplier_name: params.supplierName,
      supplier_group: params.supplierGroup ?? '',
      supplier_type: params.supplierType ?? 'Company',
      contact_person: params.contactPerson ?? '',
      contact_phone: params.contactPhone ?? '',
      contact_email: params.contactEmail ?? '',
      location: params.location ?? '',
    },
  });
  return payload.data;
}

export type Customer = {
  id: string;
  name: string;
  customerType: string | null;
  group: string | null;
  phone: string | null;
  email: string | null;
  disabled: boolean;
};

export async function listCustomers(q = ''): Promise<Customer[]> {
  const payload = await callScript<Customer[]>({
    method: 'GET',
    url: '/api/method/listCustomers',
    params: { q },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function saveCustomer(params: {
  id?: string;
  customerName: string;
  customerType?: string;
  phone?: string;
  email?: string;
}): Promise<Customer> {
  const payload = await callScript<Customer>({
    method: 'POST',
    url: '/api/method/saveCustomer',
    data: {
      id: params.id ?? '',
      customer_name: params.customerName,
      customer_type: params.customerType ?? 'Company',
      phone: params.phone ?? '',
      email: params.email ?? '',
    },
  });
  return payload.data;
}

export type CatalogItem = {
  id: string;
  itemCode: string;
  name: string;
  itemGroup: string | null;
  uom: string | null;
  standardRate: number;
  isStockItem: boolean;
  isSalesItem: boolean;
  isPurchaseItem: boolean;
  disabled: boolean;
};

export async function listItems(
  q = '',
  options?: { salesOnly?: boolean; code?: string },
): Promise<CatalogItem[]> {
  const payload = await callScript<CatalogItem[]>({
    method: 'GET',
    url: '/api/method/listItems',
    params: {
      q,
      sales_only: options?.salesOnly ? '1' : '',
      code: options?.code ?? '',
    },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function saveItem(params: {
  itemCode?: string;
  itemName: string;
  itemGroup?: string;
  stockUom?: string;
  standardRate?: number;
  isStockItem?: boolean;
  isSalesItem?: boolean;
  isPurchaseItem?: boolean;
  description?: string;
}): Promise<CatalogItem> {
  const payload = await callScript<CatalogItem>({
    method: 'POST',
    url: '/api/method/saveItem',
    data: {
      item_code: params.itemCode ?? '',
      item_name: params.itemName,
      item_group: params.itemGroup ?? '',
      stock_uom: params.stockUom ?? 'Nos',
      standard_rate: params.standardRate ?? 0,
      is_stock_item: params.isStockItem ? 1 : 0,
      is_sales_item: params.isSalesItem ? 1 : 0,
      is_purchase_item: params.isPurchaseItem ? 1 : 0,
      description: params.description ?? '',
    },
  });
  return payload.data;
}
