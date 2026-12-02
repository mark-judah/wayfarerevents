import { todayISO } from '@/src/core/date';
import { formatMoney } from './format';
import type { EventSummary } from './event-mappers';

export type AttentionKind = 'loss' | 'noCrew' | 'unpaid';
export type AttentionTone = 'danger' | 'warn' | 'info';

export type AttentionItem = {
  eventId: string;
  eventName: string;
  kind: AttentionKind;
  message: string;
  tone: AttentionTone;
};

export type DashboardSummary = {
  openCount: number;
  liveCount: number;
  totalRevenue: number;
  totalProfit: number;
  totalClaims: number;
  avgMargin: number | null;
  attention: AttentionItem[];
  upcoming: EventSummary[];
};

/** One dashboard row per open event that needs a decision, strongest first. */
function attentionFor(event: EventSummary): AttentionItem | null {
  const base = { eventId: event.id, eventName: event.name };
  if (event.profit < 0) {
    return {
      ...base,
      kind: 'loss',
      tone: 'danger',
      message: `${formatMoney(Math.abs(event.profit))} loss`,
    };
  }
  if (event.crewCount === 0) {
    return { ...base, kind: 'noCrew', tone: 'warn', message: 'No crew assigned' };
  }
  if (event.invoiced > event.received) {
    return {
      ...base,
      kind: 'unpaid',
      tone: 'info',
      message: `${formatMoney(event.invoiced - event.received)} outstanding`,
    };
  }
  return null;
}

export function summariseEvents(events: EventSummary[]): DashboardSummary {
  const open = events.filter((e) => e.status === 'Open');
  const totalRevenue = events.reduce((sum, e) => sum + e.revenue, 0);
  const totalProfit = events.reduce((sum, e) => sum + e.profit, 0);
  const totalClaims = events.reduce((sum, e) => sum + e.claimTotal, 0);
  const today = todayISO();

  const attention = open
    .map(attentionFor)
    .filter((row): row is AttentionItem => row !== null);

  const upcoming = open
    .filter((e) => e.startDate != null && e.startDate >= today)
    .sort((a, b) => (a.startDate as string).localeCompare(b.startDate as string));

  return {
    openCount: open.length,
    liveCount: open.filter((e) => e.live).length,
    totalRevenue,
    totalProfit,
    totalClaims,
    avgMargin: totalRevenue > 0 ? Math.round((totalProfit * 1000) / totalRevenue) / 10 : null,
    attention,
    upcoming,
  };
}

/** Client-side search over the loaded page: name, customer or venue. */
export function filterEvents(events: EventSummary[], query: string): EventSummary[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return events;
  return events.filter((e) =>
    [e.name, e.customer, e.venue].some((value) => value.toLowerCase().includes(needle)),
  );
}
