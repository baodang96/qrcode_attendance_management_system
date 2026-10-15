import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { ClassGroupDto, StudentDto } from '@/types';

export function useClassGroupsQuery() {
  return useQuery<ClassGroupDto[]>({
    queryKey: ['class-groups'],
    queryFn: () => apiService.getClassGroups(),
    staleTime: 1000 * 30,
  });
}

export function useClassGroupStudentsQuery(classGroupId: string) {
  return useQuery<StudentDto[]>({
    queryKey: ['class-group-students', classGroupId],
    queryFn: () => apiService.getClassGroupStudents(classGroupId),
    enabled: !!classGroupId,
    staleTime: 1000 * 30,
  });
}
