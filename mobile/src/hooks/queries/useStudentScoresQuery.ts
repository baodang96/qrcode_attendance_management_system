import { useQuery } from '@tanstack/react-query';
import { apiService, StudentScoreItemView } from '@/services/api';

export type { StudentScoreItemView };

export function useStudentScoresQuery() {
  return useQuery<StudentScoreItemView[]>({
    queryKey: ['student-scores-views'],
    queryFn: () => apiService.getStudentScoresView(),
    staleTime: 1000 * 20,
  });
}
