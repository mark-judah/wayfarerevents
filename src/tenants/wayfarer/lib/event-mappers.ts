import { formatDateRange } from '@/src/core/date';
import type {
  RawEventClaim,
  RawEventCrewMember,
  RawEventDetail,
  RawEventListItem,
} from '@/src/tenants/wayfarer/api/events-api';

export type EventStatus = 'Open' | 'Completed' | 'Cancelled';
export type EventTone = 'live' | 'open' | 'completed' | 'cancelled';
export type ClaimTone = 'warn' | 'info' | 'success' | 'danger';

export type EventSummary = {
  id: string;
  name: string;
  customer: string;
  venue: string;
  startDate: string | null;
  endDate: string | null;
  dateRange: string;
  status: EventStatus;
  statusTone: EventTone;
  live: boolean;
  guests: number | null;
  eventType: string | null;
  orderValue: number;
  invoiced: number;
  received: number;
  balanceDue: number;
  revenue: number;
  costs: number;
  profit: number;
  margin: number | null;
  crewCount: number;
  crewTotal: number;
  claimTotal: number;
  enquiry: string | null;
  salesOrder: string | null;
};

export type EventInfo = {
  id: string;
  name: string;
  customer: string;
  venue: string;
  contact: string | null;
  contactPhone: string | null;
  maxCasuals: number;
  maxDays: number;
  startDate: string | null;
  endDate: string | null;
  dateRange: string;
  status: EventStatus;
  statusTone: EventTone;
  live: boolean;
  guests: number | null;
  eventType: string | null;
  costCenter: string | null;
  company: string | null;
  enquiry: string | null;
  salesOrder: string | null;
};

export type MoneyBreakdown = {
  orderValue: number;
  invoiced: number;
  received: number;
  balanceDue: number;
  revenue: number;
  crewWages: number;
  fuel: number;
  transport: number;
  meals: number;
  otherCosts: number;
  totalCosts: number;
  claimsTotal: number;
  profit: number;
  margin: number | null;
};

export type CostLine = {
  key: 'crewWages' | 'fuel' | 'transport' | 'meals' | 'otherCosts';
  label: string;
  amount: number;
  share: number;
};

export type CrewMember = {
  employee: string;
  name: string;
  role: string;
  employmentType: string;
  photo: string | null;
  hasPhoto: boolean;
  isTeamLeader: boolean;
  days: number;
  rate: number;
  amount: number;
  presentDays: number;
  absentDays: number;
};

export type EventClaim = {
  id: string;
  employee: string;
  employeeName: string;
  status: string;
  approvalStatus: string | null;
  date: string | null;
  createdAt: string | null;
  approvedBy: string | null;
  claimed: number;
  sanctioned: number;
  reimbursed: number;
  docstatus: number;
  shift: string | null;
  paymentDate: string | null;
  paymentReference: string | null;
  paymentEntry: string | null;
  modeOfPayment: string | null;
  statusTone: ClaimTone;
};

