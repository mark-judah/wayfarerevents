import { fetchHomeStats } from '@/src/tenants/wayfarer/api/home-api';
import { useHomeStatsStore } from '@/src/tenants/wayfarer/state/home-stats-store';
import type { HomeStats } from '@/src/tenants/wayfarer/api/home-api';

jest.mock('@/src/tenants/wayfarer/api/home-api', () => ({
  fetchHomeStats: jest.fn(),
}));

const mockedFetch = fetchHomeStats as jest.MockedFunction<typeof fetchHomeStats>;

function stats(): HomeStats {
  return {
    date: '2026-12-02',
    enquiries: {
      total: 4,
      open: 3,
      withProject: 1,
      withOrder: 1,
      withQuotation: 4,
      estimatedValue: 3001360.44,
    },
    casuals: { total: 724, withEvent: 40, withoutEvent: 684 },
    attendance: { present: 2, half: 1, absent: 0, marked: 3, unmarked: 2, crewToday: 5 },
    gate: { in: 6, out: 2, total: 8, onSite: 4 },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  useHomeStatsStore.getState().reset();
});

describe('home stats store', () => {
  it('loads the dashboard summary', async () => {
    mockedFetch.mockResolvedValue(stats());

    await useHomeStatsStore.getState().load();

    const state = useHomeStatsStore.getState();
    expect(state.data?.enquiries.total).toBe(4);
    expect(state.data?.casuals.withEvent).toBe(40);
    expect(state.data?.attendance.unmarked).toBe(2);
    expect(state.data?.gate.onSite).toBe(4);
    expect(state.loading).toBe(false);
  });

  it('keeps the last summary when a refresh fails', async () => {
    mockedFetch.mockResolvedValueOnce(stats());
    await useHomeStatsStore.getState().load();
    mockedFetch.mockRejectedValueOnce(new Error('Server exploded'));

    await useHomeStatsStore.getState().load();

    expect(useHomeStatsStore.getState().data?.enquiries.total).toBe(4);
    expect(useHomeStatsStore.getState().error).toBe('Server exploded');
  });
});
