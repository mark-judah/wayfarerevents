import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageKeys = {
  /** The Frappe session cookie (`sid=…`) returned by /api/method/login. */
  cookie: 'wayfarer_cookie',
  email: 'wayfarer_email',
  fullName: 'wayfarer_full_name',
  userRoles: 'wayfarer_user_roles',
  /** Fingerprint/face unlock was enabled on this device. */
  biometricEnabled: 'wayfarer_biometric_enabled',
  /** Event list filter, remembered between launches. */
  eventStatusFilter: 'wayfarer_event_status_filter',
} as const;

export const storage = {
  get: (key: string): Promise<string | null> => AsyncStorage.getItem(key),
  set: (key: string, value: string): Promise<void> => AsyncStorage.setItem(key, value),
  remove: (key: string): Promise<void> => AsyncStorage.removeItem(key),
  async clearSession(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(StorageKeys.cookie),
      AsyncStorage.removeItem(StorageKeys.userRoles),
      AsyncStorage.removeItem(StorageKeys.fullName),
      AsyncStorage.removeItem(StorageKeys.email),
    ]);
  },
};
