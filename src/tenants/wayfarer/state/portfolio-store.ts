import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { mapEventSummary, type EventSummary } from '@/src/tenants/wayfarer/lib/event-mappers';

const PAGE_SIZE = 200;
/** Dashboards need the whole portfolio, not the first list page. 5 x 200 rows
 *  covers the site comfortably; beyond this the totals say they are partial. */
const MAX_PAGES = 5;

let requestSeq = 0;

type PortfolioState = {
  items: EventSummary[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  /** True when the cap was reached and newer events remain unread. */
  hasMore: boolean;
  nextOffset: number | null;

  load: () => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

function mergeById(existing: EventSummary[], incoming: EventSummary[]): EventSummary[] {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...incoming.filter((e) => !seen.has(e.id))];
}

async function fetchPortfolio(
  seq: number,
): Promise<{ items: EventSummary[]; hasMore: boolean; nextOffset: number | null } | null> {
  let items: EventSummary[] = [];
  let offset = 0;
  let hasMore = true;
  let pages = 0;

  while (hasMore && pages < MAX_PAGES) {
    const page = await fetchEventList({ status: 'All', limit: PAGE_SIZE, offset });
    if (seq !== requestSeq) return null;
    items = mergeById(items, page.data.map(mapEventSummary));
    pages += 1;
    hasMore = page.meta.hasMore && page.data.length > 0 && page.meta.nextOffset != null;
    if (hasMore) offset = page.meta.nextOffset as number;
  }

  return { items, hasMore, nextOffset: hasMore ? offset : null };
}

async function handleFailure(
  err: unknown,
  set: (partial: Partial<PortfolioState>) => void,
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

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  items: [],
  loading: false,
  refreshing: false,
  error: null,
  hasMore: false,
  nextOffset: null,

  load: async () => {
    const seq = ++requestSeq;
    set({ loading: true, error: null });
    try {
      const result = await fetchPortfolio(seq);
      if (!result) return;
      set({ ...result, loading: false, error: null });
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
      const result = await fetchPortfolio(seq);
      if (!result) return;
      set({ ...result, refreshing: false, error: null });
    } catch (err) {
      if (seq !== requestSeq) return;
      set({ refreshing: false });
      await handleFailure(err, set, get().reset);
    }
  },

  reset: () => {
    requestSeq += 1;
    set({
      items: [],
      loading: false,
      refreshing: false,
      error: null,
      hasMore: false,
      nextOffset: null,
    });
  },
}));
