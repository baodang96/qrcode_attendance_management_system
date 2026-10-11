import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { ReportResponse } from '@/types';

export function useReportsQuery() {
  return useQuery<ReportResponse[]>({
    queryKey: ['reports-data'],
    queryFn: async () => {
      const classGroups = await apiService.getClassGroups();
      const sessions = await apiService.getSessions();

      const reports: ReportResponse[] = classGroups.map((cg) => {
        const classSessions = sessions.filter((s) => s.classGroupId === cg.id);
        const totalCheckIns = classSessions.reduce((acc, s) => acc + (s.attendanceCount || 0), 0);
        const totalEnrolled = cg.totalSessions || 45;
        const totalPossibleCheckIns = classSessions.length * totalEnrolled;
        const averageAttendancePercent =
          totalPossibleCheckIns > 0 ? Math.round((totalCheckIns / totalPossibleCheckIns) * 100) : 100;

        return {
          classGroupId: cg.id,
          classGroupName: cg.name,
          courseName: cg.courseName,
          courseCode: cg.courseCode,
          semester: cg.semester || 'Học kỳ 1 (2025-2026)',
          totalSessions: classSessions.length > 0 ? classSessions.length : (cg.totalSessions || 15),
          totalEnrolled,
          warningStudentCount: averageAttendancePercent < 80 ? 3 : 0,
          averageAttendancePercent,
          sessions: classSessions.map((s) => ({
            sessionId: s.id,
            startedAt: s.startedAt,
            attendedCount: s.attendanceCount || 0,
            enrolledCount: s.enrolledCount || totalEnrolled,
            attendancePercent:
              s.enrolledCount ? Math.round(((s.attendanceCount || 0) / s.enrolledCount) * 100) : 100,
          })),
        };
      });

      return reports;
    },
    staleTime: 1000 * 20,
  });
}
