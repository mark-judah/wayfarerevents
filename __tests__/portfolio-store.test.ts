import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';
import type { RawEventListItem } from '@/src/tenants/wayfarer/api/events-api';

jest.mock('@/src/tenants/wayfarer/api/events-api', () => ({
  fetchEventList: jest.fn(),
}));

const mockedFetch = fetchEventList as jest.MockedFunction<typeof fetchEventList>;

function raw(id: string): RawEventListItem {
  return {
    id,
    name: `Event ${id}`,
    customer: 'Acme',
    venue: 'Karen',
    startDate: '2026-12-12',
    endDate: '2026-12-13',
    status: 'Open',
    live: false,
    guests: 100,
    eventType: 'Wedding',
    orderValue: 1000,
    invoiced: 1000,
    received: 1000,
    revenue: 1000,
    costs: 800,
    profit: 200,
    margin: 20,
    crewCount: 4,
    crewTotal: 100,
    claimTotal: 0,
    enquiry: null,
    salesOrder: null,
  };
}

function page(ids: string[], hasMore: boolean, nextOffset: number | null) {
  return { data: ids.map(raw), meta: { hasMore, nextOffset } };
}

beforeEach(() => {
  jest.clearAllMocks();
  usePortfolioStore.getState().reset();
});

describe('portfolio store', () => {
  it('loads every page for the dashboard, not just the first filter page', async () => {
    mockedFetch
      .mockResolvedValueOnce(page(['A', 'B'], true, 2))
      .mockResolvedValueOnce(page(['C'], false, null));

    await usePortfolioStore.getState().load();

    expect(mockedFetch).toHaveBeenNthCalledWith(1, { status: 'All', limit: 200, offset: 0 });
    expect(mockedFetch).toHaveBeenNthCalledWith(2, { status: 'All', limit: 200, offset: 2 });
    const state = usePortfolioStore.getState();
    expect(state.items.map((e) => e.id)).toEqual(['A', 'B', 'C']);
    expect(state.loading).toBe(false);
    expect(state.hasMore).toBe(false);
    expect(state.error).toBeNull();
  });

  it('stops when the server reports no more rows', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], false, null));

    await usePortfolioStore.getState().load();

    expect(mockedFetch).toHaveBeenCalledTimes(1);
    expect(usePortfolioStore.getState().hasMore).toBe(false);
  });

  it('ignores a stale portfolio load after a newer one starts', async () => {
    let resolveFirst!: (value: ReturnType<typeof page>) => void;
    mockedFetch
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(page(['NEW'], false, null));

    const first = usePortfolioStore.getState().load();
    const second = usePortfolioStore.getState().load();
    await second;

    resolveFirst(page(['OLD'], false, null));
    await first;

    expect(usePortfolioStore.getState().items.map((e) => e.id)).toEqual(['NEW']);
  });

  it('surfaces a failed load and clears the spinner', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('Server exploded'));

    await usePortfolioStore.getState().load();

    expect(usePortfolioStore.getState().error).toBe('Server exploded');
    expect(usePortfolioStore.getState().loading).toBe(false);
  });
});
