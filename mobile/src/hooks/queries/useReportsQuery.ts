import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { ReportResponse } from '@/types';

export function useReportsQuery() {
  return useQuery<ReportResponse[]>({
    queryKey: ['reports-data'],
    queryFn: async () => {
      try {
        const reports = await apiService.getAttendanceReports();
        return reports;
      } catch {
        return [];
      }
    },
    staleTime: 1000 * 20,
  });
}
