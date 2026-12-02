import { fetchMyClaims, fetchMyWork } from '@/src/tenants/wayfarer/api/my-work-api';
import { useMyClaimsStore } from '@/src/tenants/wayfarer/state/my-claims-store';
import { useMyWorkStore } from '@/src/tenants/wayfarer/state/my-work-store';
import type { MyClaims, MyWork } from '@/src/tenants/wayfarer/api/my-work-api';

jest.mock('@/src/tenants/wayfarer/api/my-work-api', () => ({
  fetchMyWork: jest.fn(),
  fetchMyClaims: jest.fn(),
}));

const mockedWork = fetchMyWork as jest.MockedFunction<typeof fetchMyWork>;
const mockedClaims = fetchMyClaims as jest.MockedFunction<typeof fetchMyClaims>;

const work = (): MyWork => ({
  employee: {
    id: 'HR-EMP-1',
    name: 'Casual Test',
    company: 'Warefarer Company Limited',
    status: 'Active',
    employmentType: 'Casual',
  },
  assignments: [
    {
      id: 'PROJ-1',
      name: 'Acacia Wedding',
      status: 'Open',
      startDate: '2026-12-05',
      endDate: '2026-12-05',
      venue: 'Karen',
      role: 'Usher',
      days: 1,
      rate: 500,
      amount: 500,
      attendance: { presentDays: 0, halfDays: 0, absentDays: 0 },
    },
  ],
});

const claims = (): MyClaims => ({
  employee: {
    id: 'HR-EMP-1',
    name: 'Casual Test',
    company: 'Warefarer Company Limited',
  },
  claims: [
    {
      id: 'HR-EXP-1',
      project: 'PROJ-1',
      projectName: 'Acacia Wedding',
      date: '2026-12-02',
      status: 'Draft',
      approvalStatus: 'Draft',
      docstatus: 0,
      claimed: 1200,
      sanctioned: 0,
      reimbursed: 0,
    },
  ],
});

beforeEach(() => {
  jest.clearAllMocks();
  useMyWorkStore.getState().reset();
  useMyClaimsStore.getState().reset();
});

describe('my work stores', () => {
  it('loads the casual assignments and claims', async () => {
    mockedWork.mockResolvedValue(work());
    mockedClaims.mockResolvedValue(claims());

    await useMyWorkStore.getState().load();
    await useMyClaimsStore.getState().load();

    expect(useMyWorkStore.getState().data?.assignments[0].name).toBe('Acacia Wedding');
    expect(useMyClaimsStore.getState().data?.claims[0].claimed).toBe(1200);
    expect(useMyWorkStore.getState().loading).toBe(false);
    expect(useMyClaimsStore.getState().loading).toBe(false);
  });

  it('keeps the last data when a refresh fails', async () => {
    mockedWork.mockResolvedValueOnce(work());
    await useMyWorkStore.getState().load();
    mockedWork.mockRejectedValueOnce(new Error('Server exploded'));

    await useMyWorkStore.getState().refresh();

    expect(useMyWorkStore.getState().data?.assignments).toHaveLength(1);
    expect(useMyWorkStore.getState().error).toBe('Server exploded');
  });

  it('clears both stores on reset', async () => {
    mockedWork.mockResolvedValue(work());
    mockedClaims.mockResolvedValue(claims());
    await useMyWorkStore.getState().load();
    await useMyClaimsStore.getState().load();

    useMyWorkStore.getState().reset();
    useMyClaimsStore.getState().reset();

    expect(useMyWorkStore.getState().data).toBeNull();
    expect(useMyClaimsStore.getState().data).toBeNull();
  });
});
