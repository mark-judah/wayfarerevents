import { callScript } from '@/src/core/api/script-result';

export type RawEnquiry = {
  id: string;
  title: string | null;
  customer: string | null;
  customerName: string | null;
  eventType: string | null;
  guests: number | null;
  status: string;
  eventDate: string | null;
  venue: string | null;
  estimatedValue: number;
  quotation: string | null;
  salesOrder: string | null;
  project: string | null;
  createdAt: string | null;
  modifiedAt: string | null;
};

export type RawEnquiryCost = {
  id: string;
  category: string | null;
  item: string | null;
  description: string | null;
  qty: number;
  rate: number;
  amount: number;
};

export type RawEnquiryDetail = {
  enquiry: RawEnquiry;
  costs: RawEnquiryCost[];
};

type ListMeta = { hasMore?: unknown; nextOffset?: unknown };

export type EnquiryListPage = {
  data: RawEnquiry[];
  meta: { hasMore: boolean; nextOffset: number | null };
};

export async function fetchEnquiryList(params: {
  limit?: number;
  offset?: number;
}): Promise<EnquiryListPage> {
  const payload = await callScript<RawEnquiry[]>({
    method: 'GET',
    url: '/api/method/listEnquiries',
    params: {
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

export async function fetchEnquiryDetail(id: string): Promise<RawEnquiryDetail> {
  const payload = await callScript<RawEnquiryDetail>({
    method: 'GET',
    url: '/api/method/getEnquiry',
    params: { id },
  });
  return payload.data;
}

export type CreateEnquiryParams = {
  customerName: string;
  phone: string;
  eventType: string;
  guests: number;
  eventDate: string;
};

export type CreatedEnquiry = {
  id: string;
  name: string;
  status: string;
  eventType: string | null;
  eventDate: string | null;
  guests: number;
};

export async function createEnquiry(params: CreateEnquiryParams): Promise<CreatedEnquiry> {
  const payload = await callScript<CreatedEnquiry>({
    method: 'POST',
    url: '/api/method/createEnquiry',
    data: {
      customer_name: params.customerName,
      phone: params.phone,
      event_type: params.eventType,
      guests: params.guests,
      event_date: params.eventDate,
    },
  });
  return payload.data;
}
