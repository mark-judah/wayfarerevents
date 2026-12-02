import { dateOnly, formatDateLong } from '@/src/core/date';
import type {
  RawEnquiry,
  RawEnquiryCost,
  RawEnquiryDetail,
} from '@/src/tenants/wayfarer/api/enquiries-api';

export type EnquiryTone = 'open' | 'warn' | 'success' | 'danger' | 'neutral';

export type EnquirySummary = {
  id: string;
  title: string;
  customer: string;
  customerName: string | null;
  eventType: string | null;
  guests: number | null;
  status: string;
  statusTone: EnquiryTone;
  eventDate: string | null;
  dateLabel: string;
  venue: string | null;
  estimatedValue: number;
  quotation: string | null;
  salesOrder: string | null;
  project: string | null;
  links: string[];
  createdAt: string | null;
  modifiedAt: string | null;
};

export type EnquiryCostLine = {
  id: string;
  category: string | null;
  item: string | null;
  description: string | null;
  qty: number;
  rate: number;
  amount: number;
};

export type EnquiryDetail = {
  enquiry: EnquirySummary;
  costs: EnquiryCostLine[];
  total: number;
};

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function nullableNum(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function toneOf(status: string): EnquiryTone {
  const value = status.toLowerCase();
  if (value.includes('cancel') || value.includes('reject')) return 'danger';
  if (
    value.includes('project') ||
    value.includes('order') ||
    value.includes('invoice') ||
    value.includes('paid')
  ) {
    return 'success';
  }
  if (value.includes('quot')) return 'warn';
  if (value.includes('open') || value.includes('draft') || !value) return 'open';
  return 'neutral';
}

export function mapEnquirySummary(raw: RawEnquiry): EnquirySummary {
  const status = text(raw.status, 'Open');
  const date = dateOnly(raw.eventDate);
  const links: string[] = [];
  if (raw.quotation) links.push('Quotation');
  if (raw.salesOrder) links.push('Sales order');
  if (raw.project) links.push('Project');

  return {
    id: raw.id,
    title: text(raw.title) || text(raw.customerName) || text(raw.customer) || raw.id,
    customer: text(raw.customerName) || text(raw.customer) || '—',
    customerName: nullableText(raw.customerName),
    eventType: nullableText(raw.eventType),
    guests: nullableNum(raw.guests),
    status,
    statusTone: toneOf(status),
    eventDate: date,
    dateLabel: date ? formatDateLong(date) : '—',
    venue: nullableText(raw.venue),
    estimatedValue: num(raw.estimatedValue),
    quotation: nullableText(raw.quotation),
    salesOrder: nullableText(raw.salesOrder),
    project: nullableText(raw.project),
    links,
    createdAt: nullableText(raw.createdAt),
    modifiedAt: nullableText(raw.modifiedAt),
  };
}

function mapCost(raw: RawEnquiryCost): EnquiryCostLine {
  return {
    id: raw.id,
    category: nullableText(raw.category),
    item: nullableText(raw.item),
    description: nullableText(raw.description),
    qty: num(raw.qty),
    rate: num(raw.rate),
    amount: num(raw.amount),
  };
}

export function mapEnquiryDetail(raw: RawEnquiryDetail): EnquiryDetail {
  const enquiry = mapEnquirySummary(raw.enquiry);
  const costs = Array.isArray(raw.costs) ? raw.costs.map(mapCost) : [];
  const total = costs.length
    ? costs.reduce((sum, cost) => sum + cost.amount, 0)
    : enquiry.estimatedValue;
  return { enquiry, costs, total };
}

/** Client-side search over the loaded enquiry page. */
export function filterEnquiries(items: EnquirySummary[], query: string): EnquirySummary[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) =>
    [item.title, item.customer, item.venue ?? '', item.id, item.status].some((value) =>
      value.toLowerCase().includes(needle),
    ),
  );
}
