import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { userService, CreateUserPayload, UpdateUserPayload } from '@/services/userService';
import { UserData } from '@/types';

export function useCreateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation<UserData, Error, CreateUserPayload>({
    mutationFn: async (payload) => {
      return await userService.createUser(payload);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-data'] });
      Toast.show({
        type: 'success',
        text1: 'Khởi tạo tài khoản thành công! 🎉',
        text2: `Đã thêm: ${data.name} (${data.role})`,
      });
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || error.message || 'Không thể tạo tài khoản';
      Toast.show({
        type: 'error',
        text1: 'Lỗi tạo tài khoản',
        text2: msg,
      });
    },
  });
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation<UserData, Error, { id: string; payload: UpdateUserPayload }>({
    mutationFn: async ({ id, payload }) => {
      return await userService.updateUser(id, payload);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      Toast.show({
        type: 'success',
        text1: 'Cập nhật thành công',
        text2: `Đã lưu thông tin cho: ${data.name}`,
      });
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || error.message || 'Không thể cập nhật tài khoản';
      Toast.show({
        type: 'error',
        text1: 'Lỗi cập nhật',
        text2: msg,
      });
    },
  });
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: string; name: string }>({
    mutationFn: async ({ id }) => {
      return await userService.deleteUser(id);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      Toast.show({
        type: 'info',
        text1: 'Đã vô hiệu hóa tài khoản',
        text2: `Tài khoản "${variables.name}" đã bị chuyển sang trạng thái dừng.`,
      });
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || error.message || 'Không thể vô hiệu hóa tài khoản';
      Toast.show({
        type: 'error',
        text1: 'Lỗi thao tác',
        text2: msg,
      });
    },
  });
}
