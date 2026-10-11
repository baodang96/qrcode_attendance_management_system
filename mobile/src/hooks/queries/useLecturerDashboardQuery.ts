import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { SessionResponse, ClassGroupDto } from '@/types';

export interface LecturerDashboardData {
  classGroups: ClassGroupDto[];
  sessions: SessionResponse[];
  activeSessions: SessionResponse[];
  totalStudents: number;
  totalClasses: number;
  recentSessions: SessionResponse[];
}

export function useLecturerDashboardQuery() {
  return useQuery<LecturerDashboardData>({
    queryKey: ['lecturer-dashboard-data'],
    queryFn: async () => {
      const [groups, sessions] = await Promise.all([
        apiService.getClassGroups(),
        apiService.getSessions(),
      ]);

      const sortedSessions = [...sessions].sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      );
      const activeSessions = sortedSessions.filter((s) => s.status === 'ACTIVE');
      const totalStudents = groups.reduce((acc, g) => acc + (g.totalSessions || 45), 0);

      return {
        classGroups: groups,
        sessions: sortedSessions,
        activeSessions,
        totalStudents,
        totalClasses: groups.length,
        recentSessions: sortedSessions.slice(0, 5),
      };
    },
    staleTime: 1000 * 15,
  });
}
