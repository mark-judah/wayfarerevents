import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { fetchHomeStats, type HomeStats } from '@/src/tenants/wayfarer/api/home-api';

type HomeStatsState = {
  data: HomeStats | null;
  loading: boolean;
  error: string | null;

  load: () => Promise<void>;
  reset: () => void;
};

export const useHomeStatsStore = create<HomeStatsState>((set, get) => ({
  data: null,
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null });
    try {
      const data = await fetchHomeStats();
      set({ data, loading: false, error: null });
    } catch (err) {
      const http = mapAxiosError(err);
      if (await isSessionExpired(http.status)) {
        get().reset();
        await useAuthStore.getState().logout();
        return;
      }
      set({ loading: false, error: http.message });
    }
  },

  reset: () => set({ data: null, loading: false, error: null }),
}));
