import { dateOnly, formatDateLong, formatDateRange } from '@/src/core/date';
import { employmentTypeLabel } from './people-rules';
import type {
  RawAttendanceSummary,
  RawCasualAttendanceRow,
  RawCasualDetail,
  RawCasualEvent,
  RawCasualListItem,
} from '@/src/tenants/wayfarer/api/casuals-api';

export type CasualTone = 'success' | 'danger' | 'warn' | 'neutral';
export type CasualEventTone = 'open' | 'success' | 'danger' | 'neutral';
export type AttendanceTone = 'success' | 'warn' | 'danger' | 'neutral';

export type AttendanceSummary = {
  presentDays: number;
  halfDays: number;
  absentDays: number;
  workedDays: number;
  lastDate: string | null;
  lastDateLabel: string;
};

export type CasualEvent = {
  id: string;
  name: string;
  status: string;
  statusTone: CasualEventTone;
  startDate: string | null;
  endDate: string | null;
  dateRange: string;
  venue: string | null;
  role: string;
  days: number;
  rate: number;
  amount: number;
  attendance: AttendanceSummary;
};

export type CasualSummary = {
  id: string;
  name: string;
  status: string;
  statusTone: CasualTone;
  designation: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  userId: string | null;
  idNumber: string | null;
  location: string | null;
  nextOfKin: string | null;
  nextOfKinPhone: string | null;
  employmentType: string;
  photo: string | null;
  hasAccount: boolean;
  isTeamLeader: boolean;
  hasEvent: boolean;
  eventCount: number;
  currentEvent: CasualEvent | null;
  attendance: AttendanceSummary;
};

export type CasualEmployee = {
  id: string;
  name: string;
  status: string;
  statusTone: CasualTone;
  designation: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  userId: string | null;
  idNumber: string | null;
  location: string | null;
  nextOfKin: string | null;
  nextOfKinPhone: string | null;
  dateOfJoining: string | null;
  dateOfJoiningLabel: string;
  employmentType: string;
  photo: string | null;
  hasAccount: boolean;
  isTeamLeader: boolean;
};

export type CasualAttendanceRow = {
  id: string;
  date: string | null;
  dateLabel: string;
  status: string;
  statusTone: AttendanceTone;
  eventId: string | null;
  eventName: string;
};

export type CasualDetail = {
  employee: CasualEmployee;
  eventCount: number;
  assignments: CasualEvent[];
  attendance: CasualAttendanceRow[];
  summary: AttendanceSummary;
};

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function workedDays(present: number, half: number): number {
  return Math.round((present + half * 0.5) * 10) / 10;
}

function summaryOf(raw: RawAttendanceSummary | null | undefined): AttendanceSummary {
  const presentDays = num(raw?.presentDays);
  const halfDays = num(raw?.halfDays);
  const lastDate = dateOnly(raw?.lastDate);
  return {
    presentDays,
    halfDays,
    absentDays: num(raw?.absentDays),
    workedDays: workedDays(presentDays, halfDays),
    lastDate,
    lastDateLabel: lastDate ? formatDateLong(lastDate) : '—',
  };
}

function employeeTone(status: string): CasualTone {
  const value = status.toLowerCase();
  if (value.includes('active')) return 'success';
  if (value.includes('inactive') || value.includes('left') || value.includes('terminat')) {
    return 'danger';
  }
  if (value.includes('leave')) return 'warn';
  return 'neutral';
}

function eventTone(status: string): CasualEventTone {
  const value = status.toLowerCase();
  if (value === 'open') return 'open';
  if (value === 'cancelled') return 'danger';
  if (value === 'completed') return 'neutral';
  return 'neutral';
}

function attendanceTone(status: string): AttendanceTone {
  const value = status.toLowerCase();
  if (value === 'present') return 'success';
  if (value === 'half day') return 'warn';
  if (value === 'absent') return 'danger';
  return 'neutral';
}

