import { useQuery } from '@tanstack/react-query';
import { attendanceService } from '@/services/attendanceService';
import { AttendanceResponse } from '@/types';

export function useMyAttendanceQuery() {
  return useQuery<AttendanceResponse[]>({
    queryKey: ['my-attendance'],
    queryFn: () => attendanceService.getMyAttendance(),
    staleTime: 1000 * 30,
  });
}

export function useSessionAttendanceQuery(sessionId: string) {
  return useQuery<AttendanceResponse[]>({
    queryKey: ['session-attendance', sessionId],
    queryFn: () => attendanceService.getSessionAttendance(sessionId),
    enabled: !!sessionId,
    staleTime: 1000 * 10,
  });
}
