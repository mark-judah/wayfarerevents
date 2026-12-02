import { mapEventDetail, mapEventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import type { RawEventDetail, RawEventListItem } from '@/src/tenants/wayfarer/api/events-api';
import {
  formatCompactMoney,
  formatMoney,
  formatPercent,
  initials,
} from '@/src/tenants/wayfarer/lib/format';

function rawEvent(overrides: Partial<RawEventListItem> = {}): RawEventListItem {
  return {
    id: 'PROJ-0013',
    name: 'Acacia Wedding',
    customer: 'Acme Ltd',
    venue: 'Karen',
    startDate: '2026-12-12',
    endDate: '2026-12-14',
    status: 'Open',
    live: true,
    guests: 120,
    eventType: 'Wedding',
    orderValue: 1000,
    invoiced: 800,
    received: 200,
    revenue: 1000,
    costs: 800,
    profit: 200,
    margin: 20,
    crewCount: 4,
    crewTotal: 100,
    claimTotal: 50,
    enquiry: 'ENQ-1',
    salesOrder: 'SO-1',
    ...overrides,
  };
}

function rawDetail(): RawEventDetail {
  return {
    event: {
      id: 'PROJ-0013',
      name: 'Acacia Wedding',
      customer: 'Acme Ltd',
      venue: 'Karen',
      contact: 'Jane Host',
      contactPhone: '0700000000',
      maxCasuals: 10,
      maxDays: 2,
      startDate: '2026-12-12',
      endDate: '2026-12-13',
      status: 'Open',
      live: true,
      guests: 120,
      eventType: 'Wedding',
      costCenter: 'CC-1',
      company: 'WCL',
      enquiry: 'ENQ-1',
      salesOrder: 'SO-1',
    },
    money: {
      orderValue: 1000,
      invoiced: 800,
      received: 200,
      balanceDue: 600,
      revenue: 1000,
      crewWages: 100,
      fuel: 50,
      transport: 60,
      meals: 40,
      otherCosts: 10,
      totalCosts: 260,
      claimsTotal: 50,
      profit: 740,
      margin: 74,
    },
    crew: [
      {
        employee: 'HR-1',
        name: 'Jane Doe',
        role: 'Server',
        days: 1.5,
        rate: 100,
        amount: 150,
        presentDays: 1.5,
        absentDays: 0,
      },
    ],
    attendance: [],
    claims: [
      {
        id: 'EXP-1',
        employee: 'HR-1',
        employeeName: 'Jane Doe',
        status: 'Pending',
        approvalStatus: 'Draft',
        date: '2026-12-12',
        claimed: 500,
        sanctioned: 0,
        reimbursed: 0,
        docstatus: 0,
      },
      {
        id: 'EXP-2',
        employee: 'HR-2',
        employeeName: 'John Doe',
        status: 'Paid',
        approvalStatus: 'Approved',
        date: '2026-12-11',
        claimed: 300,
        sanctioned: 300,
        reimbursed: 300,
        docstatus: 1,
      },
    ],
  };
}

describe('mapEventSummary', () => {
  it('normalizes the list DTO and formats the date range', () => {
    const event = mapEventSummary(rawEvent());

    expect(event.name).toBe('Acacia Wedding');
    expect(event.dateRange).toBe('12–14 Dec 2026');
    expect(event.balanceDue).toBe(600);
    expect(event.status).toBe('Open');
    expect(event.statusTone).toBe('live');
    expect(event.margin).toBe(20);
  });

  it('falls back to the project id and em dashes for missing text', () => {
    const event = mapEventSummary(rawEvent({ name: null, customer: null, venue: null }));

    expect(event.name).toBe('PROJ-0013');
    expect(event.customer).toBe('—');
    expect(event.venue).toBe('—');
  });

  it('treats unknown statuses as Open and maps the known tones', () => {
    expect(mapEventSummary(rawEvent({ status: 'On Hold', live: false })).status).toBe('Open');
    expect(mapEventSummary(rawEvent({ status: 'Completed', live: false })).statusTone).toBe('completed');
    expect(mapEventSummary(rawEvent({ status: 'Cancelled', live: false })).statusTone).toBe('cancelled');
  });

  it('computes margin only when the server omits it', () => {
    expect(mapEventSummary(rawEvent({ margin: null, revenue: 0, profit: -50 })).margin).toBeNull();
    expect(mapEventSummary(rawEvent({ margin: null, revenue: 1000, profit: 125 })).margin).toBe(12.5);
  });

  it('coerces missing numbers to zero rather than NaN', () => {
    const event = mapEventSummary(
      rawEvent({ orderValue: undefined as unknown as number, profit: null as unknown as number }),
    );
    expect(event.orderValue).toBe(0);
    expect(event.profit).toBe(0);
    expect(Number.isNaN(event.crewCount)).toBe(false);
  });
});

describe('mapEventDetail', () => {
  it('maps money, costs and claims into a screen-ready model', () => {
    const detail = mapEventDetail(rawDetail());

    expect(detail.event.dateRange).toBe('12–13 Dec 2026');
    expect(detail.money.profit).toBe(740);
    expect(detail.costLines.map((line) => line.key)).toEqual([
      'crewWages',
      'fuel',
      'transport',
      'meals',
      'otherCosts',
    ]);
    expect(detail.costLines[0]).toMatchObject({ label: 'Crew wages', amount: 100 });
    expect(detail.costLines[0].share).toBeCloseTo(0.1);
    expect(detail.claims[0]).toMatchObject({ id: 'EXP-1', statusTone: 'warn' });
    expect(detail.claims[1]).toMatchObject({ id: 'EXP-2', statusTone: 'success' });
  });
});

describe('format helpers', () => {
  it('formats KES money with grouped digits and a leading sign', () => {
    expect(formatMoney(1234567)).toBe('KES 1,234,567');
    expect(formatMoney(0)).toBe('KES 0');
    expect(formatMoney(-500)).toBe('-KES 500');
  });

  it('formats compact money for tiles', () => {
    expect(formatCompactMoney(1_250_000)).toBe('KES 1.3M');
    expect(formatCompactMoney(25_000)).toBe('KES 25K');
    expect(formatCompactMoney(950)).toBe('KES 950');
    expect(formatCompactMoney(-2_400_000)).toBe('-KES 2.4M');
  });

  it('formats percentages and initials', () => {
    expect(formatPercent(12.34)).toBe('12.3%');
    expect(formatPercent(null)).toBe('—');
    expect(initials('Judah Kamau')).toBe('JK');
    expect(initials('Cher')).toBe('C');
    expect(initials('')).toBe('?');
  });
});
