import { fetchEnquiryDetail } from '@/src/tenants/wayfarer/api/enquiries-api';
import { fetchCasualDetail } from '@/src/tenants/wayfarer/api/casuals-api';
import { useEnquiryDetailStore } from '@/src/tenants/wayfarer/state/enquiry-detail-store';
import { useCasualDetailStore } from '@/src/tenants/wayfarer/state/casual-detail-store';
import type { RawEnquiryDetail } from '@/src/tenants/wayfarer/api/enquiries-api';
import type { RawCasualDetail } from '@/src/tenants/wayfarer/api/casuals-api';

jest.mock('@/src/tenants/wayfarer/api/enquiries-api', () => ({
  fetchEnquiryDetail: jest.fn(),
}));
jest.mock('@/src/tenants/wayfarer/api/casuals-api', () => ({
  fetchCasualDetail: jest.fn(),
}));

const mockedEnquiry = fetchEnquiryDetail as jest.MockedFunction<typeof fetchEnquiryDetail>;
const mockedCasual = fetchCasualDetail as jest.MockedFunction<typeof fetchCasualDetail>;

function enquiryDetail(id: string): RawEnquiryDetail {
  return {
    enquiry: {
      id,
      title: `Enquiry ${id}`,
      customer: 'CUST-1',
      customerName: 'Acme',
      eventType: 'Wedding',
      guests: 100,
      status: 'Open',
      eventDate: '2026-12-18',
      venue: 'Karen',
      estimatedValue: 1000,
      quotation: null,
      salesOrder: null,
      project: null,
      createdAt: null,
      modifiedAt: null,
    },
    costs: [
      { id: 'C1', category: 'Labour', item: null, description: null, qty: 1, rate: 1000, amount: 1000 },
    ],
  };
}

function casualDetail(id: string): RawCasualDetail {
  return {
    employee: {
      id,
      name: 'Jane Doe',
      status: 'Active',
      designation: 'Server',
      company: 'WCL',
      phone: null,
      email: null,
      userId: null,
      idNumber: null,
      location: null,
      nextOfKin: null,
      nextOfKinPhone: null,
      dateOfJoining: null,
    },
    eventCount: 0,
    assignments: [],
    attendance: [],
    attendanceSummary: { presentDays: 0, halfDays: 0, absentDays: 0, lastDate: null },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  useEnquiryDetailStore.getState().reset();
  useCasualDetailStore.getState().reset();
});

describe('enquiry detail store', () => {
  it('loads and maps an enquiry', async () => {
    mockedEnquiry.mockResolvedValue(enquiryDetail('ENQ-1'));

    await useEnquiryDetailStore.getState().load('ENQ-1');

    expect(useEnquiryDetailStore.getState().detail?.total).toBe(1000);
    expect(useEnquiryDetailStore.getState().id).toBe('ENQ-1');
  });

  it('ignores a stale enquiry', async () => {
    let resolveFirst!: (value: RawEnquiryDetail) => void;
    mockedEnquiry
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(enquiryDetail('ENQ-2'));

    const first = useEnquiryDetailStore.getState().load('ENQ-1');
    const second = useEnquiryDetailStore.getState().load('ENQ-2');
    await second;
    resolveFirst(enquiryDetail('ENQ-1'));
    await first;

    expect(useEnquiryDetailStore.getState().detail?.enquiry.id).toBe('ENQ-2');
  });
});

describe('casual detail store', () => {
  it('loads and maps a casual', async () => {
    mockedCasual.mockResolvedValue(casualDetail('HR-EMP-1'));

    await useCasualDetailStore.getState().load('HR-EMP-1');

    expect(useCasualDetailStore.getState().detail?.employee.name).toBe('Jane Doe');
    expect(useCasualDetailStore.getState().id).toBe('HR-EMP-1');
  });

  it('reports a failed load', async () => {
    mockedCasual.mockRejectedValueOnce(new Error('Not found'));

    await useCasualDetailStore.getState().load('HR-EMP-1');

    expect(useCasualDetailStore.getState().error).toBe('Not found');
    expect(useCasualDetailStore.getState().loading).toBe(false);
  });
});
