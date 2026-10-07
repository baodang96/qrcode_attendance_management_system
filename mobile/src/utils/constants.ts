import Constants from 'expo-constants';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  Constants.expoConfig?.extra?.apiUrl ||
  'http://10.0.2.2:8080/api'; // 10.0.2.2 for Android emulator, change to LAN IP for physical device

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER_INFO: 'userInfo',
  REMEMBER_EMAIL: 'rememberEmail',
  SETTINGS: 'appSettings',
} as const;
