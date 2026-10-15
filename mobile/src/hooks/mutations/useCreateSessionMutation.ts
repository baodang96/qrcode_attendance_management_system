import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { apiService } from '@/services/api';
import { SessionResponse } from '@/types';

export function useCreateSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    SessionResponse,
    Error,
    {
      classGroupId: string;
      durationMinutes: number;
      latitude?: number;
      longitude?: number;
      maxRadiusMeters?: number;
    }
  >({
    mutationFn: async (payload) => {
      return await apiService.createSession(payload);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['lecturer-dashboard-data'] });
      Toast.show({
        type: 'success',
        text1: 'Đã tạo phiên điểm danh thành công! 🎉',
        text2: `Mã PIN: ${apiService.generatePinFromToken(data.qrToken)}`,
      });
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || error.message || 'Không thể tạo phiên điểm danh';
      Toast.show({
        type: 'error',
        text1: 'Lỗi tạo phiên',
        text2: msg,
      });
    },
  });
}
