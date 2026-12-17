import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageKeys = {
  /** The Frappe session cookie (`sid=…`) returned by /api/method/login. */
  cookie: 'wayfarer_cookie',
  email: 'wayfarer_email',
  fullName: 'wayfarer_full_name',
  userRoles: 'wayfarer_user_roles',
  /** Fingerprint/face unlock was enabled on this device. */
  biometricEnabled: 'wayfarer_biometric_enabled',
  /** The user must change their initial phone-number password. */
  mustChangePassword: 'wayfarer_must_change_password',
  /** Event list filter, remembered between launches. */
  eventStatusFilter: 'wayfarer_event_status_filter',
  /** Saved administrator session while a System Manager is viewing as another user. */
  impersonatorCookie: 'wayfarer_impersonator_cookie',
  impersonatorEmail: 'wayfarer_impersonator_email',
  impersonatorFullName: 'wayfarer_impersonator_full_name',
  impersonatorRoles: 'wayfarer_impersonator_roles',
  impersonatorMustChangePassword: 'wayfarer_impersonator_must_change_password',
  /** Display name of the administrator who started the current impersonation. */
  impersonatedBy: 'wayfarer_impersonated_by',
} as const;

export const storage = {
  get: (key: string): Promise<string | null> => AsyncStorage.getItem(key),
  set: (key: string, value: string): Promise<void> => AsyncStorage.setItem(key, value),
  remove: (key: string): Promise<void> => AsyncStorage.removeItem(key),
  async clearImpersonation(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(StorageKeys.impersonatorCookie),
      AsyncStorage.removeItem(StorageKeys.impersonatorEmail),
      AsyncStorage.removeItem(StorageKeys.impersonatorFullName),
      AsyncStorage.removeItem(StorageKeys.impersonatorRoles),
      AsyncStorage.removeItem(StorageKeys.impersonatorMustChangePassword),
      AsyncStorage.removeItem(StorageKeys.impersonatedBy),
    ]);
  },
  async clearSession(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(StorageKeys.cookie),
      AsyncStorage.removeItem(StorageKeys.userRoles),
      AsyncStorage.removeItem(StorageKeys.fullName),
      AsyncStorage.removeItem(StorageKeys.email),
      AsyncStorage.removeItem(StorageKeys.mustChangePassword),
      AsyncStorage.removeItem(StorageKeys.impersonatorCookie),
      AsyncStorage.removeItem(StorageKeys.impersonatorEmail),
      AsyncStorage.removeItem(StorageKeys.impersonatorFullName),
      AsyncStorage.removeItem(StorageKeys.impersonatorRoles),
      AsyncStorage.removeItem(StorageKeys.impersonatorMustChangePassword),
      AsyncStorage.removeItem(StorageKeys.impersonatedBy),
    ]);
  },
};
