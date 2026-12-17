import { callScript } from '@/src/core/api/script-result';

export type StatusFilter = 'All' | 'Open' | 'Completed' | 'Cancelled';

export type RawEventListItem = {
  id: string;
  name: string | null;
  customer: string | null;
  venue: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  live: boolean;
  guests: number | null;
  eventType: string | null;
  orderValue: number;
  invoiced: number;
  received: number;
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

export type RawEventCrewMember = {
  employee: string;
  name: string;
  role: string | null;
  employmentType?: string | null;
  photo?: string | null;
  hasPhoto?: boolean;
  isTeamLeader?: boolean;
  hasAccount?: boolean;
  days: number;
  rate: number;
  amount: number;
  presentDays: number;
  absentDays: number;
};

export type RawEventClaim = {
  id: string;
  employee: string;
  employeeName: string | null;
  status: string;
  approvalStatus: string | null;
  date: string | null;
  createdAt?: string | null;
  approvedBy?: string | null;
  claimed: number;
  sanctioned: number;
  reimbursed: number;
  docstatus: number;
  shift?: string | null;
  attendance?: string | null;
  paymentDate?: string | null;
  paymentReference?: string | null;
  paymentEntry?: string | null;
  modeOfPayment?: string | null;
};

export type RawEventDetail = {
  event: {
    id: string;
    name: string | null;
    customer: string | null;
    venue: string | null;
    contact: string | null;
    contactPhone: string | null;
    maxCasuals: number;
    maxDays: number;
    startDate: string | null;
    endDate: string | null;
    status: string;
    live: boolean;
    guests: number | null;
    eventType: string | null;
    costCenter: string | null;
    company: string | null;
    enquiry: string | null;
    salesOrder: string | null;
  };
  money: {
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
  crew: RawEventCrewMember[];
  attendance: { employee: string; presentDays: number; absentDays: number }[];
  claims: RawEventClaim[];
};

type ListMeta = { hasMore?: unknown; nextOffset?: unknown };

export type EventListPage = {
  data: RawEventListItem[];
  meta: { hasMore: boolean; nextOffset: number | null };
};

/** GET /api/method/listEvents — one page, newest events first. */
export async function fetchEventList(params: {
  status: StatusFilter;
  limit?: number;
  offset?: number;
}): Promise<EventListPage> {
  const payload = await callScript<RawEventListItem[]>({
    method: 'GET',
    url: '/api/method/listEvents',
    params: {
      status: params.status,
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

/** GET /api/method/getEvent — one event with money, crew and claims. */
export async function fetchEventDetail(id: string): Promise<RawEventDetail> {
  const payload = await callScript<RawEventDetail>({
    method: 'GET',
    url: '/api/method/getEvent',
    params: { id },
  });
  return payload.data;
}

export type CreateEventParams = {
  projectName: string;
  venue: string;
  contact: string;
  contactPhone: string;
  maxCasuals: number;
  maxDays: number;
  startDate: string;
  endDate: string;
  enquiry?: string | null;
};

export type CreatedEvent = {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  venue: string | null;
  contact?: string | null;
  contactPhone?: string | null;
  maxCasuals?: number;
  maxDays?: number;
  enquiry?: string | null;
};

export async function createEvent(params: CreateEventParams): Promise<CreatedEvent> {
  const payload = await callScript<CreatedEvent>({
    method: 'POST',
    url: '/api/method/createEvent',
    data: {
      project_name: params.projectName,
      venue: params.venue,
      contact: params.contact,
      contact_phone: params.contactPhone,
      max_casuals: params.maxCasuals,
      max_days: params.maxDays,
      start_date: params.startDate,
      end_date: params.endDate,
      enquiry: params.enquiry ?? '',
    },
  });
  return payload.data;
}

export type UpdateEventParams = CreateEventParams & { id: string };

export async function updateEvent(params: UpdateEventParams): Promise<CreatedEvent> {
  const payload = await callScript<CreatedEvent>({
    method: 'POST',
    url: '/api/method/updateEvent',
    data: {
      id: params.id,
      project_name: params.projectName,
      venue: params.venue,
      contact: params.contact,
      contact_phone: params.contactPhone,
      max_casuals: params.maxCasuals,
      max_days: params.maxDays,
      start_date: params.startDate,
      end_date: params.endDate,
    },
  });
  return payload.data;
}
