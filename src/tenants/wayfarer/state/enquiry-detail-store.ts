import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import { fetchEnquiryDetail } from '@/src/tenants/wayfarer/api/enquiries-api';
import { mapEnquiryDetail, type EnquiryDetail } from '@/src/tenants/wayfarer/lib/enquiry-mappers';

let requestSeq = 0;

type EnquiryDetailState = {
  id: string | null;
  detail: EnquiryDetail | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;

  load: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

export const useEnquiryDetailStore = create<EnquiryDetailState>((set, get) => ({
  id: null,
  detail: null,
  loading: false,
  refreshing: false,
  error: null,

  load: async (id) => {
    const seq = ++requestSeq;
    set({ id, detail: null, loading: true, error: null });
    try {
      const raw = await fetchEnquiryDetail(id);
      if (seq !== requestSeq) return;
      set({ detail: mapEnquiryDetail(raw), loading: false, error: null });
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
      const raw = await fetchEnquiryDetail(id);
      if (seq !== requestSeq) return;
      set({ detail: mapEnquiryDetail(raw), refreshing: false, error: null });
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
