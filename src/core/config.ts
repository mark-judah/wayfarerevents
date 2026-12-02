import Constants from 'expo-constants';

type Extra = { apiUrl?: string };

const extraUrl = (Constants.expoConfig?.extra as Extra | undefined)?.apiUrl;
const envUrl = process.env.EXPO_PUBLIC_API_URL;

/** Trim whitespace and trailing slashes; an empty value stays empty. */
export function normalizeApiUrl(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/\/+$/, '');
}

/**
 * The one Frappe site this app talks to. `EXPO_PUBLIC_API_URL` (a dev run
 * pointing at a local bench) wins over `expo.extra.apiUrl` from app.json.
 */
export const API_URL = normalizeApiUrl(envUrl || extraUrl);

/** Fail early in a store action, with a message a field user can act on. */
export function requireApiUrl(): string {
  if (!API_URL) {
    throw new Error('The app has no server address configured. Reinstall with a valid build.');
  }
  return API_URL;
}
