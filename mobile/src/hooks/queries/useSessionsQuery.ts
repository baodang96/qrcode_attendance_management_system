import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { SessionResponse } from '@/types';

export function useSessionsQuery() {
  return useQuery<SessionResponse[]>({
    queryKey: ['sessions'],
    queryFn: () => apiService.getSessions(),
    staleTime: 1000 * 20,
  });
}

export function useSessionDetailQuery(sessionId: string) {
  return useQuery<SessionResponse>({
    queryKey: ['session', sessionId],
    queryFn: () => apiService.getSessionById(sessionId),
    enabled: !!sessionId,
    staleTime: 1000 * 15,
  });
}
