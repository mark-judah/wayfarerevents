import { fetchGateLogs, saveGateLog } from '@/src/tenants/wayfarer/api/gate-api';
import { useGateStore } from '@/src/tenants/wayfarer/state/gate-store';
import type { GateLogEntry } from '@/src/tenants/wayfarer/api/gate-api';

jest.mock('@/src/tenants/wayfarer/api/gate-api', () => ({
  fetchGateLogs: jest.fn(),
  saveGateLog: jest.fn(),
}));

const mockedFetch = fetchGateLogs as jest.MockedFunction<typeof fetchGateLogs>;
const mockedSave = saveGateLog as jest.MockedFunction<typeof saveGateLog>;

function raw(id: string): GateLogEntry {
  return {
    id,
    gateTime: '2026-12-02 08:00:00',
    direction: 'In',
    personType: 'Supplier',
    personName: `Person ${id}`,
    company: null,
    phone: null,
    idNumber: null,
    idType: null,
    visitor: null,
    duplicateFlag: null,
    employee: null,
    employeeName: null,
    visitPurpose: null,
    supplier: null,
    supplierName: null,
    contractorService: null,
    supplierActivity: null,
    paymentMode: null,
    purchaseOrder: null,
    deliveryNote: null,
    deliveryNoteName: null,
    project: null,
    projectName: null,
    vehicle: null,
    vehicleType: null,
    vehicleNo: null,
    vehicleRegistration: null,
    driverName: null,
    destination: null,
    mileage: 0,
    purpose: null,
    items: null,
    tools: [],
    notes: null,
    securityOfficer: null,
    createdAt: null,
    checkedOut: false,
  };
}

function page(ids: string[], hasMore = false, nextOffset: number | null = null) {
  return { data: ids.map(raw), meta: { hasMore, nextOffset } };
}

beforeEach(() => {
  jest.clearAllMocks();
  useGateStore.getState().reset();
});

describe('gate log store', () => {
  it('loads the All / empty-search page by default', async () => {
    mockedFetch.mockResolvedValue(page(['A'], false, null));

    await useGateStore.getState().load();

    expect(mockedFetch).toHaveBeenCalledWith({
      direction: 'All',
      q: '',
      limit: 50,
      offset: 0,
    });
    expect(useGateStore.getState().items.map((e) => e.id)).toEqual(['A']);
  });

  it('reloads when the direction changes', async () => {
    mockedFetch.mockResolvedValue(page(['A'], false, null));
    await useGateStore.getState().load();
    mockedFetch.mockResolvedValueOnce(page(['B'], false, null));

    await useGateStore.getState().setDirection('Out');

    expect(mockedFetch).toHaveBeenLastCalledWith({
      direction: 'Out',
      q: '',
      limit: 50,
      offset: 0,
    });
    expect(useGateStore.getState().items.map((e) => e.id)).toEqual(['B']);
  });

  it('sends a server-side search and starts from page one', async () => {
    mockedFetch.mockResolvedValue(page(['A'], false, null));

    await useGateStore.getState().search('Acme');

    expect(mockedFetch).toHaveBeenLastCalledWith({
      direction: 'All',
      q: 'Acme',
      limit: 50,
      offset: 0,
    });
    expect(useGateStore.getState().query).toBe('Acme');
  });

  it('keeps the current rows visible while a live search is in flight', async () => {
    mockedFetch.mockResolvedValueOnce(page(['A'], false, null));
    await useGateStore.getState().load();

    let resolveSearch!: (value: ReturnType<typeof page>) => void;
    mockedFetch.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSearch = resolve; }),
    );

    const pending = useGateStore.getState().search('Acme');

    expect(useGateStore.getState().query).toBe('Acme');
    expect(useGateStore.getState().items.map((e) => e.id)).toEqual(['A']);

    resolveSearch(page(['B'], false, null));
    await pending;

    expect(useGateStore.getState().items.map((e) => e.id)).toEqual(['B']);
  });

  it('checks out an open visit without rebuilding the form', async () => {
    mockedFetch.mockResolvedValueOnce(page(['VISIT-1'], false, null));
    await useGateStore.getState().load();
    mockedSave.mockResolvedValueOnce({
      id: 'VISIT-1-OUT',
      gateTime: '2026-12-02 17:00:00',
      direction: 'Out',
      personType: 'Supplier',
      personName: 'Person VISIT-1',
      alreadyRecorded: false,
    });
    mockedFetch.mockResolvedValueOnce(page(['VISIT-1-OUT'], false, null));

    const visit = useGateStore.getState().items[0];
    const done = await useGateStore.getState().checkout(visit);

    expect(done).toBe(true);
    expect(mockedSave).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: 'Out',
        personType: 'Supplier',
        personName: 'Person VISIT-1',
        clientId: 'checkout-VISIT-1',
      }),
    );
    expect(useGateStore.getState().items.map((e) => e.id)).toEqual(['VISIT-1-OUT']);
  });

  it('sends the returned tools confirmation on checkout', async () => {
    mockedFetch.mockResolvedValueOnce(page(['VISIT-1'], false, null));
    await useGateStore.getState().load();
    mockedSave.mockResolvedValueOnce({
      id: 'VISIT-1-OUT',
      gateTime: '2026-12-02 17:00:00',
      direction: 'Out',
      personType: 'Supplier',
      personName: 'Person VISIT-1',
      alreadyRecorded: false,
    });
    mockedFetch.mockResolvedValueOnce(page(['VISIT-1-OUT'], false, null));
    const visit = {
      ...useGateStore.getState().items[0],
      tools: [{ name: 'Drill', quantity: 2 }],
    };
    const done = await useGateStore.getState().checkout(visit, true);
    expect(done).toBe(true);
    expect(mockedSave).toHaveBeenCalledWith(
      expect.objectContaining({
        toolsReturned: true,
        tools: [{ item_name: 'Drill', quantity: 2, returned: true }],
      }),
    );
  });

  it('ignores a stale page', async () => {
    let resolveFirst!: (value: ReturnType<typeof page>) => void;
    mockedFetch
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(page(['NEW'], false, null));

    const first = useGateStore.getState().load();
    const second = useGateStore.getState().setDirection('In');
    await second;
    resolveFirst(page(['OLD'], false, null));
    await first;

    expect(useGateStore.getState().items.map((e) => e.id)).toEqual(['NEW']);
    expect(useGateStore.getState().direction).toBe('In');
  });
});
