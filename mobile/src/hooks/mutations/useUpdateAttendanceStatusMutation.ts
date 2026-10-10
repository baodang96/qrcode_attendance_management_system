import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { attendanceService } from '@/services/attendanceService';
import { AttendanceResponse } from '@/types';

export function useUpdateAttendanceStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    AttendanceResponse,
    Error,
    { sessionId: string; studentId: string; verificationStatus: string; note?: string }
  >({
    mutationFn: async ({ sessionId, studentId, verificationStatus, note }) => {
      return await attendanceService.updateStudentAttendance(
        sessionId,
        studentId,
        verificationStatus,
        note
      );
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['session-attendance', variables.sessionId],
      });
      Toast.show({
        type: 'success',
        text1: 'Cập nhật thành công',
        text2: `Đã đổi trạng thái cho SV: ${variables.studentId}`,
      });
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || error.message || 'Không thể cập nhật trạng thái';
      Toast.show({
        type: 'error',
        text1: 'Lỗi cập nhật',
        text2: msg,
      });
    },
  });
}
