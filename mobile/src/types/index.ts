export interface DepartmentDto {
  id: string | number;
  code: string;
  name: string;
}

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
  departmentId?: string | number | null;
  departmentCode?: string;
  departmentName?: string;
  studentCode?: string;
  status?: boolean;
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
  departmentId?: string | number | null;
  departmentCode?: string;
  departmentName?: string;
  studentCode?: string;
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
  refreshToken?: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupId?: string;
  classGroupName?: string;
  departmentId?: string | number | null;
  departmentCode?: string;
  departmentName?: string;
  studentCode?: string;
  status?: boolean;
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
  qrSlot?: number;
  qrSignature?: string;
  qrRotationSeconds?: number;
  qrSlotExpiresInSeconds?: number;
  qrExpiresAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED' | 'REOPENED';
  attendanceCount: number;
  enrolledCount: number;
  latitude?: number;
  longitude?: number;
  maxRadiusMeters?: number;
  geofencingEnabled?: boolean;
  canReopen?: boolean;
  reopenedAt?: string;
  hasReopened?: boolean;
  lessonId?: number;
  lessonOrder?: number;
  lessonDate?: string;
  startPeriod?: number;
  endPeriod?: number;
  lessonStartTime?: string;
  lessonEndTime?: string;
}

export interface AttendanceResponse {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  scannedAt: string | null;
  verificationStatus: 'VERIFIED' | 'LATE' | 'DUPLICATE' | 'REJECTED' | 'EXCUSED' | 'ABSENT';
  note?: string | null;
  message: string | null;
  latitude?: number | null;
  longitude?: number | null;
  distanceMeters?: number | null;
  deviceId?: string | null;
  fraudScore?: number | null;
  fraudLevel?: 'NORMAL' | 'SUSPICIOUS' | 'HIGH_RISK' | null;
  fraudReasons?: string[] | null;
}

export interface StudentMyRiskItemDto {
  courseId: number;
  courseName: string;
  subjectCode: string;
  subjectName: string;
  sessionsHeld: number;
  totalSessions: number;
  totalAbsences: number;
  riskProbability: number;
  riskPercent: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  confidenceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  reasons: string[];
}

export interface SessionFraudReportDto {
  sessionId: number;
  aiServiceAvailable: boolean;
  modelVersion?: string;
  totalScanned: number;
  highRiskCount: number;
  suspiciousCount: number;
  normalCount: number;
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
  totalPeriods?: number;
  semester?: SemesterDto;
}

export interface CourseLessonDto {
  id: number;
  courseId: number;
  lessonOrder: number;
  lessonDate: string;
  numPeriods: number;
  startPeriod: number;
  endPeriod: number;
  startTime?: string;
  endTime?: string;
  shift?: string;
  status: 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'MISSED';
  editable: boolean;
  sessionId?: string | null;
  sessionStatus?: string | null;
  canReopen?: boolean;
  hasReopened?: boolean;
  attendanceCount?: number;
  enrolledCount?: number;
  courseName?: string;
  courseCode?: string;
  subjectName?: string;
  subjectCode?: string;
  lecturerName?: string;
  semesterName?: string;
  courseActive?: boolean;
  canCreateQr?: boolean;
  myAttendanceStatus?: 'VERIFIED' | 'LATE' | 'EXCUSED' | 'ABSENT' | 'DUPLICATE' | 'REJECTED' | 'NONE' | null;
  myScannedAt?: string | null;
}

export interface StudentDto {
  id: string;
  studentId: string;
  name: string;
  email: string;
  gender?: string;
  phone?: string;
  dob?: string;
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

// ==========================================
// REAL-TIME MESSAGING & NOTIFICATION TYPES
// ==========================================

export interface MessageAttachmentDto {
  id: number;
  type: 'IMAGE' | 'PDF';
  fileName: string;
  contentType: string;
  fileSize: number;
  viewUrl: string;
  downloadUrl: string;
}

export interface LocalAttachmentFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  kind: 'IMAGE' | 'PDF';
}

export interface MessageDto {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderRole: 'STUDENT' | 'LECTURER' | 'ADMIN' | string;
  content: string;
  messageType?: 'TEXT' | 'IMAGE' | 'PDF' | 'MIXED';
  attachments?: MessageAttachmentDto[];
  isRead: boolean;
  createdAt: string;
}

export interface ConversationDto {
  id: number;
  courseId: number;
  courseName: string;
  courseCode: string;
  partnerId: number;
  partnerName: string;
  partnerRole: string;
  partnerStudentCode?: string;
  semesterId?: number;
  semesterName?: string;
  isSemesterActive?: boolean;
  lastMessage?: string;
  lastMessageTime: string;
  unreadCount: number;
}

export interface SendMessageRequest {
  conversationId?: number;
  courseId?: number;
  recipientId?: number;
  content: string;
}

export interface AnnouncementDto {
  id: number;
  title: string;
  content: string;
  senderId: number;
  senderName: string;
  courseNames: string[];
  courseIds: number[];
  createdAt: string;
}

export interface CreateAnnouncementRequest {
  title: string;
  content: string;
  courseIds: number[];
}

export interface NotificationLogDto {
  id: number;
  type: 'MESSAGE' | 'ANNOUNCEMENT' | 'SESSION_OPENED' | string;
  title: string;
  body: string;
  tag?: string;
  tagType?: 'SYSTEM' | 'USER' | string;
  dataJson?: string;
  isRead: boolean;
  createdAt: string;
}