export type EventDetail = {
  event: EventInfo;
  money: MoneyBreakdown;
  costLines: CostLine[];
  crew: CrewMember[];
  claims: EventClaim[];
};

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function nullableNum(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function text(value: unknown, fallback = '—'): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function eventStatus(raw: unknown): EventStatus {
  const value = String(raw ?? '').toLowerCase();
  if (value === 'cancelled') return 'Cancelled';
  if (value === 'completed') return 'Completed';
  // Unknown or new server statuses stay visible as open work.
  return 'Open';
}

function toneFor(status: EventStatus, live: boolean): EventTone {
  if (status === 'Cancelled') return 'cancelled';
  if (status === 'Completed') return 'completed';
  return live ? 'live' : 'open';
}

function marginOf(profit: number, revenue: number, rawMargin: unknown): number | null {
  const given = nullableNum(rawMargin);
  if (given != null) return given;
  return revenue > 0 ? Math.round((profit * 1000) / revenue) / 10 : null;
}

export function mapEventSummary(raw: RawEventListItem): EventSummary {
  const status = eventStatus(raw.status);
  const live = raw.live === true;
  const invoiced = num(raw.invoiced);
  const received = num(raw.received);
  const profit = num(raw.profit);
  const revenue = num(raw.revenue);

  return {
    id: raw.id,
    name: text(raw.name, raw.id),
    customer: text(raw.customer),
    venue: text(raw.venue),
    startDate: nullableText(raw.startDate),
    endDate: nullableText(raw.endDate),
    dateRange: formatDateRange(raw.startDate, raw.endDate),
    status,
    statusTone: toneFor(status, live),
    live,
    guests: nullableNum(raw.guests),
    eventType: nullableText(raw.eventType),
    orderValue: num(raw.orderValue),
    invoiced,
    received,
    balanceDue: invoiced - received,
    revenue,
    costs: num(raw.costs),
    profit,
    margin: marginOf(profit, revenue, raw.margin),
    crewCount: num(raw.crewCount),
    crewTotal: num(raw.crewTotal),
    claimTotal: num(raw.claimTotal),
    enquiry: nullableText(raw.enquiry),
    salesOrder: nullableText(raw.salesOrder),
  };
}

const CLAIM_TONES: Record<string, ClaimTone> = {
  pending: 'warn',
  approved: 'warn',
  'awaiting payment': 'warn',
  paid: 'success',
  cancelled: 'danger',
};

function mapClaim(raw: RawEventClaim): EventClaim {
  const status = text(raw.status, 'Pending');
  return {
    id: raw.id,
    employee: raw.employee,
    employeeName: text(raw.employeeName, raw.employee),
    status,
    approvalStatus: nullableText(raw.approvalStatus),
    date: nullableText(raw.date),
    createdAt: nullableText(raw.createdAt),
    approvedBy: nullableText(raw.approvedBy),
    claimed: num(raw.claimed),
    sanctioned: num(raw.sanctioned),
    reimbursed: num(raw.reimbursed),
    docstatus: num(raw.docstatus),
    shift: nullableText(raw.shift),
    paymentDate: nullableText(raw.paymentDate),
    paymentReference: nullableText(raw.paymentReference),
    paymentEntry: nullableText(raw.paymentEntry),
    modeOfPayment: nullableText(raw.modeOfPayment),
    statusTone: CLAIM_TONES[status.toLowerCase()] ?? 'info',
  };
}

function mapCrew(raw: RawEventCrewMember): CrewMember {
  return {
    employee: raw.employee,
    name: text(raw.name, raw.employee),
    role: text(raw.role, 'Team member'),
    employmentType: raw.employmentType === 'Permanent' ? 'Permanent' : 'Casual',
    photo: nullableText(raw.photo),
    hasPhoto: raw.hasPhoto === true,
    isTeamLeader: raw.isTeamLeader === true,
    days: num(raw.days),
    rate: num(raw.rate),
    amount: num(raw.amount),
    presentDays: num(raw.presentDays),
    absentDays: num(raw.absentDays),
  };
}

export function mapEventDetail(raw: RawEventDetail): EventDetail {
  const event = raw.event;
  const status = eventStatus(event.status);
  const live = event.live === true;
  const money: MoneyBreakdown = {
    orderValue: num(raw.money.orderValue),
    invoiced: num(raw.money.invoiced),
    received: num(raw.money.received),
    balanceDue: num(raw.money.balanceDue),
    revenue: num(raw.money.revenue),
    crewWages: num(raw.money.crewWages),
    fuel: num(raw.money.fuel),
    transport: num(raw.money.transport),
    meals: num(raw.money.meals),
    otherCosts: num(raw.money.otherCosts),
    totalCosts: num(raw.money.totalCosts),
    claimsTotal: num(raw.money.claimsTotal),
    profit: num(raw.money.profit),
    margin: marginOf(num(raw.money.profit), num(raw.money.revenue), raw.money.margin),
  };

  // Bars are read against whichever is larger: revenue earned or costs spent.
  const scale = Math.max(money.revenue, money.totalCosts, 1);
  const costLines: CostLine[] = (
    [
      ['crewWages', 'Crew wages', money.crewWages],
      ['fuel', 'Fuel', money.fuel],
      ['transport', 'Transport', money.transport],
      ['meals', 'Meals', money.meals],
      ['otherCosts', 'Other costs', money.otherCosts],
    ] as const
  ).map(([key, label, amount]) => ({ key, label, amount, share: amount / scale }));

  return {
    event: {
      id: event.id,
      name: text(event.name, event.id),
      customer: text(event.customer),
      venue: text(event.venue),
      contact: nullableText(event.contact),
      contactPhone: nullableText(event.contactPhone),
      maxCasuals: num(event.maxCasuals),
      maxDays: num(event.maxDays),
      startDate: nullableText(event.startDate),
      endDate: nullableText(event.endDate),
      dateRange: formatDateRange(event.startDate, event.endDate),
      status,
      statusTone: toneFor(status, live),
      live,
      guests: nullableNum(event.guests),
      eventType: nullableText(event.eventType),
      costCenter: nullableText(event.costCenter),
      company: nullableText(event.company),
      enquiry: nullableText(event.enquiry),
      salesOrder: nullableText(event.salesOrder),
    },
    money,
    costLines,
    crew: Array.isArray(raw.crew) ? raw.crew.map(mapCrew) : [],
    claims: Array.isArray(raw.claims) ? raw.claims.map(mapClaim) : [],
  };
}
