import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import { LoginRequest, LoginResponse } from '@/types';
import Toast from 'react-native-toast-message';

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const login = useAuthStore((state) => state.login);

  return useMutation<LoginResponse, Error, LoginRequest>({
    mutationFn: async (credentials: LoginRequest) => {
      return await login(credentials);
    },
    onSuccess: (data) => {
      queryClient.clear(); // Reset cached queries for the new user session
      Toast.show({
        type: 'success',
        text1: 'Đăng nhập thành công',
        text2: `Xin chào ${data.name}!`,
      });
    },
    onError: (error: any) => {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.';
      Toast.show({
        type: 'error',
        text1: 'Đăng nhập không thành công',
        text2: message,
      });
    },
  });
}
