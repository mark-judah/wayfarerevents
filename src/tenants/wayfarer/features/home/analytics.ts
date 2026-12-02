import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';

export type MonthPoint = {
  key: string;
  label: string;
  revenue: number;
  costs: number;
  profit: number;
};

export type MixSegment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** The last `months` calendar months, oldest first, filled from event rows. */
export function monthlySeries(
  events: EventSummary[],
  months = 6,
  now = new Date(),
): MonthPoint[] {
  const points: MonthPoint[] = [];
  const byKey = new Map<string, MonthPoint>();

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = monthKey(date);
    const point: MonthPoint = {
      key,
      label: MONTHS[date.getMonth()],
      revenue: 0,
      costs: 0,
      profit: 0,
    };
    points.push(point);
    byKey.set(key, point);
  }

  for (const event of events) {
    if (!event.startDate) continue;
    const point = byKey.get(event.startDate.slice(0, 7));
    if (!point) continue;
    point.revenue += event.revenue;
    point.costs += event.costs;
    point.profit += event.profit;
  }

  return points;
}

/** Percentage change between the last two months' revenue, or null. */
export function revenueChange(series: MonthPoint[]): number | null {
  if (series.length < 2) return null;
  const previous = series[series.length - 2].revenue;
  const current = series[series.length - 1].revenue;
  if (previous === 0) return current === 0 ? null : 100;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function eventMix(events: EventSummary[], colors: [string, string, string]): MixSegment[] {
  let open = 0;
  let completed = 0;
  let cancelled = 0;
  for (const event of events) {
    if (event.status === 'Open') open += 1;
    else if (event.status === 'Completed') completed += 1;
    else cancelled += 1;
  }
  return [
    { key: 'open', label: 'Open', value: open, color: colors[0] },
    { key: 'completed', label: 'Completed', value: completed, color: colors[1] },
    { key: 'cancelled', label: 'Cancelled', value: cancelled, color: colors[2] },
  ].filter((segment) => segment.value > 0);
}
