import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';
import {
  addMonths,
  eventOccursOn,
  eventsInMonth,
  eventsOnDay,
  firstEventDay,
  monthCells,
  monthLabel,
  startOfMonth,
} from '@/src/tenants/wayfarer/features/home/calendar';

function event(overrides: Partial<EventSummary> = {}): EventSummary {
  return {
    id: 'EV-1',
    name: 'Acacia Wedding',
    customer: 'Acme Ltd',
    venue: 'Karen',
    startDate: '2026-12-01',
    endDate: '2026-12-03',
    dateRange: '1–3 Dec 2026',
    status: 'Open',
    statusTone: 'open',
    live: false,
    guests: null,
    eventType: null,
    orderValue: 0,
    invoiced: 0,
    received: 0,
    balanceDue: 0,
    revenue: 0,
    costs: 0,
    profit: 0,
    margin: null,
    crewCount: 0,
    crewTotal: 0,
    claimTotal: 0,
    enquiry: null,
    salesOrder: null,
    ...overrides,
  };
}

describe('event calendar helpers', () => {
  it('normalises and pages months', () => {
    expect(startOfMonth('2026-12-02')).toBe('2026-12-01');
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-01', -1)).toBe('2025-12-01');
    expect(monthLabel('2026-12-01')).toBe('December 2026');
  });

  it('builds a fixed Monday-first grid', () => {
    const cells = monthCells('2026-12-01');

    expect(cells).toHaveLength(35);
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBe('2026-12-01');
    expect(cells[31]).toBe('2026-12-31');
    expect(cells.filter(Boolean)).toHaveLength(31);

    // A month that needs six rows keeps them; February can fit in four.
    expect(monthCells('2026-08-01')).toHaveLength(42);
    expect(monthCells('2027-02-01')).toHaveLength(28);
  });

  it('marks every day of a multi-day event and its edge days', () => {
    const wedding = event();

    expect(eventOccursOn(wedding, '2026-11-30')).toBe(false);
    expect(eventOccursOn(wedding, '2026-12-01')).toBe(true);
    expect(eventOccursOn(wedding, '2026-12-02')).toBe(true);
    expect(eventOccursOn(wedding, '2026-12-03')).toBe(true);
    expect(eventOccursOn(wedding, '2026-12-04')).toBe(false);
  });

  it('handles open-ended and end-only events', () => {
    expect(eventOccursOn(event({ endDate: null }), '2026-12-01')).toBe(true);
    expect(eventOccursOn(event({ endDate: null }), '2026-12-02')).toBe(false);
    expect(eventOccursOn(event({ startDate: null, endDate: '2026-12-05' }), '2026-12-05')).toBe(
      true,
    );
    expect(eventOccursOn(event({ startDate: null, endDate: null }), '2026-12-05')).toBe(false);
  });

  it('sorts the day agenda by start date and name', () => {
    const later = event({ id: 'B', name: 'Board Dinner', startDate: '2026-12-02', endDate: null });
    const earlierA = event({ id: 'A', name: 'Acacia', startDate: '2026-12-02', endDate: null });
    const earlierB = event({ id: 'C', name: 'Concert', startDate: '2026-12-02', endDate: null });
    const spanning = event({ id: 'D', name: 'Long build', startDate: '2026-11-29', endDate: '2026-12-02' });

    const rows = eventsOnDay([later, earlierB, spanning, earlierA], '2026-12-02');
    expect(rows.map((row) => row.name)).toEqual(['Long build', 'Acacia', 'Board Dinner', 'Concert']);
  });

  it('counts events that overlap the month, including from another month', () => {
    const previous = event({ id: 'P', startDate: '2026-11-29', endDate: '2026-12-01' });
    const current = event({ id: 'C', startDate: '2026-12-20', endDate: '2026-12-20' });
    const next = event({ id: 'N', startDate: '2027-01-02', endDate: '2027-01-02' });
    const finished = event({ id: 'F', startDate: '2026-11-01', endDate: '2026-11-30' });

    const rows = eventsInMonth([previous, current, next, finished], '2026-12-01');
    expect(rows.map((row) => row.id)).toEqual(['P', 'C']);
  });

  it('finds the first marked day in a month', () => {
    const later = event({ id: 'L', startDate: '2026-12-18', endDate: null });
    const earlier = event({ id: 'E', startDate: '2026-12-04', endDate: null });

    expect(firstEventDay([later, earlier], '2026-12-01')).toBe('2026-12-04');
    expect(firstEventDay([later], '2026-11-01')).toBeNull();
  });
});
