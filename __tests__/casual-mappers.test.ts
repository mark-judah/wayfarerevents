import {
  filterCasuals,
  mapCasualDetail,
  mapCasualSummary,
} from '@/src/tenants/wayfarer/lib/casual-mappers';
import type {
  RawCasualDetail,
  RawCasualListItem,
} from '@/src/tenants/wayfarer/api/casuals-api';

function raw(overrides: Partial<RawCasualListItem> = {}): RawCasualListItem {
  return {
    id: 'HR-EMP-00001',
    name: 'Jane Doe',
    status: 'Active',
    designation: 'Server',
    company: 'WCL',
    phone: '0700000000',
    email: 'jane@example.com',
    userId: null,
    idNumber: '12345678',
    location: 'Kawangware',
    nextOfKin: 'John Doe',
    nextOfKinPhone: '0711111111',
    hasEvent: true,
    eventCount: 1,
    event: {
      id: 'PROJ-0001',
      name: 'Acacia Wedding',
      status: 'Open',
      startDate: '2026-12-18',
      endDate: '2026-12-19',
      venue: 'Karen',
      role: 'Server',
      days: 2,
      rate: 1000,
      amount: 2000,
      attendance: { presentDays: 1.5, halfDays: 1, absentDays: 0, lastDate: '2026-12-18' },
    },
    attendance: { presentDays: 1.5, halfDays: 1, absentDays: 0, lastDate: '2026-12-18' },
    ...overrides,
  };
}

describe('mapCasualSummary', () => {
  it('maps the employee, current event and worked days', () => {
    const casual = mapCasualSummary(raw());
    expect(casual.name).toBe('Jane Doe');
    expect(casual.statusTone).toBe('success');
    expect(casual.attendance.workedDays).toBe(2);
    expect(casual.currentEvent?.name).toBe('Acacia Wedding');
    expect(casual.currentEvent?.dateRange).toBe('18–19 Dec 2026');
    expect(casual.currentEvent?.role).toBe('Server');
    expect(casual.currentEvent?.amount).toBe(2000);
  });

  it('keeps an unassigned casual without an event', () => {
    const casual = mapCasualSummary(
      raw({ hasEvent: false, eventCount: 0, event: null, attendance: { presentDays: 0, halfDays: 0, absentDays: 0, lastDate: null } }),
    );
    expect(casual.hasEvent).toBe(false);
    expect(casual.currentEvent).toBeNull();
    expect(casual.attendance.workedDays).toBe(0);
    expect(casual.attendance.lastDateLabel).toBe('—');
  });
});

describe('mapCasualDetail', () => {
  it('maps assignments and attendance history with event names', () => {
    const rawDetail: RawCasualDetail = {
      employee: {
        id: 'HR-EMP-00001',
        name: 'Jane Doe',
        status: 'Active',
        designation: 'Server',
        company: 'WCL',
        phone: null,
        email: null,
        userId: null,
        idNumber: '12345678',
        location: 'Kawangware',
        nextOfKin: 'John Doe',
        nextOfKinPhone: '0711111111',
        dateOfJoining: '2026-01-05',
      },
      eventCount: 1,
      assignments: [
        {
          id: 'PROJ-0001',
          name: 'Acacia Wedding',
          status: 'Open',
          startDate: '2026-12-18',
          endDate: '2026-12-19',
          venue: 'Karen',
          role: 'Server',
          days: 2,
          rate: 1000,
          amount: 2000,
          attendance: { presentDays: 1.5, halfDays: 1, absentDays: 0, lastDate: '2026-12-18' },
        },
      ],
      attendance: [
        {
          id: 'ATT-1',
          date: '2026-12-18',
          status: 'Present',
          project: { id: 'PROJ-0001', name: 'Acacia Wedding' },
          projectName: 'Acacia Wedding',
        },
        {
          id: 'ATT-2',
          date: '2026-12-19',
          status: 'Half Day',
          project: { id: 'PROJ-0001', name: 'Acacia Wedding' },
          projectName: 'Acacia Wedding',
        },
      ],
      attendanceSummary: { presentDays: 1, halfDays: 1, absentDays: 0, lastDate: '2026-12-19' },
    };

    const detail = mapCasualDetail(rawDetail);
    expect(detail.employee.name).toBe('Jane Doe');
    expect(detail.employee.dateOfJoiningLabel).toBe('5 Jan 2026');
    expect(detail.assignments).toHaveLength(1);
    expect(detail.assignments[0].attendance.workedDays).toBe(2);
    expect(detail.attendance[0]).toMatchObject({
      statusTone: 'success',
      eventName: 'Acacia Wedding',
      dateLabel: '18 Dec 2026',
    });
    expect(detail.attendance[1].statusTone).toBe('warn');
    expect(detail.summary.workedDays).toBe(1.5);
  });
});

describe('filterCasuals', () => {
  const items = [
    mapCasualSummary(raw({ id: 'HR-EMP-00001', name: 'Jane Doe', designation: 'Server' })),
    mapCasualSummary(raw({ id: 'HR-EMP-00002', name: 'John Smith', designation: 'Cook', event: null })),
  ];

  it('matches name, id, designation and event name', () => {
    expect(filterCasuals(items, 'jane').map((c) => c.id)).toEqual(['HR-EMP-00001']);
    expect(filterCasuals(items, 'cook').map((c) => c.id)).toEqual(['HR-EMP-00002']);
    expect(filterCasuals(items, 'HR-EMP-00001').map((c) => c.id)).toEqual(['HR-EMP-00001']);
    expect(filterCasuals(items, 'acacia').map((c) => c.id)).toEqual(['HR-EMP-00001']);
  });
});
