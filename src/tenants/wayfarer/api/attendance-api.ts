import { callScript } from '@/src/core/api/script-result';

export type AttendanceStatus = 'Present' | 'Half Day' | 'Absent';

export type AttendanceCrew = {
  employee: string;
  name: string;
  role: string | null;
  days: number;
  rate: number;
  amount: number;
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
  crew: AttendanceCrew[];
  summary: AttendanceSummary;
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
): Promise<EventAttendance> {
  const payload = await callScript<EventAttendance>({
    method: 'GET',
    url: '/api/method/getEventAttendance',
    params: { event: eventId, date },
  });
  return payload.data;
}

export async function saveAttendance(params: {
  eventId: string;
  date: string;
  entries: { employee: string; status: AttendanceStatus }[];
}): Promise<{ event: string; date: string; saved: number }> {
  const payload = await callScript<{ event: string; date: string; saved: number }>({
    method: 'POST',
    url: '/api/method/saveAttendance',
    data: {
      event: params.eventId,
      date: params.date,
      entries: params.entries,
    },
  });
  return payload.data;
}
