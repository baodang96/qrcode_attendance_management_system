import { useQuery } from '@tanstack/react-query';
import { classService } from '@/services/classService';
import { attendanceService } from '@/services/attendanceService';
import { sessionService } from '@/services/sessionService';
import { scoreService } from '@/services/scoreService';
import {
  ClassGroupDto,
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
  attendedCount: number;
  missedCount: number;
  attendancePercent: number;
  riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED';
}

export interface StudentDashboardData {
  classDetails: StudentClassDetail[];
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
      try {
        const [enrolledClasses, myAttendanceRecords] = await Promise.all([
          classService.getClassGroups(),
          attendanceService.getMyAttendance().catch(() => []),
        ]);

        const details: StudentClassDetail[] = [];
        let totalAttended = 0;
        let totalSessionsSum = 0;
        let warningCount = 0;

        for (const cg of enrolledClasses) {
          let sessions: SessionResponse[] = [];
          let scoreConfig: ScoreConfig = {
            classGroupId: cg.id,
            enabled: false,
            defaultScore: 10,
            absentExcusedPenalty: 2,
            absentUnexcusedPenalty: 5,
            bonusScore: 0,
          };
          let scoreSummary: StudentScoreSummary | undefined = undefined;

          try {
            sessions = await sessionService.getSessionsByClassGroup(cg.id);
          } catch {}

          try {
            scoreConfig = await scoreService.getScoreConfig(cg.id);
            if (scoreConfig.enabled) {
              scoreSummary = await scoreService.getMyScoreInClass(cg.id);
            }
          } catch {}

          const courseTotalSessions = cg.totalSessions || 15;
          const totalSessions = sessions.length;
          const sessionIds = new Set(sessions.map((s) => s.id));
          const classRecords = myAttendanceRecords.filter((r) => sessionIds.has(r.sessionId));

          const attendedCount = classRecords.filter((r) => r.verificationStatus === 'VERIFIED').length;
          const missedCount = Math.max(0, totalSessions - attendedCount);
          const attendancePercent = totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : 100;
          const banCondition = courseTotalSessions > 0 ? Math.round((missedCount / courseTotalSessions) * 100) : 0;

          let riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED' = 'SAFE';
          if (cg.examBanned === true) {
            riskStatus = 'EXAM_BANNED';
            warningCount++;
          } else if (banCondition > 20) {
            riskStatus = 'ELIGIBLE_BAN';
            warningCount++;
          } else if (banCondition > 15 || (totalSessions >= 2 && missedCount >= 2)) {
            riskStatus = 'WARNING';
            warningCount++;
          }

          totalAttended += attendedCount;
          totalSessionsSum += totalSessions;

          details.push({
            classGroup: cg,
            sessions: sessions.sort(
              (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
            ),
            myRecords: classRecords,
            scoreConfig,
            scoreSummary,
            totalSessions,
            attendedCount,
            missedCount,
            attendancePercent,
            riskStatus,
          });
        }

        const overallPercent =
          totalSessionsSum > 0 ? Math.round((totalAttended / totalSessionsSum) * 100) : 100;
        const totalMissed = Math.max(0, totalSessionsSum - totalAttended);

        return {
          classDetails: details,
          totalAttended,
          totalMissed,
          overallPercent,
          warningCount,
          recentRecords: myAttendanceRecords.slice(0, 5),
        };
      } catch (error) {
        // Fallback demo data if backend connection fails
        return getFallbackDashboardData();
      }
    },
    staleTime: 1000 * 30, // 30 seconds
  });
}

