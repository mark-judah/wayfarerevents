import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import {
  fetchCasualList,
  type CasualGroup,
} from '@/src/tenants/wayfarer/api/casuals-api';
import { mapCasualSummary, type CasualSummary } from '@/src/tenants/wayfarer/lib/casual-mappers';

const PAGE_SIZE = 50;
let requestSeq = 0;

type CasualsState = {
  items: CasualSummary[];
  group: CasualGroup;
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
  setGroup: (group: CasualGroup) => Promise<void>;
  setQuery: (query: string) => void;
  reset: () => void;
};

function mergeById(existing: CasualSummary[], incoming: CasualSummary[]): CasualSummary[] {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...incoming.filter((e) => !seen.has(e.id))];
}

async function handleFailure(
  err: unknown,
  set: (partial: Partial<CasualsState>) => void,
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

export const useCasualsStore = create<CasualsState>((set, get) => ({
  items: [],
  group: 'withEvent',
  query: '',
  loading: false,
  refreshing: false,
  loadingMore: false,
  error: null,
  hasMore: false,
  nextOffset: null,

  load: async () => {
    const seq = ++requestSeq;
    set({ loading: true, error: null });
    try {
      const page = await fetchCasualList({ group: get().group, limit: PAGE_SIZE, offset: 0 });
      if (seq !== requestSeq) return;
      set({
        items: page.data.map(mapCasualSummary),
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
      const page = await fetchCasualList({ group: get().group, limit: PAGE_SIZE, offset: 0 });
      if (seq !== requestSeq) return;
      set({
        items: page.data.map(mapCasualSummary),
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
    const { hasMore, loading, loadingMore, nextOffset, group } = get();
    if (!hasMore || loading || loadingMore || nextOffset == null) return;
    const seq = requestSeq;
    set({ loadingMore: true });
    try {
      const page = await fetchCasualList({ group, limit: PAGE_SIZE, offset: nextOffset });
      if (seq !== requestSeq) return;
      set((state) => ({
        items: mergeById(state.items, page.data.map(mapCasualSummary)),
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

  setGroup: async (group) => {
    if (get().group === group) {
      await get().load();
      return;
    }
    set({ group, items: [], hasMore: false, nextOffset: null, error: null });
    await get().load();
  },

  setQuery: (query) => set({ query }),

  reset: () => {
    requestSeq += 1;
    set({
      items: [],
      group: 'withEvent',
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
