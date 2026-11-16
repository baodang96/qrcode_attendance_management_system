import api from './api';

export interface ScoreConfig {
  id?: string;
  classGroupId: string;
  enabled: boolean;
  defaultScore: number;
  absentPenalty: number;
  latePenalty: number;
}

export interface AttendanceScore {
  id?: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  score: number;
  reason: string;
  isManuallyAdjusted?: boolean;
  adjustedByName?: string;
  updatedAt?: string;
  sessionStartedAt?: string;
  sessionNumber?: number;
}

export interface StudentScoreSummary {
  studentId: string;
  studentName: string;
  studentEmail: string;
  sessionScores: AttendanceScore[];
  averageScore?: number;
  totalScore: number;
}

export interface SessionScoreStat {
  sessionId: string;
  startedAt: string;
  averageScore: number;
  totalStudents: number;
  sessionNumber?: number;
}

export interface ClassScoreStatistics {
  classGroupId: string;
  classGroupName: string;
  courseName: string;
  scoringEnabled: boolean;
  overallAverageScore: number;
  sessionStatistics: SessionScoreStat[];
}

export const scoreService = {
  async getScoreConfig(classGroupId: string): Promise<ScoreConfig> {
    const res = await api.get<ScoreConfig>(`/classes/${classGroupId}/score-config`);
    return res.data;
  },

  async saveScoreConfig(classGroupId: string, config: Partial<ScoreConfig>): Promise<ScoreConfig> {
    const res = await api.put<ScoreConfig>(`/classes/${classGroupId}/score-config`, config);
    return res.data;
  },

  async getClassScores(classGroupId: string): Promise<StudentScoreSummary[]> {
    const res = await api.get<StudentScoreSummary[]>(`/classes/${classGroupId}/scores`);
    return res.data;
  },

  async calculateClassScores(classGroupId: string): Promise<void> {
    await api.post(`/classes/${classGroupId}/scores/calculate`);
  },

  async adjustStudentScore(sessionId: string, studentId: string, score: number, reason?: string): Promise<AttendanceScore> {
    const res = await api.put<AttendanceScore>(`/sessions/${sessionId}/scores/${studentId}`, { score, reason });
    return res.data;
  },

  async getClassStatistics(classGroupId: string): Promise<ClassScoreStatistics> {
    const res = await api.get<ClassScoreStatistics>(`/classes/${classGroupId}/scores/statistics`);
    return res.data;
  },

  async getMyScoreInClass(classGroupId: string): Promise<StudentScoreSummary> {
    const res = await api.get<StudentScoreSummary>(`/scores/my/${classGroupId}`);
    return res.data;
  },

  async getMyAllScores(): Promise<StudentScoreSummary[]> {
    const res = await api.get<StudentScoreSummary[]>(`/scores/my`);
    return res.data;
  }
};
