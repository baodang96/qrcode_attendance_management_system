import { useQuery } from '@tanstack/react-query';
import { classService } from '@/services/classService';
import { ClassGroupDto, StudentDto } from '@/types';

export function useClassGroupsQuery() {
  return useQuery<ClassGroupDto[]>({
    queryKey: ['class-groups'],
    queryFn: () => classService.getClassGroups(),
    staleTime: 1000 * 60,
  });
}

export function useClassGroupStudentsQuery(classGroupId: string) {
  return useQuery<StudentDto[]>({
    queryKey: ['class-group-students', classGroupId],
    queryFn: () => classService.getClassGroupStudents(classGroupId),
    enabled: !!classGroupId,
    staleTime: 1000 * 30,
  });
}
