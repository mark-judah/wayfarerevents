import { fetchCasualList } from '@/src/tenants/wayfarer/api/casuals-api';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';
import type { RawCasualListItem } from '@/src/tenants/wayfarer/api/casuals-api';

jest.mock('@/src/tenants/wayfarer/api/casuals-api', () => ({
  fetchCasualList: jest.fn(),
}));

const mockedFetch = fetchCasualList as jest.MockedFunction<typeof fetchCasualList>;

function raw(id: string): RawCasualListItem {
  return {
    id,
    name: `Casual ${id}`,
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
    hasEvent: false,
    eventCount: 0,
    event: null,
    attendance: { presentDays: 0, halfDays: 0, absentDays: 0, lastDate: null },
  };
}

function page(ids: string[], hasMore = false, nextOffset: number | null = null) {
  return { data: ids.map(raw), meta: { hasMore, nextOffset } };
}

beforeEach(() => {
  jest.clearAllMocks();
  useCasualsStore.getState().reset();
});

describe('casuals store', () => {
  it('loads the All group by default', async () => {
    mockedFetch.mockResolvedValue(page(['A'], false, null));

    await useCasualsStore.getState().load();

    expect(mockedFetch).toHaveBeenCalledWith({ group: 'all', limit: 50, offset: 0 });
    expect(useCasualsStore.getState().items.map((c) => c.id)).toEqual(['A']);
    expect(useCasualsStore.getState().group).toBe('all');
  });

  it('reloads from the first page when the group changes', async () => {
    mockedFetch.mockResolvedValue(page(['A'], false, null));
    await useCasualsStore.getState().load();
    mockedFetch.mockResolvedValueOnce(page(['B'], false, null));

    await useCasualsStore.getState().setGroup('withEvent');

    expect(mockedFetch).toHaveBeenLastCalledWith({ group: 'withEvent', limit: 50, offset: 0 });
    expect(useCasualsStore.getState().group).toBe('withEvent');
    expect(useCasualsStore.getState().items.map((c) => c.id)).toEqual(['B']);
  });

  it('ignores a page from the group the user has left', async () => {
    let resolveFirst!: (value: ReturnType<typeof page>) => void;
    mockedFetch
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(page(['NEW'], false, null));

    const first = useCasualsStore.getState().load();
    const second = useCasualsStore.getState().setGroup('withEvent');
    await second;
    resolveFirst(page(['OLD'], false, null));
    await first;

    expect(useCasualsStore.getState().items.map((c) => c.id)).toEqual(['NEW']);
  });

  it('appends the next page and dedupes', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], true, 1));
    await useCasualsStore.getState().load();
    mockedFetch.mockResolvedValueOnce(page(['A', 'B'], false, null));

    await useCasualsStore.getState().loadMore();

    expect(useCasualsStore.getState().items.map((c) => c.id)).toEqual(['A', 'B']);
  });
});
