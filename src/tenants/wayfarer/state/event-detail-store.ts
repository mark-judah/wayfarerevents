import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { fetchEventDetail } from '@/src/tenants/wayfarer/api/events-api';
import { mapEventDetail, type EventDetail } from '@/src/tenants/wayfarer/lib/event-mappers';

let requestSeq = 0;

type EventDetailState = {
  id: string | null;
  detail: EventDetail | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;

  load: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

export const useEventDetailStore = create<EventDetailState>((set, get) => ({
  id: null,
  detail: null,
  loading: false,
  refreshing: false,
  error: null,

  load: async (id) => {
    const seq = ++requestSeq;
    // A new event never shows the previous event's money while it loads.
    set({ id, detail: null, loading: true, error: null });
    try {
      const raw = await fetchEventDetail(id);
      if (seq !== requestSeq) return;
      set({ detail: mapEventDetail(raw), loading: false, error: null });
    } catch (err) {
      if (seq !== requestSeq) return;
      const http = mapAxiosError(err);
      if (await isSessionExpired(http.status)) {
        get().reset();
        await useAuthStore.getState().logout();
        return;
      }
      set({ loading: false, error: http.message });
    }
  },

  refresh: async () => {
    const id = get().id;
    if (!id) return;
    const seq = ++requestSeq;
    set({ refreshing: true, error: null });
    try {
      const raw = await fetchEventDetail(id);
      if (seq !== requestSeq) return;
      set({ detail: mapEventDetail(raw), refreshing: false, error: null });
    } catch (err) {
      if (seq !== requestSeq) return;
      const http = mapAxiosError(err);
      if (await isSessionExpired(http.status)) {
        get().reset();
        await useAuthStore.getState().logout();
        return;
      }
      set({ refreshing: false, error: http.message });
    }
  },

  reset: () => {
    requestSeq += 1;
    set({ id: null, detail: null, loading: false, refreshing: false, error: null });
  },
}));
