import { fetchEnquiryList } from '@/src/tenants/wayfarer/api/enquiries-api';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';
import type { RawEnquiry } from '@/src/tenants/wayfarer/api/enquiries-api';

jest.mock('@/src/tenants/wayfarer/api/enquiries-api', () => ({
  fetchEnquiryList: jest.fn(),
}));

const mockedFetch = fetchEnquiryList as jest.MockedFunction<typeof fetchEnquiryList>;

function raw(id: string): RawEnquiry {
  return {
    id,
    title: `Enquiry ${id}`,
    customer: 'Acme',
    customerName: 'Acme Ltd',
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
  };
}

function page(ids: string[], hasMore = false, nextOffset: number | null = null) {
  return { data: ids.map(raw), meta: { hasMore, nextOffset } };
}

beforeEach(() => {
  jest.clearAllMocks();
  useEnquiriesStore.getState().reset();
});

describe('enquiries store', () => {
  it('loads and maps the first page', async () => {
    mockedFetch.mockResolvedValue(page(['A'], true, 1));

    await useEnquiriesStore.getState().load();

    expect(mockedFetch).toHaveBeenCalledWith({ limit: 50, offset: 0 });
    const state = useEnquiriesStore.getState();
    expect(state.items.map((e) => e.id)).toEqual(['A']);
    expect(state.hasMore).toBe(true);
    expect(state.nextOffset).toBe(1);
    expect(state.loading).toBe(false);
  });

  it('appends the next page and drops duplicates', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], true, 1));
    await useEnquiriesStore.getState().load();
    mockedFetch.mockResolvedValueOnce(page(['A', 'B'], false, null));

    await useEnquiriesStore.getState().loadMore();

    expect(useEnquiriesStore.getState().items.map((e) => e.id)).toEqual(['A', 'B']);
    expect(useEnquiriesStore.getState().hasMore).toBe(false);
  });

  it('ignores a stale first page', async () => {
    let resolveFirst!: (value: ReturnType<typeof page>) => void;
    mockedFetch
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(page(['NEW'], false, null));

    const first = useEnquiriesStore.getState().load();
    const second = useEnquiriesStore.getState().load();
    await second;
    resolveFirst(page(['OLD'], false, null));
    await first;

    expect(useEnquiriesStore.getState().items.map((e) => e.id)).toEqual(['NEW']);
  });

  it('reports a failed load and clears the spinner', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('Server exploded'));

    await useEnquiriesStore.getState().load();

    expect(useEnquiriesStore.getState().error).toBe('Server exploded');
    expect(useEnquiriesStore.getState().loading).toBe(false);
  });
});
