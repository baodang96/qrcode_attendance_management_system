import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { UserData } from '@/types';

export function useUsersQuery() {
  return useQuery<UserData[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      return await apiService.getUsers();
    },
    staleTime: 1000 * 15,
  });
}
