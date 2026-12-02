import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { useEventsStore } from '@/src/tenants/wayfarer/state/events-store';
import type { RawEventListItem } from '@/src/tenants/wayfarer/api/events-api';

jest.mock('@/src/tenants/wayfarer/api/events-api', () => ({
  fetchEventList: jest.fn(),
}));

const mockedFetch = fetchEventList as jest.MockedFunction<typeof fetchEventList>;

function raw(id: string, overrides: Partial<RawEventListItem> = {}): RawEventListItem {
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
    ...overrides,
  };
}

function page(ids: string[], hasMore = false, nextOffset: number | null = null) {
  return { data: ids.map((id) => raw(id)), meta: { hasMore, nextOffset } };
}

beforeEach(() => {
  jest.clearAllMocks();
  useEventsStore.getState().reset();
});

describe('events store', () => {
  it('loads and maps the first page', async () => {
    mockedFetch.mockResolvedValue(page(['A'], true, 1));

    await useEventsStore.getState().load();

    const state = useEventsStore.getState();
    expect(mockedFetch).toHaveBeenCalledWith({ status: 'All', limit: 50, offset: 0 });
    expect(state.items.map((e) => e.id)).toEqual(['A']);
    expect(state.loading).toBe(false);
    expect(state.hasMore).toBe(true);
    expect(state.nextOffset).toBe(1);
    expect(state.error).toBeNull();
  });

  it('appends the next page and drops rows already shown', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], true, 1));
    await useEventsStore.getState().load();
    mockedFetch.mockResolvedValueOnce(page(['A', 'B'], false, null));

    await useEventsStore.getState().loadMore();

    expect(useEventsStore.getState().items.map((e) => e.id)).toEqual(['A', 'B']);
    expect(useEventsStore.getState().hasMore).toBe(false);
    expect(useEventsStore.getState().nextOffset).toBeNull();
  });

  it('does not fetch another page when there is none', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], false, null));
    await useEventsStore.getState().load();
    mockedFetch.mockClear();

    await useEventsStore.getState().loadMore();

    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('ignores a stale page when the filter changes mid-flight', async () => {
    let resolveFirst!: (value: Awaited<ReturnType<typeof fetchEventList>>) => void;
    mockedFetch.mockImplementationOnce(
      () => new Promise((resolve) => { resolveFirst = resolve; }),
    );
    mockedFetch.mockResolvedValueOnce(page(['NEW'], false, null));

    const first = useEventsStore.getState().load();
    const second = useEventsStore.getState().setStatus('Open');
    await second;

    resolveFirst(page(['OLD'], false, null));
    await first;

    const state = useEventsStore.getState();
    expect(state.status).toBe('Open');
    expect(state.items.map((e) => e.id)).toEqual(['NEW']);
  });

  it('surfaces a failed load without losing the previous rows', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], false, null));
    await useEventsStore.getState().load();
    mockedFetch.mockRejectedValueOnce(new Error('Server exploded'));

    await useEventsStore.getState().refresh();

    const state = useEventsStore.getState();
    expect(state.items.map((e) => e.id)).toEqual(['A']);
    expect(state.error).toBe('Server exploded');
    expect(state.refreshing).toBe(false);
  });

  it('keeps the chosen status filter for the next load', async () => {
    mockedFetch.mockResolvedValue(page(['A'], false, null));

    await useEventsStore.getState().setStatus('Completed');

    expect(mockedFetch).toHaveBeenLastCalledWith({
      status: 'Completed',
      limit: 50,
      offset: 0,
    });
    expect(useEventsStore.getState().status).toBe('Completed');
  });
});
