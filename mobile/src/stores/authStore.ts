import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserInfo, LoginRequest, LoginResponse } from '@/types';
import { authService } from '@/services/authService';
import {
  setApiToken,
  clearApiToken,
  logoutApi,
  setSessionExpiredHandler,
  setTokenRefreshedHandler,
} from '@/services/api';
import { notificationService } from '@/services/notificationService';
import { STORAGE_KEYS } from '@/utils/constants';

interface AuthState {
  user: UserInfo | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hydrate: () => Promise<void>;
  login: (credentials: LoginRequest) => Promise<LoginResponse>;
  logout: () => Promise<void>;
  updateUser: (updatedData: Partial<UserInfo>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setSessionExpiredHandler(() => {
    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
  });
  setTokenRefreshedHandler((newToken: string) => {
    set({ token: newToken });
  });

  return {
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true,

    hydrate: async () => {
      try {
        const [token, userRaw] = await Promise.all([
          SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN),
          AsyncStorage.getItem(STORAGE_KEYS.USER_INFO),
        ]);

        if (token && userRaw) {
          setApiToken(token);
          const user = JSON.parse(userRaw) as UserInfo;
          set({
            token,
            user,
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }
      } catch (e) {
        console.warn('Failed to hydrate auth state:', e);
      }
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    },

    login: async (credentials: LoginRequest) => {
      const response = await authService.login(credentials);
      const userInfo: UserInfo = {
        id: response.userId,
        name: response.name,
        email: response.email,
        role: response.role,
        gender: response.gender || 'Nam',
        phone: response.phone || '',
        dob: response.dob || '',
        classGroupId: response.classGroupId,
        classGroupName: response.classGroupName,
        departmentId: response.departmentId,
        departmentCode: response.departmentCode,
        departmentName: response.departmentName,
        studentCode: response.studentCode || (response.email ? response.email.split('@')[0] : response.userId),
        status: response.status !== false,
      };

      setApiToken(response.accessToken);
      const storageWrites: Promise<void>[] = [
        SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, response.accessToken),
        AsyncStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(userInfo)),
      ];
      if (response.refreshToken) {
        storageWrites.push(SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, response.refreshToken));
      }
      await Promise.all(storageWrites);

      set({
        user: userInfo,
        token: response.accessToken,
        isAuthenticated: true,
      });

      return response;
    },

    logout: async () => {
      let refreshToken: string | null = null;
      try {
        refreshToken = await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
      } catch {}
      await Promise.all([
        notificationService.unregisterCurrentDeviceToken().catch(() => {}),
        logoutApi(refreshToken).catch(() => {}),
      ]);
      clearApiToken();
      try {
        await Promise.all([
          SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN),
          SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN),
          AsyncStorage.removeItem(STORAGE_KEYS.USER_INFO),
        ]);
      } catch {}

      set({
        user: null,
        token: null,
        isAuthenticated: false,
      });
    },

    updateUser: async (updatedData: Partial<UserInfo>) => {
      const current = get().user;
      if (!current) return;
      const updated = { ...current, ...updatedData };
      await AsyncStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(updated));
      set({ user: updated });
    },
  };
});
