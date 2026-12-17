import { callScript } from '@/src/core/api/script-result';

export type CasualGroup = 'all' | 'withEvent' | 'noEvent';

export type RawAttendanceSummary = {
  presentDays: number;
  halfDays: number;
  absentDays: number;
  lastDate: string | null;
};

export type RawCasualEvent = {
  id: string;
  name: string | null;
  status: string | null;
  startDate: string | null;
  endDate: string | null;
  venue: string | null;
  role: string | null;
  days: number;
  rate: number;
  amount: number;
  attendance: RawAttendanceSummary;
};

export type RawCasualListItem = {
  id: string;
  name: string | null;
  status: string | null;
  designation: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  userId: string | null;
  idNumber: string | null;
  location: string | null;
  nextOfKin: string | null;
  nextOfKinPhone: string | null;
  employmentType?: string | null;
  photo?: string | null;
  hasAccount?: boolean;
  isTeamLeader?: boolean;
  hasEvent: boolean;
  eventCount: number;
  event: RawCasualEvent | null;
  attendance: RawAttendanceSummary;
};

export type RawCasualEmployee = {
  id: string;
  name: string | null;
  status: string | null;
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
  employmentType?: string | null;
  photo?: string | null;
  hasAccount?: boolean;
  isTeamLeader?: boolean;
};

export type RawCasualAttendanceRow = {
  id: string;
  date: string | null;
  status: string | null;
  project: { id: string; name: string | null } | null;
  projectName: string | null;
};

export type RawCasualDetail = {
  employee: RawCasualEmployee;
  eventCount: number;
  assignments: RawCasualEvent[];
  attendance: RawCasualAttendanceRow[];
  attendanceSummary: RawAttendanceSummary;
};

type ListMeta = { hasMore?: unknown; nextOffset?: unknown };

export type CasualListPage = {
  data: RawCasualListItem[];
  meta: { hasMore: boolean; nextOffset: number | null };
};

export async function fetchCasualList(params: {
  group: CasualGroup;
  limit?: number;
  offset?: number;
  employmentType?: 'all' | 'casual' | 'permanent';
  q?: string;
}): Promise<CasualListPage> {
  const payload = await callScript<RawCasualListItem[]>({
    method: 'GET',
    url: '/api/method/listCasuals',
    params: {
      group: params.group,
      limit: params.limit ?? 50,
      offset: params.offset ?? 0,
      type: params.employmentType ?? 'all',
      ...(params.q ? { q: params.q } : {}),
    },
  });
  const meta = (payload.meta ?? {}) as ListMeta;
  return {
    data: Array.isArray(payload.data) ? payload.data : [],
    meta: {
      hasMore: meta.hasMore === true,
      nextOffset: typeof meta.nextOffset === 'number' ? meta.nextOffset : null,
    },
  };
}

export async function fetchCasualDetail(id: string): Promise<RawCasualDetail> {
  const payload = await callScript<RawCasualDetail>({
    method: 'GET',
    url: '/api/method/getCasual',
    params: { id },
  });
  return payload.data;
}

export type CreateCasualParams = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  gender: string;
  dateOfBirth: string;
  dateOfJoining: string;
  idNumber: string;
  location: string;
  nextOfKin: string;
  nextOfKinPhone: string;
  createUser: boolean;
  password: string;
};

export type CreatedCasual = {
  id: string;
  name: string;
  employmentType: string;
  status: string;
  company: string;
  userCreated: boolean;
  user: string | null;
};

export async function createCasual(params: CreateCasualParams): Promise<CreatedCasual> {
  const payload = await callScript<CreatedCasual>({
    method: 'POST',
    url: '/api/method/createCasual',
    data: {
      first_name: params.firstName,
      last_name: params.lastName,
      phone: params.phone,
      email: params.email,
      gender: params.gender,
      date_of_birth: params.dateOfBirth,
      date_of_joining: params.dateOfJoining,
      id_number: params.idNumber,
      location: params.location,
      next_of_kin: params.nextOfKin,
      next_of_kin_phone: params.nextOfKinPhone,
      create_user: params.createUser ? 1 : 0,
      password: params.password,
    },
  });
  return payload.data;
}
