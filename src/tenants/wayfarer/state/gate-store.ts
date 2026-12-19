import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import {
  fetchGateLogs,
  saveGateLog,
  type GateDirectionFilter,
  type GateLogEntry,
  type SaveGateLogInput,
} from '@/src/tenants/wayfarer/api/gate-api';

const PAGE_SIZE = 50;
let requestSeq = 0;

type GateState = {
  items: GateLogEntry[];
  direction: GateDirectionFilter;
  query: string;
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  checkingOutId: string | null;
  error: string | null;
  hasMore: boolean;
  nextOffset: number | null;

  load: () => Promise<void>;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  setDirection: (direction: GateDirectionFilter) => Promise<void>;
  search: (query: string) => Promise<void>;
  checkout: (entry: GateLogEntry, toolsReturned?: boolean) => Promise<boolean>;
  reset: () => void;
};

/** The same visit details, recorded as the matching Out movement. */
function checkoutInput(entry: GateLogEntry, toolsReturned = false): SaveGateLogInput {
  return {
    direction: 'Out',
    personType: entry.personType,
    personName: entry.personName,
    company: entry.company ?? undefined,
    phone: entry.phone ?? undefined,
    idNumber: entry.idNumber ?? undefined,
    idType: entry.idType ?? undefined,
    employee: entry.employee ?? undefined,
    visitPurpose: entry.visitPurpose ?? undefined,
    supplier: entry.supplier ?? undefined,
    contractorService: entry.contractorService ?? undefined,
    supplierActivity: entry.supplierActivity ?? undefined,
    paymentMode: entry.paymentMode ?? undefined,
    purchaseOrder: entry.purchaseOrder ?? undefined,
    deliveryNote: entry.deliveryNote ?? undefined,
    deliveryGoodsConfirmed: entry.deliveryGoodsConfirmed ?? undefined,
    project: entry.project ?? undefined,
    vehicle: entry.vehicle ?? undefined,
    vehicleType: entry.vehicleType ?? undefined,
    vehicleRegistration: entry.vehicleRegistration ?? entry.vehicleNo ?? undefined,
    driverName: entry.driverName ?? undefined,
    destination: entry.destination ?? undefined,
    mileage: entry.mileage,
    purpose: entry.purpose ?? undefined,
    items: entry.items ?? undefined,
    tools: entry.tools && entry.tools.length
      ? entry.tools.map((tool) => ({
          item_name: tool.name,
          quantity: tool.quantity,
          returned: true,
        }))
      : undefined,
    toolsReturned,
    notes: entry.notes ?? undefined,
    clientId: `checkout-${entry.id}`,
  };
}

function mergeById(existing: GateLogEntry[], incoming: GateLogEntry[]): GateLogEntry[] {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...incoming.filter((e) => !seen.has(e.id))];
}

async function handleFailure(
  err: unknown,
  set: (partial: Partial<GateState>) => void,
  reset: () => void,
): Promise<void> {
  const http = mapAxiosError(err);
  if (await isSessionExpired(http.status)) {
    reset();
    await useAuthStore.getState().logout();
    return;
  }
  set({ error: http.message });
}

export const useGateStore = create<GateState>((set, get) => ({
  items: [],
  direction: 'All',
  query: '',
  loading: false,
  refreshing: false,
  loadingMore: false,
  checkingOutId: null,
  error: null,
  hasMore: false,
  nextOffset: null,

  load: async () => {
    const seq = ++requestSeq;
    set({ loading: true, error: null });
    try {
      const page = await fetchGateLogs({
        direction: get().direction,
        q: get().query,
        limit: PAGE_SIZE,
        offset: 0,
      });
      if (seq !== requestSeq) return;
      set({
        items: page.data,
        hasMore: page.meta.hasMore,
        nextOffset: page.meta.nextOffset,
        loading: false,
        error: null,
      });
    } catch (err) {
      if (seq !== requestSeq) return;
      set({ loading: false });
      await handleFailure(err, set, get().reset);
    }
  },

  refresh: async () => {
    const seq = ++requestSeq;
    set({ refreshing: true, error: null });
    try {
      const page = await fetchGateLogs({
        direction: get().direction,
        q: get().query,
        limit: PAGE_SIZE,
        offset: 0,
      });
      if (seq !== requestSeq) return;
      set({
        items: page.data,
        hasMore: page.meta.hasMore,
        nextOffset: page.meta.nextOffset,
        refreshing: false,
        error: null,
      });
    } catch (err) {
      if (seq !== requestSeq) return;
      set({ refreshing: false });
      await handleFailure(err, set, get().reset);
    }
  },

  loadMore: async () => {
    const { hasMore, loading, loadingMore, nextOffset, direction, query } = get();
    if (!hasMore || loading || loadingMore || nextOffset == null) return;
    const seq = requestSeq;
    set({ loadingMore: true });
    try {
      const page = await fetchGateLogs({
        direction,
        q: query,
        limit: PAGE_SIZE,
        offset: nextOffset,
      });
      if (seq !== requestSeq) return;
      set((state) => ({
        items: mergeById(state.items, page.data),
        hasMore: page.meta.hasMore,
        nextOffset: page.meta.nextOffset,
        loadingMore: false,
        error: null,
      }));
    } catch (err) {
      if (seq !== requestSeq) return;
      set({ loadingMore: false });
      await handleFailure(err, set, get().reset);
    }
  },

  setDirection: async (direction) => {
    if (get().direction === direction) {
      await get().load();
      return;
    }
    set({ direction, items: [], hasMore: false, nextOffset: null, error: null });
    await get().load();
  },

  search: async (query) => {
    // Keep the current rows on screen while the new search is in flight: live
    // search would otherwise unmount the search bar and drop the keyboard.
    set({ query, hasMore: false, nextOffset: null, error: null });
    await get().load();
  },

  checkout: async (entry, toolsReturned = false) => {
    if (entry.direction !== 'In' || entry.checkedOut) return false;
    set({ checkingOutId: entry.id, error: null });
    try {
      await saveGateLog(checkoutInput(entry, toolsReturned));
      set({ checkingOutId: null });
      await get().load();
      return true;
    } catch (err) {
      set({ checkingOutId: null });
      await handleFailure(err, set, get().reset);
      return false;
    }
  },

  reset: () => {
    requestSeq += 1;
    set({
      items: [],
      direction: 'All',
      query: '',
      loading: false,
      refreshing: false,
      loadingMore: false,
      checkingOutId: null,
      error: null,
      hasMore: false,
      nextOffset: null,
    });
  },
}));
