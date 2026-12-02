import { fetchAttendanceOverview } from '@/src/tenants/wayfarer/api/attendance-api';
import { useAttendanceOverviewStore } from '@/src/tenants/wayfarer/state/attendance-overview-store';
import type { AttendanceOverview } from '@/src/tenants/wayfarer/api/attendance-api';

jest.mock('@/src/tenants/wayfarer/api/attendance-api', () => ({
  fetchAttendanceOverview: jest.fn(),
}));

const mockedFetch = fetchAttendanceOverview as jest.MockedFunction<
  typeof fetchAttendanceOverview
>;

function data(overrides: Partial<AttendanceOverview> = {}): AttendanceOverview {
  return {
    date: '2026-12-02',
    events: [
      {
        event: {
          id: 'PROJ-1',
          name: 'Acacia',
          status: 'Open',
          startDate: '2026-12-01',
          endDate: '2026-12-03',
        },
        crewCount: 2,
        marked: 1,
        summary: { present: 1, half: 0, absent: 0, unmarked: 1 },
        complete: false,
        live: true,
      },
    ],
    summary: { present: 1, half: 0, absent: 0, unmarked: 1 },
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  useAttendanceOverviewStore.getState().reset();
});

describe('attendance overview store', () => {
  it('loads every event with attendance for the date', async () => {
    mockedFetch.mockResolvedValue(data());

    await useAttendanceOverviewStore.getState().load('2026-12-02');

    const state = useAttendanceOverviewStore.getState();
    expect(mockedFetch).toHaveBeenCalledWith('2026-12-02');
    expect(state.date).toBe('2026-12-02');
    expect(state.items).toHaveLength(1);
    expect(state.items[0].event.name).toBe('Acacia');
    expect(state.summary.unmarked).toBe(1);
    expect(state.loading).toBe(false);
  });

  it('clears the previous day while a new date loads', async () => {
    mockedFetch.mockResolvedValueOnce(data());
    await useAttendanceOverviewStore.getState().load('2026-12-02');

    let resolveNext!: (value: AttendanceOverview) => void;
    mockedFetch.mockImplementationOnce(
      () => new Promise((resolve) => { resolveNext = resolve; }),
    );
    const pending = useAttendanceOverviewStore.getState().load('2026-12-03');

    expect(useAttendanceOverviewStore.getState().items).toEqual([]);
    expect(useAttendanceOverviewStore.getState().date).toBe('2026-12-03');

    resolveNext(data({ date: '2026-12-03', events: [] }));
    await pending;

    expect(useAttendanceOverviewStore.getState().items).toEqual([]);
  });
});
