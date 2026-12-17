import { fetchEventAttendance, saveAttendance } from '@/src/tenants/wayfarer/api/attendance-api';
import { useAttendanceStore } from '@/src/tenants/wayfarer/state/attendance-store';
import type { EventAttendance } from '@/src/tenants/wayfarer/api/attendance-api';

jest.mock('@/src/tenants/wayfarer/api/attendance-api', () => ({
  fetchEventAttendance: jest.fn(),
  saveAttendance: jest.fn(),
}));

const mockedFetch = fetchEventAttendance as jest.MockedFunction<typeof fetchEventAttendance>;
const mockedSave = saveAttendance as jest.MockedFunction<typeof saveAttendance>;

function data(overrides: Partial<EventAttendance> = {}): EventAttendance {
  return {
    event: { id: 'PROJ-1', name: 'Acacia', status: 'Open', startDate: null, endDate: null },
    date: '2026-12-02',
    crew: [
      {
        employee: 'HR-1',
        name: 'Jane',
        role: 'Server',
        days: 1,
        rate: 1000,
        amount: 1000,
        status: 'Present',
        attendanceId: 'ATT-1',
        docstatus: 1,
        attendanceProject: 'PROJ-1',
        conflictProject: null,
      },
      {
        employee: 'HR-2',
        name: 'John',
        role: 'Cook',
        days: 1,
        rate: 1000,
        amount: 1000,
        status: null,
        attendanceId: null,
        docstatus: null,
        attendanceProject: null,
        conflictProject: null,
      },
    ],
    summary: { present: 1, half: 0, absent: 0, unmarked: 1 },
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  useAttendanceStore.getState().reset();
});

describe('attendance store', () => {
  it('loads crew and seeds the marks from existing attendance', async () => {
    mockedFetch.mockResolvedValue(data());

    await useAttendanceStore.getState().load('PROJ-1', '2026-12-02');

    const state = useAttendanceStore.getState();
    expect(state.crew).toHaveLength(2);
    expect(state.marks['HR-1']).toBe('Present');
    expect(state.marks['HR-2']).toBeNull();
    expect(state.dirty).toBe(false);
  });

  it('marks an employee dirty', async () => {
    mockedFetch.mockResolvedValue(data());
    await useAttendanceStore.getState().load('PROJ-1', '2026-12-02');

    useAttendanceStore.getState().setMark('HR-2', 'Half Day');

    expect(useAttendanceStore.getState().marks['HR-2']).toBe('Half Day');
    expect(useAttendanceStore.getState().dirty).toBe(true);
  });

  it('saves only marked entries and reloads', async () => {
    mockedFetch.mockResolvedValueOnce(data()).mockResolvedValueOnce(data());
    mockedSave.mockResolvedValue({ event: 'PROJ-1', date: '2026-12-02', saved: 2 });
    await useAttendanceStore.getState().load('PROJ-1', '2026-12-02');
    useAttendanceStore.getState().setMark('HR-2', 'Absent');

    const result = await useAttendanceStore.getState().save();

    expect(result.ok).toBe(true);
    expect(mockedSave).toHaveBeenCalledWith({
      eventId: 'PROJ-1',
      date: '2026-12-02',
      shift: 'Day',
      entries: [
        { employee: 'HR-1', status: 'Present' },
        { employee: 'HR-2', status: 'Absent' },
      ],
    });
    expect(mockedFetch).toHaveBeenCalledTimes(2);
  });

  it('loads and saves a Night shift separately', async () => {
    mockedFetch.mockResolvedValueOnce(data({ shift: 'Night' })).mockResolvedValueOnce(data({ shift: 'Night' }));
    mockedSave.mockResolvedValue({ event: 'PROJ-1', date: '2026-12-02', shift: 'Night', saved: 1 });
    await useAttendanceStore.getState().load('PROJ-1', '2026-12-02', 'Night');
    expect(mockedFetch).toHaveBeenCalledWith('PROJ-1', '2026-12-02', 'Night');
    useAttendanceStore.getState().setMark('HR-2', 'Present');
    await useAttendanceStore.getState().save();
    expect(mockedSave).toHaveBeenCalledWith(
      expect.objectContaining({ shift: 'Night' }),
    );
  });

  it('reports a save failure and keeps the marks', async () => {
    mockedFetch.mockResolvedValueOnce(data());
    mockedSave.mockRejectedValueOnce(new Error('Duplicate Attendance'));
    await useAttendanceStore.getState().load('PROJ-1', '2026-12-02');
    useAttendanceStore.getState().setMark('HR-2', 'Absent');

    const result = await useAttendanceStore.getState().save();

    expect(result.ok).toBe(false);
    expect(result.error).toBe('Duplicate Attendance');
    expect(useAttendanceStore.getState().marks['HR-2']).toBe('Absent');
  });
});
