import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import {
  ClassGroupDto,
  CourseLessonDto,
  SessionResponse,
  AttendanceResponse,
  ScoreConfig,
  StudentScoreSummary,
} from '@/types';

export interface StudentClassDetail {
  classGroup: ClassGroupDto;
  sessions: SessionResponse[];
  myRecords: AttendanceResponse[];
  scoreConfig: ScoreConfig;
  scoreSummary?: StudentScoreSummary;
  totalSessions: number;
  courseTotalSessions: number;
  attendedCount: number;
  missedCount: number;
  attendancePercent: number;
  safetyPercent: number;
  riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED';
}

export interface StudentDashboardData {
  classDetails: StudentClassDetail[];
  scheduleLessons: CourseLessonDto[];
  totalAttended: number;
  totalMissed: number;
  overallPercent: number;
  warningCount: number;
  recentRecords: AttendanceResponse[];
}

export function useStudentDashboardQuery() {
  return useQuery<StudentDashboardData>({
    queryKey: ['student-dashboard-data'],
    queryFn: async () => {
      // Calls centralized apiService to fetch real data from backend
      return await apiService.getStudentDashboard();
    },
    staleTime: 1000 * 15,
  });
}
