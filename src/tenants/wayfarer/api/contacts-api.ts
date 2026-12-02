import { callScript } from '@/src/core/api/script-result';

export type ContactCategory =
  | 'employees'
  | 'suppliers'
  | 'contractors'
  | 'visitors'
  | 'customers'
  | 'events';

export type Contact = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  detail: string;
  subdetail: string | null;
  location?: string | null;
  lastSeen?: string | null;
};

export async function fetchContacts(category: ContactCategory): Promise<Contact[]> {
  const payload = await callScript<Contact[]>({
    method: 'GET',
    url: '/api/method/listContacts',
    params: { category },
  });
  return Array.isArray(payload.data) ? payload.data : [];
}
