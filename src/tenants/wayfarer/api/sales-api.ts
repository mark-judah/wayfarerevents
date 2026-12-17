import { callScript } from '@/src/core/api/script-result';

export type SalesLineInput = {
  itemCode?: string;
  description?: string;
  qty: number;
  rate?: number;
};

function serializeItems(items: SalesLineInput[]) {
  return items.map((line) => ({
    item_code: line.itemCode ?? '',
    description: line.description ?? '',
    qty: line.qty,
    rate: line.rate ?? '',
  }));
}

export type QuotationSummary = {
  id: string;
  customer: string;
  customerName: string;
  date: string | null;
  validTill: string | null;
  grandTotal: number;
  status: string | null;
  docstatus: number;
};

export async function listQuotations(customer?: string): Promise<QuotationSummary[]> {
  const payload = await callScript<QuotationSummary[]>({
    method: 'GET',
    url: '/api/method/listQuotations',
    params: { customer: customer ?? '' },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createQuotation(params: {
  customer: string;
  transactionDate?: string;
  validTill?: string;
  remarks?: string;
  items: SalesLineInput[];
}): Promise<QuotationSummary> {
  const payload = await callScript<QuotationSummary>({
    method: 'POST',
    url: '/api/method/createQuotation',
    data: {
      customer: params.customer,
      transaction_date: params.transactionDate ?? '',
      valid_till: params.validTill ?? '',
      remarks: params.remarks ?? '',
      items: serializeItems(params.items),
    },
  });
  return payload.data;
}

export type SalesOrderSummary = {
  id: string;
  customer: string;
  customerName: string;
  date: string | null;
  deliveryDate: string | null;
  grandTotal: number;
  status: string | null;
  docstatus: number;
  project: string | null;
  projectName: string | null;
  costCenter: string | null;
  perBilled: number;
  billingStatus: string | null;
};

export async function listSalesOrders(customer?: string): Promise<SalesOrderSummary[]> {
  const payload = await callScript<SalesOrderSummary[]>({
    method: 'GET',
    url: '/api/method/listSalesOrders',
    params: { customer: customer ?? '' },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createSalesOrder(params: {
  customer?: string;
  quotation?: string;
  project?: string | null;
  transactionDate?: string;
  deliveryDate?: string;
  remarks?: string;
  items?: SalesLineInput[];
}): Promise<SalesOrderSummary> {
  const payload = await callScript<SalesOrderSummary>({
    method: 'POST',
    url: '/api/method/createSalesOrder',
    data: {
      customer: params.customer ?? '',
      quotation: params.quotation ?? '',
      project: params.project ?? '',
      transaction_date: params.transactionDate ?? '',
      delivery_date: params.deliveryDate ?? '',
      remarks: params.remarks ?? '',
      items: serializeItems(params.items ?? []),
    },
  });
  return payload.data;
}

export type SalesInvoiceSummary = {
  id: string;
  customer: string;
  customerName: string;
  date: string | null;
  dueDate: string | null;
  grandTotal: number;
  outstandingAmount: number;
  status: string | null;
  docstatus: number;
  project: string | null;
  projectName: string | null;
  costCenter: string | null;
  remarks: string | null;
};

export async function listSalesInvoices(params?: {
  customer?: string;
  outstandingOnly?: boolean;
}): Promise<SalesInvoiceSummary[]> {
  const payload = await callScript<SalesInvoiceSummary[]>({
    method: 'GET',
    url: '/api/method/listSalesInvoices',
    params: {
      customer: params?.customer ?? '',
      outstanding_only: params?.outstandingOnly ? '1' : '',
    },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createSalesInvoice(params: {
  salesOrder?: string;
  customer?: string;
  project?: string | null;
  postingDate?: string;
  dueDate?: string;
  remarks?: string;
  items?: SalesLineInput[];
}): Promise<SalesInvoiceSummary & { salesOrder?: string | null, currency?: string }> {
  const payload = await callScript<SalesInvoiceSummary>({
    method: 'POST',
    url: '/api/method/createSalesInvoice',
    data: {
      sales_order: params.salesOrder ?? '',
      customer: params.customer ?? '',
      project: params.project ?? '',
      posting_date: params.postingDate ?? '',
      due_date: params.dueDate ?? '',
      remarks: params.remarks ?? '',
      items: serializeItems(params.items ?? []),
    },
  });
  return payload.data;
}

export type Receivable = {
  id: string;
  customer: string;
  customerName: string;
  date: string | null;
  dueDate: string | null;
  grandTotal: number;
  outstandingAmount: number;
  status: string | null;
  project: string | null;
  projectName: string | null;
};

export async function fetchReceivables(customer?: string): Promise<{
  total: number;
  invoices: Receivable[];
}> {
  const payload = await callScript<{ total: number; invoices: Receivable[] }>({
    method: 'GET',
    url: '/api/method/listReceivables',
    params: { customer: customer ?? '' },
  });
  return payload.data ?? { total: 0, invoices: [] };
}

export type CustomerReceipt = {
  id: string;
  customer: string;
  customerName: string;
  date: string | null;
  amount: number;
  mode: string | null;
  reference: string | null;
  remarks: string | null;
};

export async function listCustomerReceipts(customer?: string): Promise<CustomerReceipt[]> {
  const payload = await callScript<CustomerReceipt[]>({
    method: 'GET',
    url: '/api/method/listCustomerReceipts',
    params: { customer: customer ?? '' },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createCustomerReceipt(params: {
  customer: string;
  amount: number;
  modeOfPayment: string;
  referenceNo?: string;
  postingDate: string;
  salesInvoice?: string | null;
  remarks?: string;
}): Promise<{
  id: string;
  customer: string;
  customerName: string;
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  date: string;
  mode: string;
  reference: string | null;
  paidTo: string;
  references: { invoice: string; allocated: number }[];
}> {
  const payload = await callScript<{
    id: string;
    customer: string;
    customerName: string;
    amount: number;
    allocatedAmount: number;
    unallocatedAmount: number;
    date: string;
    mode: string;
    reference: string | null;
    paidTo: string;
    references: { invoice: string; allocated: number }[];
  }>({
    method: 'POST',
    url: '/api/method/createCustomerReceipt',
    data: {
      customer: params.customer,
      amount: params.amount,
      mode_of_payment: params.modeOfPayment,
      reference_no: params.referenceNo ?? '',
      posting_date: params.postingDate,
      sales_invoice: params.salesInvoice ?? '',
      remarks: params.remarks ?? '',
    },
  });
  return payload.data;
}
