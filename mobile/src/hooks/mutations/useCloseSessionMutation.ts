import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { sessionService } from '@/services/sessionService';
import { SessionResponse } from '@/types';

export function useCloseSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation<SessionResponse, Error, string>({
    mutationFn: async (sessionId: string) => {
      return await sessionService.closeSession(sessionId);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['session', data.id] });
      queryClient.invalidateQueries({ queryKey: ['lecturer-dashboard-data'] });
      Toast.show({
        type: 'info',
        text1: 'Đã kết thúc phiên điểm danh',
        text2: 'Phiên đã đóng và không thể quét mã thêm.',
      });
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || error.message || 'Không thể đóng phiên';
      Toast.show({
        type: 'error',
        text1: 'Lỗi đóng phiên',
        text2: msg,
      });
    },
  });
}
