import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { storage, StorageKeys } from '@/src/core/storage';
import {
  fetchEventList,
  type StatusFilter,
} from '@/src/tenants/wayfarer/api/events-api';
import { mapEventSummary, type EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';

const PAGE_SIZE = 50;

/** Bumped by every new first-page load so a slow older page is ignored. */
let requestSeq = 0;
/** The stored status filter is read once, before the first page. */
let filterHydrated = false;

function parseStatusFilter(value: string | null): StatusFilter | null {
  return value === 'All' || value === 'Open' || value === 'Completed' || value === 'Cancelled'
    ? value
    : null;
}

type EventsState = {
  items: EventSummary[];
  status: StatusFilter;
  query: string;
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  nextOffset: number | null;

  load: () => Promise<void>;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  setStatus: (status: StatusFilter) => Promise<void>;
  setQuery: (query: string) => void;
  reset: () => void;
};

function mergeById(existing: EventSummary[], incoming: EventSummary[]): EventSummary[] {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...incoming.filter((e) => !seen.has(e.id))];
}

async function handleFailure(
  err: unknown,
  set: (partial: Partial<EventsState>) => void,
  reset: () => void,
): Promise<void> {
  const http = mapAxiosError(err);
  if (await isSessionExpired(http.status)) {
    // The session is gone: drop this user's rows before the gate sends them to login.
    reset();
    await useAuthStore.getState().logout();
    return;
  }
  set({ error: http.message });
}

export const useEventsStore = create<EventsState>((set, get) => ({
  items: [],
  status: 'All',
  query: '',
  loading: false,
  refreshing: false,
  loadingMore: false,
  error: null,
  hasMore: false,
  nextOffset: null,

  load: async () => {
    if (!filterHydrated) {
      filterHydrated = true;
      const saved = parseStatusFilter(
        await storage.get(StorageKeys.eventStatusFilter).catch(() => null),
      );
      if (saved && saved !== get().status) set({ status: saved });
    }
    const seq = ++requestSeq;
    set({ loading: true, error: null });
    try {
      const page = await fetchEventList({ status: get().status, limit: PAGE_SIZE, offset: 0 });
      if (seq !== requestSeq) return;
      set({
        items: page.data.map(mapEventSummary),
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
      const page = await fetchEventList({ status: get().status, limit: PAGE_SIZE, offset: 0 });
      if (seq !== requestSeq) return;
      set({
        items: page.data.map(mapEventSummary),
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
    const { hasMore, loading, loadingMore, nextOffset, status } = get();
    if (!hasMore || loading || loadingMore || nextOffset == null) return;
    const seq = requestSeq;
    set({ loadingMore: true });
    try {
      const page = await fetchEventList({ status, limit: PAGE_SIZE, offset: nextOffset });
      if (seq !== requestSeq) return;
      set((state) => ({
        items: mergeById(state.items, page.data.map(mapEventSummary)),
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

  setStatus: async (status) => {
    if (get().status === status) {
      await get().load();
      return;
    }
    // The user's choice wins over any stored filter the first load has not read yet.
    filterHydrated = true;
    // Clear the old filter's rows straight away: the spinner is honest, and a
    // stale row cannot be tapped while the new page is on its way.
    set({ status, items: [], hasMore: false, nextOffset: null, error: null });
    await storage.set(StorageKeys.eventStatusFilter, status).catch(() => {});
    await get().load();
  },

  setQuery: (query) => set({ query }),

  reset: () => {
    requestSeq += 1;
    filterHydrated = false;
    set({
      items: [],
      status: 'All',
      query: '',
      loading: false,
      refreshing: false,
      loadingMore: false,
      error: null,
      hasMore: false,
      nextOffset: null,
    });
  },
}));
