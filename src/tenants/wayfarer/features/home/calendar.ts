import { dateOnly, shiftISO } from '@/src/core/date';
import type { EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';

export const CALENDAR_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function addMonths(iso: string, delta: number): string {
  const date = parseISO(startOfMonth(iso));
  date.setMonth(date.getMonth() + delta, 1);
  return toISO(date);
}

export function monthLabel(iso: string): string {
  const date = parseISO(iso);
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** Whole weeks, Monday first, with nulls only around the month. */
export function monthCells(monthISO: string): (string | null)[] {
  const first = parseISO(startOfMonth(monthISO));
  const year = first.getFullYear();
  const month = first.getMonth();
  const offset = (first.getDay() + 6) % 7;
  const dayCount = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((offset + dayCount) / 7) * 7;
  const cells: (string | null)[] = Array.from({ length: cellCount }, () => null);

  for (let day = 1; day <= dayCount; day += 1) {
    cells[offset + day - 1] = toISO(new Date(year, month, day));
  }
  return cells;
}

function eventStart(event: EventSummary): string | null {
  return dateOnly(event.startDate) ?? dateOnly(event.endDate);
}

function eventEnd(event: EventSummary): string | null {
  return dateOnly(event.endDate) ?? eventStart(event);
}

/** Multi-day events occupy every date in their range, inclusive. */
export function eventOccursOn(event: EventSummary, iso: string): boolean {
  const start = eventStart(event);
  if (!start) return false;
  const end = eventEnd(event) ?? start;
  return start <= iso && iso <= end;
}

function byStartThenName(a: EventSummary, b: EventSummary): number {
  const aStart = dateOnly(a.startDate) ?? dateOnly(a.endDate) ?? '';
  const bStart = dateOnly(b.startDate) ?? dateOnly(b.endDate) ?? '';
  return aStart.localeCompare(bStart) || a.name.localeCompare(b.name);
}

export function eventsOnDay(events: EventSummary[], iso: string): EventSummary[] {
  return events.filter((event) => eventOccursOn(event, iso)).sort(byStartThenName);
}

export function eventsInMonth(events: EventSummary[], monthISO: string): EventSummary[] {
  const first = startOfMonth(monthISO);
  const last = shiftISO(addMonths(first, 1), -1);
  return events
    .filter((event) => {
      const start = eventStart(event);
      if (!start) return false;
      const end = eventEnd(event) ?? start;
      return start <= last && end >= first;
    })
    .sort(byStartThenName);
}

/** The first date in the month with an event, used when paging months. */
export function firstEventDay(events: EventSummary[], monthISO: string): string | null {
  for (const cell of monthCells(monthISO)) {
    if (cell && events.some((event) => eventOccursOn(event, cell))) return cell;
  }
  return null;
}
