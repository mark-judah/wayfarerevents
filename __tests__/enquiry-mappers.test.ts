import {
  filterEnquiries,
  mapEnquiryDetail,
  mapEnquirySummary,
} from '@/src/tenants/wayfarer/lib/enquiry-mappers';
import type { RawEnquiry, RawEnquiryDetail } from '@/src/tenants/wayfarer/api/enquiries-api';

function raw(overrides: Partial<RawEnquiry> = {}): RawEnquiry {
  return {
    id: 'ENQ-0001',
    title: 'Acacia Wedding',
    customer: 'CUST-1',
    customerName: 'Acme Ltd',
    eventType: 'Wedding',
    guests: 120,
    status: 'Quotation',
    eventDate: '2026-12-18',
    venue: 'Karen',
    estimatedValue: 250000,
    quotation: 'QTN-0001',
    salesOrder: null,
    project: null,
    createdAt: '2026-12-01 10:00:00',
    modifiedAt: '2026-12-02 08:00:00',
    ...overrides,
  };
}

describe('mapEnquirySummary', () => {
  it('maps the list shape and derives status tone and links', () => {
    const enquiry = mapEnquirySummary(raw());

    expect(enquiry.title).toBe('Acacia Wedding');
    expect(enquiry.customer).toBe('Acme Ltd');
    expect(enquiry.statusTone).toBe('warn');
    expect(enquiry.dateLabel).toBe('18 Dec 2026');
    expect(enquiry.links).toEqual(['Quotation']);
    expect(enquiry.estimatedValue).toBe(250000);
  });

  it('falls back to customer/ID and handles an ISO datetime date', () => {
    const enquiry = mapEnquirySummary(
      raw({
        title: null,
        customerName: null,
        customer: 'Acme Ltd',
        eventDate: '2026-12-18T09:30:00',
      }),
    );
    expect(enquiry.title).toBe('Acme Ltd');
    expect(enquiry.dateLabel).toBe('18 Dec 2026');
  });

  it('maps known statuses to the chip tones', () => {
    expect(mapEnquirySummary(raw({ status: 'Open' })).statusTone).toBe('open');
    expect(mapEnquirySummary(raw({ status: 'Order' })).statusTone).toBe('success');
    expect(mapEnquirySummary(raw({ status: 'Project' })).statusTone).toBe('success');
    expect(mapEnquirySummary(raw({ status: 'Cancelled' })).statusTone).toBe('danger');
    expect(mapEnquirySummary(raw({ status: 'Something else' })).statusTone).toBe('neutral');
  });
});

describe('mapEnquiryDetail', () => {
  it('maps cost lines and totals them', () => {
    const detail: RawEnquiryDetail = {
      enquiry: raw(),
      costs: [
        { id: 'C1', category: 'Labour', item: 'Crew', description: null, qty: 2, rate: 1000, amount: 2000 },
        { id: 'C2', category: 'Transport', item: null, description: 'Truck', qty: 1, rate: 500, amount: 500 },
      ],
    };
    const mapped = mapEnquiryDetail(detail);
    expect(mapped.costs).toHaveLength(2);
    expect(mapped.total).toBe(2500);
    expect(mapped.enquiry.id).toBe('ENQ-0001');
  });
});

describe('filterEnquiries', () => {
  const items = [
    mapEnquirySummary(raw({ id: 'ENQ-0001', title: 'Acacia Wedding', customerName: 'Acme' })),
    mapEnquirySummary(raw({ id: 'ENQ-0002', title: 'Board Dinner', customerName: 'Beta', venue: 'Westlands' })),
  ];

  it('matches title, customer, venue and id', () => {
    expect(filterEnquiries(items, 'acacia').map((e) => e.id)).toEqual(['ENQ-0001']);
    expect(filterEnquiries(items, 'beta').map((e) => e.id)).toEqual(['ENQ-0002']);
    expect(filterEnquiries(items, 'westlands').map((e) => e.id)).toEqual(['ENQ-0002']);
    expect(filterEnquiries(items, 'ENQ-0001').map((e) => e.id)).toEqual(['ENQ-0001']);
  });

  it('returns everything for a blank query', () => {
    expect(filterEnquiries(items, '  ')).toHaveLength(2);
  });
});
