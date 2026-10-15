import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { AttendanceResponse } from '@/types';

export function useMyAttendanceQuery() {
  return useQuery<AttendanceResponse[]>({
    queryKey: ['my-attendance'],
    queryFn: () => apiService.getMyAttendance(),
    staleTime: 1000 * 15,
  });
}

export function useSessionAttendanceQuery(sessionId: string) {
  return useQuery<AttendanceResponse[]>({
    queryKey: ['session-attendance', sessionId],
    queryFn: () => apiService.getSessionAttendance(sessionId),
    enabled: !!sessionId,
    staleTime: 1000 * 10,
  });
}
