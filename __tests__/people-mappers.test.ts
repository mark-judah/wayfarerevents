import {
  filterCasuals,
  mapCasualDetail,
  mapCasualSummary,
} from '@/src/tenants/wayfarer/lib/casual-mappers';
import { absoluteFileUrl } from '@/src/core/api/file-url';
import type {
  RawCasualDetail,
  RawCasualListItem,
} from '@/src/tenants/wayfarer/api/casuals-api';

function raw(overrides: Partial<RawCasualListItem> = {}): RawCasualListItem {
  return {
    id: 'HR-EMP-00001',
    name: 'Jane Doe',
    status: 'Active',
    designation: null,
    company: 'WCL',
    phone: '+254712345678',
    email: null,
    userId: '254712345678@wayfarer.co.ke',
    idNumber: '12345678',
    location: null,
    nextOfKin: null,
    nextOfKinPhone: null,
    hasEvent: true,
    eventCount: 1,
    event: null,
    attendance: { presentDays: 0, halfDays: 0, absentDays: 0, lastDate: null },
    ...overrides,
  };
}

describe('people mapper fields', () => {
  it('maps employment type, photo, account and team leader flag', () => {
    const person = mapCasualSummary(
      raw({
        employmentType: 'Permanent',
        photo: '/files/jane.jpg',
        hasAccount: true,
        isTeamLeader: true,
      }),
    );
    expect(person.employmentType).toBe('Permanent');
    expect(person.photo).toBe('/files/jane.jpg');
    expect(person.hasAccount).toBe(true);
    expect(person.isTeamLeader).toBe(true);
  });

  it('defaults legacy payloads to Casual with no photo', () => {
    const person = mapCasualSummary(raw());
    expect(person.employmentType).toBe('Casual');
    expect(person.photo).toBeNull();
    expect(person.hasAccount).toBe(false);
    expect(person.isTeamLeader).toBe(false);
  });

  it('maps the employee detail the same way', () => {
    const detail = mapCasualDetail({
      employee: {
        id: 'HR-EMP-00001',
        name: 'Jane Doe',
        status: 'Active',
        designation: null,
        company: 'WCL',
        phone: '+254712345678',
        email: null,
        userId: null,
        idNumber: '12345678',
        location: null,
        nextOfKin: null,
        nextOfKinPhone: null,
        dateOfJoining: '2026-12-01',
        employmentType: 'Permanent',
        photo: '/files/jane.jpg',
        hasAccount: true,
        isTeamLeader: true,
      },
      eventCount: 0,
      assignments: [],
      attendance: [],
      attendanceSummary: {
        presentDays: 0,
        halfDays: 0,
        absentDays: 0,
        lastDate: null,
      },
    } satisfies RawCasualDetail);
    expect(detail.employee.employmentType).toBe('Permanent');
    expect(detail.employee.photo).toBe('/files/jane.jpg');
    expect(detail.employee.isTeamLeader).toBe(true);
  });

  it('searches by phone, employment type and team leader role', () => {
    const items = [
      mapCasualSummary(raw({ id: 'A', name: 'Jane Doe', phone: '+254799999999' })),
      mapCasualSummary(
        raw({ id: 'B', name: 'John Roe', employmentType: 'Permanent', isTeamLeader: true }),
      ),
    ];
    expect(filterCasuals(items, '7999').map((i) => i.id)).toEqual(['A']);
    expect(filterCasuals(items, 'permanent').map((i) => i.id)).toEqual(['B']);
    expect(filterCasuals(items, 'team leader').map((i) => i.id)).toEqual(['B']);
  });

  it('drops the ambiguous Crew default for an empty role', () => {
    const person = mapCasualSummary(
      raw({
        event: {
          id: 'PROJ-1',
          name: 'Wedding',
          status: 'Open',
          startDate: null,
          endDate: null,
          venue: null,
          role: null,
          days: 1,
          rate: 0,
          amount: 0,
          attendance: { presentDays: 0, halfDays: 0, absentDays: 0, lastDate: null },
        },
      }),
    );
    expect(person.currentEvent?.role).not.toBe('Crew');
  });
});

describe('absoluteFileUrl', () => {
  it('joins server-relative file paths to the API base', () => {
    expect(absoluteFileUrl('/files/a.jpg', 'http://example.test/')).toBe(
      'http://example.test/files/a.jpg',
    );
    expect(absoluteFileUrl('files/a.jpg', 'http://example.test')).toBe(
      'http://example.test/files/a.jpg',
    );
  });

  it('leaves absolute URLs alone and handles blank values', () => {
    expect(absoluteFileUrl('https://cdn.test/a.jpg', 'http://example.test')).toBe(
      'https://cdn.test/a.jpg',
    );
    expect(absoluteFileUrl(null, 'http://example.test')).toBeNull();
    expect(absoluteFileUrl('  ', 'http://example.test')).toBeNull();
  });
});
