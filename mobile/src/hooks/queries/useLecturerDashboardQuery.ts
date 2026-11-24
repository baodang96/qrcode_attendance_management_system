import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { SessionResponse, ClassGroupDto, CourseLessonDto } from '@/types';

export interface LecturerDashboardData {
  classGroups: ClassGroupDto[];
  sessions: SessionResponse[];
  activeSessions: SessionResponse[];
  scheduleLessons: CourseLessonDto[];
  totalStudents: number;
  totalClasses: number;
  recentSessions: SessionResponse[];
}

export function useLecturerDashboardQuery() {
  return useQuery<LecturerDashboardData>({
    queryKey: ['lecturer-dashboard-data'],
    queryFn: () => apiService.getLecturerDashboard(),
    staleTime: 1000 * 15,
  });
}