function getFallbackDashboardData(): StudentDashboardData {
  return {
    classDetails: [
      {
        classGroup: {
          id: 'cg1',
          name: 'DHKTPM16A',
          courseName: 'Lập trình di động nâng cao',
          courseCode: 'CS421',
          lecturerName: 'ThS. Nguyễn Văn Giảng',
          semester: 'HK1 (2026-2027)',
          totalSessions: 15,
        },
        sessions: [],
        myRecords: [],
        scoreConfig: {
          classGroupId: 'cg1',
          enabled: true,
          defaultScore: 10,
          absentExcusedPenalty: 2,
          absentUnexcusedPenalty: 5,
          bonusScore: 0,
        },
        scoreSummary: {
          studentId: '20081234',
          studentName: 'Nguyễn Văn An',
          studentEmail: '20081234@student.iuh.edu.vn',
          sessionScores: [],
          averageScore: 9.3,
        },
        totalSessions: 15,
        attendedCount: 14,
        missedCount: 1,
        attendancePercent: 93,
        riskStatus: 'SAFE',
      },
      {
        classGroup: {
          id: 'cg2',
          name: 'DHCNTT17B',
          courseName: 'Kiến trúc phần mềm',
          courseCode: 'SE310',
          lecturerName: 'TS. Lê Hoàng Minh',
          semester: 'HK1 (2026-2027)',
          totalSessions: 15,
        },
        sessions: [],
        myRecords: [],
        scoreConfig: {
          classGroupId: 'cg2',
          enabled: true,
          defaultScore: 10,
          absentExcusedPenalty: 2,
          absentUnexcusedPenalty: 5,
          bonusScore: 0,
        },
        scoreSummary: {
          studentId: '20081234',
          studentName: 'Nguyễn Văn An',
          studentEmail: '20081234@student.iuh.edu.vn',
          sessionScores: [],
          averageScore: 8.7,
        },
        totalSessions: 15,
        attendedCount: 13,
        missedCount: 2,
        attendancePercent: 87,
        riskStatus: 'SAFE',
      },
      {
        classGroup: {
          id: 'cg3',
          name: 'DHHTTT16A',
          courseName: 'Hệ quản trị CSDL nâng cao',
          courseCode: 'DB202',
          lecturerName: 'ThS. Trần Thị Mai',
          semester: 'HK1 (2026-2027)',
          totalSessions: 15,
        },
        sessions: [],
        myRecords: [],
        scoreConfig: {
          classGroupId: 'cg3',
          enabled: true,
          defaultScore: 10,
          absentExcusedPenalty: 2,
          absentUnexcusedPenalty: 5,
          bonusScore: 0,
        },
        scoreSummary: {
          studentId: '20081234',
          studentName: 'Nguyễn Văn An',
          studentEmail: '20081234@student.iuh.edu.vn',
          sessionScores: [],
          averageScore: 10.0,
        },
        totalSessions: 15,
        attendedCount: 15,
        missedCount: 0,
        attendancePercent: 100,
        riskStatus: 'SAFE',
      },
      {
        classGroup: {
          id: 'cg4',
          name: 'DHATTT16A',
          courseName: 'An toàn mạng máy tính',
          courseCode: 'NET305',
          lecturerName: 'ThS. Vũ Quang Huy',
          semester: 'HK1 (2026-2027)',
          totalSessions: 15,
        },
        sessions: [],
        myRecords: [],
        scoreConfig: {
          classGroupId: 'cg4',
          enabled: true,
          defaultScore: 10,
          absentExcusedPenalty: 2,
          absentUnexcusedPenalty: 5,
          bonusScore: 0,
        },
        scoreSummary: {
          studentId: '20081234',
          studentName: 'Nguyễn Văn An',
          studentEmail: '20081234@student.iuh.edu.vn',
          sessionScores: [],
          averageScore: 6.7,
        },
        totalSessions: 15,
        attendedCount: 11,
        missedCount: 4,
        attendancePercent: 73,
        riskStatus: 'WARNING',
      },
    ],
    totalAttended: 53,
    totalMissed: 7,
    overallPercent: 88,
    warningCount: 1,
    recentRecords: [
      {
        id: 'r1',
        sessionId: 's1',
        studentId: '20081234',
        studentName: 'Nguyễn Văn An',
        studentEmail: '20081234@student.iuh.edu.vn',
        scannedAt: new Date().toISOString(),
        verificationStatus: 'VERIFIED',
        message: 'Điểm danh thành công',
      },
      {
        id: 'r2',
        sessionId: 's2',
        studentId: '20081234',
        studentName: 'Nguyễn Văn An',
        studentEmail: '20081234@student.iuh.edu.vn',
        scannedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        verificationStatus: 'VERIFIED',
        message: 'Điểm danh thành công',
      },
      {
        id: 'r3',
        sessionId: 's3',
        studentId: '20081234',
        studentName: 'Nguyễn Văn An',
        studentEmail: '20081234@student.iuh.edu.vn',
        scannedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        verificationStatus: 'EXCUSED',
        note: 'Có phép nghỉ ốm',
        message: 'Nghỉ có phép',
      },
    ],
  };
}
