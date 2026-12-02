import {
  eventMix,
  monthlySeries,
  revenueChange,
} from '@/src/tenants/wayfarer/features/home/analytics';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';

function event(overrides: Partial<EventSummary>): EventSummary {
  return {
    id: 'E',
    name: 'Event',
    customer: 'Customer',
    venue: 'Venue',
    startDate: '2026-12-02',
    endDate: '2026-12-02',
    dateRange: '2 Dec 2026',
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

describe('home analytics', () => {
  it('fills the last six months and sums revenue, costs and profit', () => {
    const series = monthlySeries(
      [
        event({ startDate: '2026-11-03', revenue: 100, costs: 60, profit: 40 }),
        event({ startDate: '2026-12-04', revenue: 200, costs: 120, profit: 80 }),
        event({ startDate: '2026-07-01', revenue: 999, costs: 0, profit: 999 }),
      ],
      6,
      new Date(2026, 11, 2),
    );

    expect(series.map((point) => point.label)).toEqual([
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ]);
    expect(series[4]).toMatchObject({ revenue: 100, costs: 60, profit: 40 });
    expect(series[5]).toMatchObject({ revenue: 200, costs: 120, profit: 80 });
  });

  it('calculates month-on-month revenue change', () => {
    const series = monthlySeries(
      [
        event({ startDate: '2026-11-03', revenue: 100 }),
        event({ startDate: '2026-12-04', revenue: 150 }),
      ],
      2,
      new Date(2026, 11, 2),
    );
    expect(revenueChange(series)).toBe(50);
  });

  it('groups event statuses and drops empty segments', () => {
    const segments = eventMix(
      [
        event({ status: 'Open' }),
        event({ status: 'Open' }),
        event({ status: 'Completed', statusTone: 'completed' }),
      ],
      ['#1', '#2', '#3'],
    );
    expect(segments.map((segment) => [segment.key, segment.value])).toEqual([
      ['open', 2],
      ['completed', 1],
    ]);
  });
});
