import { useQuery } from '@tanstack/react-query';
import { sessionService } from '@/services/sessionService';
import { SessionResponse } from '@/types';

export function useSessionsQuery() {
  return useQuery<SessionResponse[]>({
    queryKey: ['sessions'],
    queryFn: () => sessionService.getSessions(),
    staleTime: 1000 * 30, // 30s
  });
}

export function useSessionDetailQuery(sessionId: string) {
  return useQuery<SessionResponse>({
    queryKey: ['session', sessionId],
    queryFn: () => sessionService.getSession(sessionId),
    enabled: !!sessionId,
    staleTime: 1000 * 15,
  });
}
