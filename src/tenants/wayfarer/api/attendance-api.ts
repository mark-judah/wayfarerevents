import { callScript } from '@/src/core/api/script-result';

export type AttendanceStatus = 'Present' | 'Half Day' | 'Absent';
export type AttendanceShift = 'Day' | 'Night';

export type AttendanceCrew = {
  employee: string;
  name: string;
  role: string | null;
  shift?: string | null;
  employmentType?: string | null;
  photo?: string | null;
  hasPhoto?: boolean;
  hasAccount?: boolean;
  isTeamLeader?: boolean;
  days: number;
  rate: number | null;
  amount: number | null;
  status: AttendanceStatus | null;
  attendanceId: string | null;
  docstatus: number | null;
  attendanceProject: string | null;
  /** Already marked on a different event for this date. */
  conflictProject: string | null;
};

export type AttendanceSummary = {
  present: number;
  half: number;
  absent: number;
  unmarked: number;
};

export type AttendanceEventInfo = {
  id: string;
  name: string;
  status: string | null;
  startDate: string | null;
  endDate: string | null;
};

export type EventAttendance = {
  event: AttendanceEventInfo;
  date: string;
  shift?: AttendanceShift;
  crew: AttendanceCrew[];
  summary: AttendanceSummary;
  viewer?: { canManage: boolean; isTeamLeader: boolean };
};

export type AttendanceOverviewItem = {
  event: AttendanceEventInfo;
  crewCount: number;
  marked: number;
  summary: AttendanceSummary;
  complete: boolean;
  live: boolean;
};

export type AttendanceOverview = {
  date: string;
  events: AttendanceOverviewItem[];
  summary: AttendanceSummary;
};

export async function fetchAttendanceOverview(date: string): Promise<AttendanceOverview> {
  const payload = await callScript<AttendanceOverview>({
    method: 'GET',
    url: '/api/method/getAttendanceOverview',
    params: { date },
  });
  return payload.data;
}

export async function fetchEventAttendance(
  eventId: string,
  date: string,
  shift: AttendanceShift = 'Day',
): Promise<EventAttendance> {
  const payload = await callScript<EventAttendance>({
    method: 'GET',
    url: '/api/method/getEventAttendance',
    params: { event: eventId, date, shift },
  });
  return payload.data;
}

export async function saveAttendance(params: {
  eventId: string;
  date: string;
  shift?: AttendanceShift;
  entries: { employee: string; status: AttendanceStatus }[];
}): Promise<{ event: string; date: string; shift?: string; saved: number; assignmentsCreated?: number }> {
  const payload = await callScript<{
    event: string;
    date: string;
    shift?: string;
    saved: number;
    assignmentsCreated?: number;
  }>({
    method: 'POST',
    url: '/api/method/saveAttendance',
    data: {
      event: params.eventId,
      date: params.date,
      shift: params.shift ?? 'Day',
      entries: params.entries,
    },
  });
  return payload.data;
}

export type ShiftInfo = {
  name: string;
  startTime: string | null;
  endTime: string | null;
};

export type ShiftSettings = {
  shifts: ShiftInfo[];
  canEdit: boolean;
};

export async function fetchShiftSettings(): Promise<ShiftSettings> {
  const payload = await callScript<ShiftSettings>({
    method: 'GET',
    url: '/api/method/getShiftSettings',
  });
  return payload.data;
}

export async function updateShiftSettings(params: {
  dayStart: string;
  dayEnd: string;
  nightStart: string;
  nightEnd: string;
}): Promise<ShiftSettings> {
  const payload = await callScript<ShiftSettings>({
    method: 'POST',
    url: '/api/method/updateShiftSettings',
    data: {
      day_start: params.dayStart,
      day_end: params.dayEnd,
      night_start: params.nightStart,
      night_end: params.nightEnd,
    },
  });
  return payload.data;
}

export type AttendanceBucket = {
  present: number;
  half: number;
  absent: number;
  total: number;
};

export type AttendanceBreakdown = {
  fromDate: string;
  toDate: string;
  filters: { event: string; category: string; shift: string };
  overall: AttendanceBucket;
  byCategory: (AttendanceBucket & { key: string; label: string })[];
  byShift: (AttendanceBucket & { key: string; label: string })[];
  byEvent: {
    event: {
      id: string;
      name: string;
      status: string | null;
      startDate: string | null;
      endDate: string | null;
    };
    summary: AttendanceBucket;
    casual: AttendanceBucket;
    permanent: AttendanceBucket;
    day: AttendanceBucket;
    night: AttendanceBucket;
    people: AttendanceBreakdownPerson[];
  }[];
};

export type AttendanceBreakdownPerson = {
  id: string;
  employee: string;
  name: string;
  date: string | null;
  status: string | null;
  shift: string;
  employmentType: string;
};

export async function fetchAttendanceBreakdown(params: {
  fromDate: string;
  toDate: string;
  event?: string;
  category?: 'all' | 'casual' | 'permanent';
  shift?: 'all' | 'Day' | 'Night';
}): Promise<AttendanceBreakdown> {
  const payload = await callScript<AttendanceBreakdown>({
    method: 'GET',
    url: '/api/method/getAttendanceBreakdown',
    params: {
      from_date: params.fromDate,
      to_date: params.toDate,
      event: params.event && params.event !== 'all' ? params.event : '',
      category: params.category ?? 'all',
      shift: params.shift ?? 'all',
    },
  });
  return payload.data;
}
