export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'LECTURER' | 'ADMIN' | string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupId?: string;
  classGroupName?: string;
}

export interface UserData {
  id: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'LECTURER' | 'ADMIN' | string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupId?: string;
  classGroupName?: string;
  status?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ParsedStudent {
  studentId: string;
  name: string;
  email: string;
  gender?: string;
  classGroupName?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupId?: string;
  classGroupName?: string;
}

export interface SessionResponse {
  id: string;
  classGroupId: string;
  classGroupName: string;
  courseName: string;
  courseCode: string;
  lecturerId: string;
  lecturerName: string;
  startedAt: string;
  endedAt: string | null;
  qrToken: string;
  qrExpiresAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED';
  attendanceCount: number;
  enrolledCount: number;
  latitude?: number;
  longitude?: number;
  maxRadiusMeters?: number;
  geofencingEnabled?: boolean;
}

export interface AttendanceResponse {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  scannedAt: string | null;
  verificationStatus: 'VERIFIED' | 'DUPLICATE' | 'REJECTED' | 'EXCUSED';
  note?: string | null;
  message: string | null;
  latitude?: number | null;
  longitude?: number | null;
  distanceMeters?: number | null;
}

export interface ClassGroupDto {
  id: string;
  name: string;
  courseName: string;
  courseCode: string;
  lecturerName: string;
  semester?: string;
  examBanned?: boolean;
  totalSessions?: number;
  studentCount?: number;
  isActive?: boolean;
}

export interface SemesterDto {
  id: number;
  name: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
}

export interface CourseDto {
  id: string;
  name: string;
  code: string;
  totalSessions?: number;
  semester?: SemesterDto;
}

export interface StudentDto {
  id: string;
  studentId: string;
  name: string;
  email: string;
  gender?: string;
  enrolledAt?: string;
  classGroupName?: string;
  examBanned?: boolean;
  attendedCount?: number;
  totalSessions?: number;
}

export interface ScoreConfig {
  id?: string;
  classGroupId: string;
  enabled: boolean;
  defaultScore: number;
  absentExcusedPenalty: number;
  absentUnexcusedPenalty: number;
  bonusScore: number;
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
}

export interface StudentScoreSummary {
  studentId: string;
  studentName: string;
  studentEmail: string;
  sessionScores: AttendanceScore[];
  averageScore: number;
}

export interface SessionScoreStat {
  sessionId: string;
  startedAt: string;
  averageScore: number;
  totalStudents: number;
}

export interface ClassScoreStatistics {
  classGroupId: string;
  classGroupName: string;
  courseName: string;
  scoringEnabled: boolean;
  overallAverageScore: number;
  sessionStatistics: SessionScoreStat[];
}

export interface SessionSummary {
  sessionId: string;
  startedAt: string;
  attendedCount: number;
  enrolledCount: number;
  attendancePercent: number;
}

export interface ReportResponse {
  classGroupId: string;
  classGroupName: string;
  courseName: string;
  courseCode: string;
  semester?: string;
  totalSessions: number;
  courseTotalSessions?: number;
  totalEnrolled: number;
  warningStudentCount: number;
  averageAttendancePercent: number;
  sessions: SessionSummary[];
}
