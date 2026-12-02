import Constants from 'expo-constants';
import { Platform } from 'react-native';

const EC2_API_URL = 'https://iuh-attendance.zalolite.app/api';

/**
 * Resolves the backend base URL.
 * Uses the local backend while running Expo in development and production otherwise.
 * EXPO_PUBLIC_API_URL always has the highest priority.
 */
function resolveBackendUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }

  if (__DEV__) {
    if (Platform.OS === 'web') return 'http://localhost:8080/api';

    const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
    if (expoHost) return `http://${expoHost}:8080/api`;
  }

  return EC2_API_URL;
}

export const API_BASE_URL = resolveBackendUrl();

export const WS_BASE_URL = `${API_BASE_URL.replace('/api', '/ws')}/websocket`
  .replace('http://', 'ws://')
  .replace('https://', 'wss://');

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER_INFO: 'user',
  REMEMBER_EMAIL: 'rememberEmail',
  SETTINGS: 'appSettings',
} as const;
