import Constants from 'expo-constants';

/** The running app version (app.json -> expo.version). */
export const APP_VERSION: string = Constants.expoConfig?.version ?? '0.1.0';

/** The app's display name (app.json -> expo.name). */
export const APP_NAME: string = Constants.expoConfig?.name ?? 'Wayfarer Field';

/** The installed native build, which OTA updates never change. */
export const INSTALLED_APK_VERSION: string = Constants.nativeAppVersion ?? APP_VERSION;
