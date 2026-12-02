import { fetchEventDetail } from '@/src/tenants/wayfarer/api/events-api';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import type { RawEventDetail } from '@/src/tenants/wayfarer/api/events-api';

jest.mock('@/src/tenants/wayfarer/api/events-api', () => ({
  fetchEventDetail: jest.fn(),
}));

const mockedFetch = fetchEventDetail as jest.MockedFunction<typeof fetchEventDetail>;

function detail(id = 'PROJ-1'): RawEventDetail {
  return {
    event: {
      id,
      name: `Event ${id}`,
      customer: 'Acme',
      venue: 'Karen',
      contact: 'Jane Host',
      contactPhone: '0700000000',
      maxCasuals: 10,
      maxDays: 2,
      startDate: '2026-12-12',
      endDate: '2026-12-13',
      status: 'Open',
      live: false,
      guests: 100,
      eventType: 'Wedding',
      costCenter: 'CC-1',
      company: 'WCL',
      enquiry: null,
      salesOrder: null,
    },
    money: {
      orderValue: 1000,
      invoiced: 1000,
      received: 500,
      balanceDue: 500,
      revenue: 1000,
      crewWages: 100,
      fuel: 50,
      transport: 50,
      meals: 50,
      otherCosts: 50,
      totalCosts: 300,
      claimsTotal: 0,
      profit: 700,
      margin: 70,
    },
    crew: [],
    attendance: [],
    claims: [],
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  useEventDetailStore.getState().reset();
});

describe('event detail store', () => {
  it('loads one event and maps it', async () => {
    mockedFetch.mockResolvedValue(detail('PROJ-9'));

    await useEventDetailStore.getState().load('PROJ-9');

    const state = useEventDetailStore.getState();
    expect(mockedFetch).toHaveBeenCalledWith('PROJ-9');
    expect(state.id).toBe('PROJ-9');
    expect(state.detail?.event.name).toBe('Event PROJ-9');
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('ignores a slow detail for an event the user has already left', async () => {
    let resolveFirst!: (value: RawEventDetail) => void;
    mockedFetch.mockImplementationOnce(
      () => new Promise((resolve) => { resolveFirst = resolve; }),
    );
    mockedFetch.mockResolvedValueOnce(detail('PROJ-2'));

    const first = useEventDetailStore.getState().load('PROJ-1');
    const second = useEventDetailStore.getState().load('PROJ-2');
    await second;

    resolveFirst(detail('PROJ-1'));
    await first;

    expect(useEventDetailStore.getState().id).toBe('PROJ-2');
    expect(useEventDetailStore.getState().detail?.event.id).toBe('PROJ-2');
  });

  it('reports a failed detail load and clears the spinner', async () => {
    mockedFetch.mockRejectedValue(new Error('Not found'));

    await useEventDetailStore.getState().load('PROJ-1');

    expect(useEventDetailStore.getState().error).toBe('Not found');
    expect(useEventDetailStore.getState().loading).toBe(false);
  });
});
