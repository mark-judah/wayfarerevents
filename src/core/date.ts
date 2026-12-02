// Small, dependency-free date helpers for YYYY-MM-DD values.
// (Avoids Intl, which Hermes only partially supports.)

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Local-time "today" as YYYY-MM-DD. */
export function todayISO(): string {
  return toISO(new Date());
}

/** Local-time "tomorrow" as YYYY-MM-DD. */
export function tomorrowISO(): string {
  return shiftISO(todayISO(), 1);
}

/** Shift a YYYY-MM-DD string by `days` (can be negative). */
export function shiftISO(iso: string, days: number): string {
  const dt = parseISO(iso);
  dt.setDate(dt.getDate() + days);
  return toISO(dt);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  const ms = parseISO(to).getTime() - parseISO(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** Friendly label: "Today" / "Tomorrow" / "Yesterday" / "Wed 18 Jun". */
export function formatDayLabel(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Today';
  if (iso === shiftISO(today, 1)) return 'Tomorrow';
  if (iso === shiftISO(today, -1)) return 'Yesterday';
  const dt = parseISO(iso);
  return `${WEEKDAYS[dt.getDay()]} ${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
}

/** The YYYY-MM-DD part of a date or datetime, or null. */
export function dateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : null;
}

/** "18 Jun · 14:05" for a datetime; the date alone when no time is present. */
export function formatDateTime(value: string | null | undefined): string {
  const iso = dateOnly(value);
  if (!iso) return '—';
  const time = value?.split(/[T ]/)[1]?.slice(0, 5) ?? '';
  return time ? `${formatDateShort(iso)} · ${time}` : formatDateShort(iso);
}

/** "18 Jun" — a compact date with no weekday. */
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = parseISO(iso);
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
}

/** "18 Jun 2026" — a full date. */
export function formatDateLong(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = parseISO(iso);
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

/**
 * A date range: "18–20 Jun 2026", "18 Jun – 2 Jul 2026", or one day.
 */
export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start && !end) return 'Date not set';
  if (!start) return formatDateLong(end);
  if (!end || end === start) return formatDateLong(start);
  const a = parseISO(start);
  const b = parseISO(end);
  const sameYear = a.getFullYear() === b.getFullYear();
  const sameMonth = sameYear && a.getMonth() === b.getMonth();
  if (sameMonth) return `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  if (sameYear) {
    return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  }
  return `${formatDateLong(start)} – ${formatDateLong(end)}`;
}

/** Days until a date: 0 today, negative once past. */
export function daysUntil(iso: string, from = todayISO()): number {
  return daysBetween(from, iso);
}
