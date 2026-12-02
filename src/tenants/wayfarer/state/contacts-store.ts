import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import {
  fetchContacts,
  type Contact,
  type ContactCategory,
} from '@/src/tenants/wayfarer/api/contacts-api';

let requestSeq = 0;

type ContactsState = {
  category: ContactCategory;
  items: Contact[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;

  load: (category?: ContactCategory) => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

export const useContactsStore = create<ContactsState>((set, get) => ({
  category: 'employees',
  items: [],
  loading: false,
  refreshing: false,
  error: null,

  load: async (category) => {
    const nextCategory = category ?? get().category;
    const seq = ++requestSeq;
    set({
      category: nextCategory,
      items: nextCategory === get().category ? get().items : [],
      loading: true,
      error: null,
    });
    try {
      const items = await fetchContacts(nextCategory);
      if (seq !== requestSeq) return;
      set({ items, loading: false, error: null });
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
      const items = await fetchContacts(get().category);
      if (seq !== requestSeq) return;
      set({ items, refreshing: false, error: null });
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
    set({
      category: 'employees',
      items: [],
      loading: false,
      refreshing: false,
      error: null,
    });
  },
}));
