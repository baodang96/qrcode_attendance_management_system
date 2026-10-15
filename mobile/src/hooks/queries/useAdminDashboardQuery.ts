import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';

export interface AdminDashboardData {
  totalUsers: number;
  totalClasses: number;
  totalSessions: number;
  totalCheckIns: number;
  studentCount: number;
  lecturerCount: number;
  activeSessionsCount: number;
}

export function useAdminDashboardQuery() {
  return useQuery<AdminDashboardData>({
    queryKey: ['admin-dashboard-data'],
    queryFn: async () => {
      return await apiService.getAdminDashboard();
    },
    staleTime: 1000 * 15,
  });
}
