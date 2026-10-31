import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';

/**
 * Resolves the backend base URL dynamically.
 * - On Android Emulator: Always uses 10.0.2.2 (QEMU's alias to host loopback).
 * - On iOS Simulator: Uses localhost.
 * - On Physical Devices (Expo Go): Extracts Wi-Fi IP from Metro bundler hostUri,
 *   filtering out virtual adapters (e.g. Radmin VPN 26.x.x.x, APIPA 169.254.x.x).
 */
function resolveBackendUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // 1. Android Emulator: Must use 10.0.2.2 to connect to host loopback
  if (Platform.OS === 'android' && !Device.isDevice) {
    return 'http://10.0.2.2:8386/api';
  }

  // 2. iOS Simulator: uses localhost
  if (Platform.OS === 'ios' && !Device.isDevice) {
    return 'http://localhost:8386/api';
  }

  // 3. Physical Devices: Try to extract local Wi-Fi IP from Expo Metro bundler hostUri
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  if (hostUri) {
    const ip = hostUri.split(':')[0];
    // Exclude localhost, 127.0.0.1, and virtual VPN adapters like Radmin VPN (26.x.x.x) or APIPA (169.254.x.x)
    if (
      ip &&
      ip !== 'localhost' &&
      ip !== '127.0.0.1' &&
      !ip.startsWith('26.') &&
      !ip.startsWith('169.254.')
    ) {
      return `http://${ip}:8386/api`;
    }
  }

  // 4. Fallback for physical devices / remote tunnel
  return 'https://energetic-jump-fidgety.ngrok-free.dev/api';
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
