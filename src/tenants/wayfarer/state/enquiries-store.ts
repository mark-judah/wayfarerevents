import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { fetchEnquiryList } from '@/src/tenants/wayfarer/api/enquiries-api';
import { mapEnquirySummary, type EnquirySummary } from '@/src/tenants/wayfarer/lib/enquiry-mappers';

const PAGE_SIZE = 50;
let requestSeq = 0;

type EnquiriesState = {
  items: EnquirySummary[];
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
  setQuery: (query: string) => void;
  reset: () => void;
};

function mergeById(existing: EnquirySummary[], incoming: EnquirySummary[]): EnquirySummary[] {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...incoming.filter((e) => !seen.has(e.id))];
}

async function handleFailure(
  err: unknown,
  set: (partial: Partial<EnquiriesState>) => void,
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

export const useEnquiriesStore = create<EnquiriesState>((set, get) => ({
  items: [],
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
      const page = await fetchEnquiryList({ limit: PAGE_SIZE, offset: 0 });
      if (seq !== requestSeq) return;
      set({
        items: page.data.map(mapEnquirySummary),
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
      const page = await fetchEnquiryList({ limit: PAGE_SIZE, offset: 0 });
      if (seq !== requestSeq) return;
      set({
        items: page.data.map(mapEnquirySummary),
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
    const { hasMore, loading, loadingMore, nextOffset } = get();
    if (!hasMore || loading || loadingMore || nextOffset == null) return;
    const seq = requestSeq;
    set({ loadingMore: true });
    try {
      const page = await fetchEnquiryList({ limit: PAGE_SIZE, offset: nextOffset });
      if (seq !== requestSeq) return;
      set((state) => ({
        items: mergeById(state.items, page.data.map(mapEnquirySummary)),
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

  setQuery: (query) => set({ query }),

  reset: () => {
    requestSeq += 1;
    set({
      items: [],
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
