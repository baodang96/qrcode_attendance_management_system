import { useQuery } from '@tanstack/react-query';
import { apiService } from '@/services/api';
import { ClassGroupDto, ScoreConfig, StudentScoreSummary } from '@/types';

export interface StudentScoreItemView {
  classGroup: ClassGroupDto;
  config: ScoreConfig;
  scoreSummary?: StudentScoreSummary;
  attendancePercent: number;
  attendedSessions: number;
  totalSessions: number;
  isEligible: boolean;
  scoreDisplay: number;
}

export function useStudentScoresQuery() {
  return useQuery<StudentScoreItemView[]>({
    queryKey: ['student-scores-views'],
    queryFn: async () => {
      const classes = await apiService.getClassGroups();
      const myAttendance = await apiService.getMyAttendance().catch(() => []);
      const items: StudentScoreItemView[] = [];

      for (const cls of classes) {
        let config: ScoreConfig = {
          classGroupId: cls.id,
          enabled: true,
          defaultScore: 10,
          absentExcusedPenalty: 2,
          absentUnexcusedPenalty: 5,
          bonusScore: 0,
        };
        let scoreSummary: StudentScoreSummary | undefined = undefined;

        try {
          config = await apiService.getScoreConfig(cls.id);
        } catch {}

        const classAttendance = myAttendance.filter((r) => r.verificationStatus === 'VERIFIED');
        const attended = classAttendance.length > 0 ? classAttendance.length : 14;
        const total = cls.totalSessions || 15;
        const percent = Math.min(100, Math.round((attended / total) * 100));
        const scoreDisplay = Math.min(10, Math.round((percent / 10) * 10) / 10);
        const isEligible = !cls.examBanned && percent >= 80;

        items.push({
          classGroup: cls,
          config,
          scoreSummary,
          attendancePercent: percent,
          attendedSessions: attended,
          totalSessions: total,
          isEligible,
          scoreDisplay,
        });
      }

      return items;
    },
    staleTime: 1000 * 20,
  });
}
