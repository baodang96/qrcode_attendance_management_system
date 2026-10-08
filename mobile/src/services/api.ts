import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, STORAGE_KEYS } from '@/utils/constants';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

let inMemoryToken: string | null = null;

export function setApiToken(token: string) {
  inMemoryToken = token;
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

export function clearApiToken() {
  inMemoryToken = null;
  delete api.defaults.headers.common['Authorization'];
}

// Request interceptor: ensure Authorization header is always present if token exists
api.interceptors.request.use(async (config) => {
  if (!config.headers.Authorization && inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  } else if (!config.headers.Authorization) {
    try {
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
      if (token) {
        inMemoryToken = token;
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // SecureStore error fallback
    }
  }
  return config;
});

// Response interceptor: handle 401 unauthorized
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      clearApiToken();
      try {
        await SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
        await AsyncStorage.removeItem(STORAGE_KEYS.USER_INFO);
      } catch {}
    }
    return Promise.reject(error);
  }
);

export default api;
