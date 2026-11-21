const EC2_API_URL = 'https://iuh-attendance.zalolite.app/api';

/**
 * Resolves the backend base URL.
 * Always points to the EC2 production backend unless overridden by EXPO_PUBLIC_API_URL.
 */
function resolveBackendUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL || EC2_API_URL;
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
