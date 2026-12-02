import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { fetchMyWork, type MyWork } from '@/src/tenants/wayfarer/api/my-work-api';

let requestSeq = 0;

type MyWorkState = {
  data: MyWork | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;

  load: () => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

export const useMyWorkStore = create<MyWorkState>((set, get) => ({
  data: null,
  loading: false,
  refreshing: false,
  error: null,

  load: async () => {
    const seq = ++requestSeq;
    set({ loading: true, error: null });
    try {
      const data = await fetchMyWork();
      if (seq !== requestSeq) return;
      set({ data, loading: false, error: null });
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
    const seq = ++requestSeq;
    set({ refreshing: true, error: null });
    try {
      const data = await fetchMyWork();
      if (seq !== requestSeq) return;
      set({ data, refreshing: false, error: null });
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
    set({ data: null, loading: false, refreshing: false, error: null });
  },
}));
