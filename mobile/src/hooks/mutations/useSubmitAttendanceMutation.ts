import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import Toast from 'react-native-toast-message';
import { attendanceService } from '@/services/attendanceService';
import { AttendanceResponse } from '@/types';

export function useSubmitAttendanceMutation() {
  const queryClient = useQueryClient();

  return useMutation<AttendanceResponse, Error, string>({
    mutationFn: async (rawToken: string) => {
      let tokenToUse = rawToken.trim();

      // Extract token parameter if scanned string is a URL
      if (tokenToUse.includes('token=')) {
        const match = tokenToUse.match(/token=([^&#]+)/);
        if (match) tokenToUse = match[1];
      }
      if (tokenToUse.includes('#')) {
        tokenToUse = tokenToUse.split('#')[0];
      }

      return await attendanceService.submitAttendance(tokenToUse);
    },
    onSuccess: async (data) => {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}

      // Refresh student attendance queries
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard-data'] });
      queryClient.invalidateQueries({ queryKey: ['student-scores-views'] });

      Toast.show({
        type: 'success',
        text1: 'Điểm danh thành công! 🎉',
        text2: data.message || `Trạng thái: ${data.verificationStatus}`,
      });
    },
    onError: async (error: any) => {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {}

      const msg =
        error.response?.data?.message ||
        error.message ||
        'Không thể điểm danh. Mã QR có thể đã hết hạn hoặc bạn nằm ngoài bán kính cho phép.';

      Toast.show({
        type: 'error',
        text1: 'Điểm danh không thành công',
        text2: msg,
      });
    },
  });
}
