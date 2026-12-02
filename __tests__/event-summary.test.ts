import { mapEventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import { filterEvents, summariseEvents } from '@/src/tenants/wayfarer/lib/summary';
import type { RawEventListItem } from '@/src/tenants/wayfarer/api/events-api';
import { todayISO, shiftISO } from '@/src/core/date';

function raw(overrides: Partial<RawEventListItem> = {}): RawEventListItem {
  return {
    id: 'PROJ-1',
    name: 'Event One',
    customer: 'Acme',
    venue: 'Karen',
    startDate: shiftISO(todayISO(), 7),
    endDate: shiftISO(todayISO(), 8),
    status: 'Open',
    live: false,
    guests: 100,
    eventType: 'Wedding',
    orderValue: 1000,
    invoiced: 1000,
    received: 1000,
    revenue: 1000,
    costs: 800,
    profit: 200,
    margin: 20,
    crewCount: 4,
    crewTotal: 100,
    claimTotal: 0,
    enquiry: null,
    salesOrder: null,
    ...overrides,
  };
}

describe('summariseEvents', () => {
  it('totals only the rows it is given and derives the blended margin', () => {
    const events = [
      mapEventSummary(raw({ id: 'A', revenue: 1000, profit: 200, claimTotal: 50 })),
      mapEventSummary(raw({ id: 'B', revenue: 3000, profit: -300, claimTotal: 100 })),
    ];

    const summary = summariseEvents(events);

    expect(summary.openCount).toBe(2);
    expect(summary.totalRevenue).toBe(4000);
    expect(summary.totalProfit).toBe(-100);
    expect(summary.totalClaims).toBe(150);
    expect(summary.avgMargin).toBe(-2.5);
  });

  it('reports one attention row per open event, strongest issue first', () => {
    const events = [
      mapEventSummary(raw({ id: 'LOSS', profit: -500, crewCount: 2, invoiced: 1000, received: 400 })),
      mapEventSummary(raw({ id: 'NOCREW', profit: 100, crewCount: 0, invoiced: 1000, received: 400 })),
      mapEventSummary(raw({ id: 'UNPAID', profit: 100, crewCount: 2, invoiced: 1000, received: 400 })),
      mapEventSummary(raw({ id: 'FINE', profit: 100, crewCount: 2, invoiced: 1000, received: 1000 })),
    ];

    const summary = summariseEvents(events);

    expect(summary.attention.map((row) => row.eventId)).toEqual([
      'LOSS',
      'NOCREW',
      'UNPAID',
    ]);
    expect(summary.attention[0].kind).toBe('loss');
    expect(summary.attention[1].kind).toBe('noCrew');
    expect(summary.attention[2].kind).toBe('unpaid');
  });

  it('ignores completed and cancelled events for attention and upcoming', () => {
    const events = [
      mapEventSummary(raw({ id: 'DONE', status: 'Completed', profit: -10, crewCount: 0 })),
      mapEventSummary(raw({ id: 'GONE', status: 'Cancelled', profit: -10, crewCount: 0 })),
    ];

    const summary = summariseEvents(events);

    expect(summary.attention).toEqual([]);
    expect(summary.upcoming).toEqual([]);
  });

  it('orders upcoming open events by start date, excluding past and missing dates', () => {
    const events = [
      mapEventSummary(raw({ id: 'LATER', startDate: shiftISO(todayISO(), 20) })),
      mapEventSummary(raw({ id: 'SOON', startDate: shiftISO(todayISO(), 2) })),
      mapEventSummary(raw({ id: 'PAST', startDate: shiftISO(todayISO(), -2) })),
      mapEventSummary(raw({ id: 'NODATE', startDate: null, endDate: null })),
      mapEventSummary(raw({ id: 'DONE', status: 'Completed', startDate: shiftISO(todayISO(), 1) })),
    ];

    expect(summariseEvents(events).upcoming.map((e) => e.id)).toEqual(['SOON', 'LATER']);
  });

  it('returns a null blended margin when there is no revenue', () => {
    const summary = summariseEvents([mapEventSummary(raw({ revenue: 0, profit: 0 }))]);
    expect(summary.avgMargin).toBeNull();
  });
});

describe('filterEvents', () => {
  const events = [
    mapEventSummary(raw({ id: 'A', name: 'Acacia Wedding', customer: 'Acme Ltd', venue: 'Karen' })),
    mapEventSummary(raw({ id: 'B', name: 'Board Dinner', customer: 'Beta Co', venue: 'Westlands' })),
  ];

  it('matches name, customer and venue case-insensitively', () => {
    expect(filterEvents(events, 'acacia').map((e) => e.id)).toEqual(['A']);
    expect(filterEvents(events, 'BETA').map((e) => e.id)).toEqual(['B']);
    expect(filterEvents(events, 'westlands').map((e) => e.id)).toEqual(['B']);
  });

  it('returns everything for a blank query', () => {
    expect(filterEvents(events, '   ')).toHaveLength(2);
  });
});
