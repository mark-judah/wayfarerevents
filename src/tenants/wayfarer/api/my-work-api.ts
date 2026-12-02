import { callScript } from '@/src/core/api/script-result';

export type MyEmployee = {
  id: string;
  name: string;
  company: string | null;
  status?: string | null;
  employmentType?: string | null;
};

export type MyAssignmentAttendance = {
  presentDays: number;
  halfDays: number;
  absentDays: number;
};

export type MyAssignment = {
  id: string;
  name: string;
  status: string | null;
  startDate: string | null;
  endDate: string | null;
  venue: string | null;
  role: string | null;
  days: number;
  rate: number;
  amount: number;
  attendance: MyAssignmentAttendance;
};

export type MyWork = {
  employee: MyEmployee;
  assignments: MyAssignment[];
};

export type ClaimProjectOption = {
  id: string;
  name: string;
  status: string | null;
  startDate: string | null;
  endDate: string | null;
};

export type ClaimOptions = {
  employee: MyEmployee;
  projects: ClaimProjectOption[];
  expenseTypes: string[];
};

export type MyClaim = {
  id: string;
  project: string | null;
  projectName: string | null;
  date: string | null;
  status: string | null;
  approvalStatus: string | null;
  docstatus: number;
  claimed: number;
  sanctioned: number;
  reimbursed: number;
};

export type MyClaims = {
  employee: MyEmployee;
  claims: MyClaim[];
};

export type CreateClaimParams = {
  project: string;
  expenseType: string;
  amount: number;
  date: string;
  description: string;
};

export type CreatedClaim = {
  id: string;
  project: string;
  postingDate: string;
  status: string | null;
  approvalStatus: string | null;
  docstatus: number;
  claimed: number;
};

export async function fetchMyWork(): Promise<MyWork> {
  const payload = await callScript<MyWork>({
    method: 'GET',
    url: '/api/method/getMyAssignments',
  });
  return payload.data;
}

export async function fetchClaimOptions(): Promise<ClaimOptions> {
  const payload = await callScript<ClaimOptions>({
    method: 'GET',
    url: '/api/method/getClaimOptions',
  });
  return payload.data;
}

export async function fetchMyClaims(): Promise<MyClaims> {
  const payload = await callScript<MyClaims>({
    method: 'GET',
    url: '/api/method/listMyClaims',
  });
  return payload.data;
}

export async function createExpenseClaim(params: CreateClaimParams): Promise<CreatedClaim> {
  const payload = await callScript<CreatedClaim>({
    method: 'POST',
    url: '/api/method/createExpenseClaim',
    data: {
      project: params.project,
      expense_type: params.expenseType,
      amount: params.amount,
      date: params.date,
      description: params.description,
    },
  });
  return payload.data;
}