function mapEvent(raw: RawCasualEvent | null | undefined): CasualEvent | null {
  if (!raw) return null;
  const status = text(raw.status, 'Open');
  return {
    id: raw.id,
    name: text(raw.name, raw.id),
    status,
    statusTone: eventTone(status),
    startDate: dateOnly(raw.startDate),
    endDate: dateOnly(raw.endDate),
    dateRange: formatDateRange(raw.startDate, raw.endDate),
    venue: nullableText(raw.venue),
    role: text(raw.role, 'Team member'),
    days: num(raw.days),
    rate: num(raw.rate),
    amount: num(raw.amount),
    attendance: summaryOf(raw.attendance),
  };
}

export function mapCasualSummary(raw: RawCasualListItem): CasualSummary {
  const status = text(raw.status, '—');
  return {
    id: raw.id,
    name: text(raw.name, raw.id),
    status,
    statusTone: employeeTone(status),
    designation: nullableText(raw.designation),
    company: nullableText(raw.company),
    phone: nullableText(raw.phone),
    email: nullableText(raw.email),
    userId: nullableText(raw.userId),
    idNumber: nullableText(raw.idNumber),
    location: nullableText(raw.location),
    nextOfKin: nullableText(raw.nextOfKin),
    nextOfKinPhone: nullableText(raw.nextOfKinPhone),
    employmentType: employmentTypeLabel(raw.employmentType),
    photo: nullableText(raw.photo),
    hasAccount: raw.hasAccount === true,
    isTeamLeader: raw.isTeamLeader === true,
    hasEvent: raw.hasEvent === true,
    eventCount: num(raw.eventCount),
    currentEvent: mapEvent(raw.event),
    attendance: summaryOf(raw.attendance),
  };
}

function mapAttendanceRow(raw: RawCasualAttendanceRow): CasualAttendanceRow {
  const date = dateOnly(raw.date);
  const status = text(raw.status, '—');
  return {
    id: raw.id,
    date,
    dateLabel: date ? formatDateLong(date) : '—',
    status,
    statusTone: attendanceTone(status),
    eventId: raw.project?.id ?? null,
    eventName: text(raw.projectName) || text(raw.project?.name) || '—',
  };
}

export function mapCasualDetail(raw: RawCasualDetail): CasualDetail {
  const employee = raw.employee;
  const status = text(employee.status, '—');
  const joined = dateOnly(employee.dateOfJoining);
  return {
    employee: {
      id: employee.id,
      name: text(employee.name, employee.id),
      status,
      statusTone: employeeTone(status),
      designation: nullableText(employee.designation),
      company: nullableText(employee.company),
      phone: nullableText(employee.phone),
      email: nullableText(employee.email),
      userId: nullableText(employee.userId),
      idNumber: nullableText(employee.idNumber),
      location: nullableText(employee.location),
      nextOfKin: nullableText(employee.nextOfKin),
      nextOfKinPhone: nullableText(employee.nextOfKinPhone),
      dateOfJoining: joined,
      dateOfJoiningLabel: joined ? formatDateLong(joined) : '—',
      employmentType: employmentTypeLabel(employee.employmentType),
      photo: nullableText(employee.photo),
      hasAccount: employee.hasAccount === true,
      isTeamLeader: employee.isTeamLeader === true,
    },
    eventCount: num(raw.eventCount),
    assignments: Array.isArray(raw.assignments)
      ? raw.assignments.map(mapEvent).filter((item): item is CasualEvent => item !== null)
      : [],
    attendance: Array.isArray(raw.attendance) ? raw.attendance.map(mapAttendanceRow) : [],
    summary: summaryOf(raw.attendanceSummary),
  };
}

/** Client-side search over the loaded casuals page. */
export function filterCasuals(items: CasualSummary[], query: string): CasualSummary[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) =>
    [
      item.name,
      item.id,
      item.designation ?? '',
      item.idNumber ?? '',
      item.location ?? '',
      item.phone ?? '',
      item.employmentType,
      item.isTeamLeader ? 'team leader' : '',
      item.currentEvent?.name ?? '',
    ].some((value) => value.toLowerCase().includes(needle)),
  );
}
