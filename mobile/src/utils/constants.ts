import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Resolves the backend base URL dynamically.
 * When running in Expo Go on a physical phone, Expo connects via the laptop's Wi-Fi IP
 * (available in Constants.expoConfig?.hostUri). We extract that IP so physical devices
 * can communicate with the local Spring Boot backend on port 8386.
 */
function resolveBackendUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // 1. Try to extract local Wi-Fi IP from Expo Go Metro bundler hostUri
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:8386/api`;
    }
  }

  // 2. Fallbacks for emulators & simulators
  const defaultHost = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${defaultHost}:8386/api`;
}

export const API_BASE_URL = resolveBackendUrl();

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER_INFO: 'user',
  REMEMBER_EMAIL: 'rememberEmail',
  SETTINGS: 'appSettings',
} as const;
