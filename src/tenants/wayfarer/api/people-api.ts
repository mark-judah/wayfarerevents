import { callScript } from '@/src/core/api/script-result';

export type CrewMatch = {
  id: string;
  name: string;
  status: string | null;
  employmentType: string;
  phone: string | null;
  idNumber: string | null;
  photo: string | null;
  hasPhoto: boolean;
  hasAccount: boolean;
};

/** GET /api/method/findCrewById — duplicate Kenyan ID check. */
export async function findCrewById(
  idNumber: string,
  eventId?: string | null,
): Promise<{ found: boolean; employee: CrewMatch | null }> {
  const payload = await callScript<{ found: boolean; employee: CrewMatch | null }>({
    method: 'GET',
    url: '/api/method/findCrewById',
    params: { id_number: idNumber, ...(eventId ? { event: eventId } : {}) },
  });
  return payload.data;
}

export type CrewProfile = {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  status: string | null;
  employmentType: string;
  phone: string | null;
  idNumber: string | null;
  photo: string | null;
  hasPhoto: boolean;
  hasAccount: boolean;
  userId: string | null;
  username?: string | null;
  email?: string | null;
  location?: string | null;
  canManageCrew?: boolean;
};

export type RegisterCrewParams = {
  name: string;
  phone: string;
  idNumber: string;
  image: string;
  event?: string | null;
};

export type RegisteredCrew = {
  id: string;
  name: string;
  employmentType: string;
  phone: string;
  idNumber: string;
  photo: string;
  userId: string;
  username: string;
  event: string | null;
  eventAssigned: boolean;
};

export async function registerCrewMember(params: RegisterCrewParams): Promise<RegisteredCrew> {
  const payload = await callScript<RegisteredCrew>({
    method: 'POST',
    url: '/api/method/registerCrewMember',
    data: {
      name: params.name,
      phone: params.phone,
      id_number: params.idNumber,
      image: params.image,
      event: params.event ?? '',
    },
  });
  return payload.data;
}

export async function fetchCrewProfile(id: string): Promise<CrewProfile> {
  const payload = await callScript<CrewProfile>({
    method: 'GET',
    url: '/api/method/getCrewProfile',
    params: { id },
  });
  return payload.data;
}

export type UpdateCrewProfileParams = {
  id: string;
  name: string;
  phone: string;
  idNumber: string;
  image?: string | null;
};

export async function updateCrewProfile(params: UpdateCrewProfileParams): Promise<CrewProfile> {
  const payload = await callScript<CrewProfile>({
    method: 'POST',
    url: '/api/method/updateCrewProfile',
    data: {
      id: params.id,
      name: params.name,
      phone: params.phone,
      id_number: params.idNumber,
      image: params.image ?? '',
    },
  });
  return payload.data;
}

export async function updateCrewPhoto(params: {
  id: string;
  image: string;
}): Promise<{ id: string; name: string; photo: string; hasPhoto: boolean }> {
  const payload = await callScript<{
    id: string;
    name: string;
    photo: string;
    hasPhoto: boolean;
  }>({
    method: 'POST',
    url: '/api/method/updateCrewPhoto',
    data: { id: params.id, image: params.image },
  });
  return payload.data;
}

export async function resetCrewPassword(
  id: string,
): Promise<{ id: string; name: string; phone: string; username: string }> {
  const payload = await callScript<{
    id: string;
    name: string;
    phone: string;
    username: string;
  }>({
    method: 'POST',
    url: '/api/method/resetCrewPassword',
    data: { id },
  });
  return payload.data;
}

export type EventTeamCrew = {
  employee: string;
  name: string;
  employmentType: string;
  phone: string | null;
  idNumber: string | null;
  photo: string | null;
  hasPhoto: boolean;
  hasAccount: boolean;
  status?: string | null;
  role: string | null;
  shift?: string | null;
  isTeamLeader: boolean;
  days: number | null;
  rate: number | null;
  amount: number | null;
};

export type EventTeam = {
  event: {
    id: string;
    name: string;
    status: string | null;
    startDate: string | null;
    endDate: string | null;
    venue: string | null;
  };
  viewer: {
    canManageCrew: boolean;
    isTeamLeader: boolean;
    employeeId: string | null;
    employmentType: string | null;
  };
  crew: EventTeamCrew[];
};

export async function fetchEventTeam(eventId: string): Promise<EventTeam> {
  const payload = await callScript<EventTeam>({
    method: 'GET',
    url: '/api/method/getEventTeam',
    params: { event: eventId },
  });
  return payload.data;
}

export async function addEventCrew(params: {
  eventId: string;
  employeeId: string;
}): Promise<{ event: string; employee: string; name: string }> {
  const payload = await callScript<{ event: string; employee: string; name: string }>({
    method: 'POST',
    url: '/api/method/addEventCrew',
    data: { event: params.eventId, employee: params.employeeId },
  });
  return payload.data;
}

export type EventCrewShift = 'Day' | 'Night' | 'Both';

export type UpdateEventCrewParams = {
  eventId: string;
  employeeId: string;
  days?: number;
  rate?: number;
  role?: string;
  shift?: EventCrewShift;
  isTeamLeader?: boolean;
};

export async function updateEventCrew(
  params: UpdateEventCrewParams,
): Promise<{
  event: string;
  employee: string;
  days: number;
  rate: number;
  amount: number;
  role: string | null;
  shift?: string | null;
  isTeamLeader: boolean;
}> {
  const data: Record<string, unknown> = {
    event: params.eventId,
    employee: params.employeeId,
  };
  if (params.days !== undefined) data.days = params.days;
  if (params.rate !== undefined) data.rate = params.rate;
  if (params.role !== undefined) data.role = params.role;
  if (params.shift !== undefined) data.shift = params.shift;
  if (params.isTeamLeader !== undefined) data.is_team_leader = params.isTeamLeader ? 1 : 0;
  const payload = await callScript<{
    event: string;
    employee: string;
    days: number;
    rate: number;
    amount: number;
    role: string | null;
    shift?: string | null;
    isTeamLeader: boolean;
  }>({
    method: 'POST',
    url: '/api/method/updateEventCrew',
    data,
  });
  return payload.data;
}
