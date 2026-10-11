import axios, { AxiosInstance } from 'axios';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, STORAGE_KEYS } from '@/utils/constants';
import {
  LoginRequest,
  LoginResponse,
  UserInfo,
  UserData,
  ClassGroupDto,
  StudentDto,
  CourseDto,
  SemesterDto,
  SessionResponse,
  AttendanceResponse,
  ScoreConfig,
  StudentScoreSummary,
  ClassScoreStatistics,
  AttendanceScore,
  ReportResponse,
} from '@/types';

// ==========================================
// 1. AXIOS CLIENT & AUTH INTERCEPTORS
// ==========================================

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

let inMemoryToken: string | null = null;

export function setApiToken(token: string) {
  inMemoryToken = token;
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

export function clearApiToken() {
  inMemoryToken = null;
  delete api.defaults.headers.common['Authorization'];
}

export function getApiToken(): string | null {
  return inMemoryToken;
}

// Request interceptor: attach JWT Bearer token
api.interceptors.request.use(async (config) => {
  if (!config.headers.Authorization && inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  } else if (!config.headers.Authorization) {
    try {
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
      if (token) {
        inMemoryToken = token;
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {}
  }
  return config;
});

// Response interceptor: handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      clearApiToken();
      try {
        await SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
        await AsyncStorage.removeItem(STORAGE_KEYS.USER_INFO);
      } catch {}
    }
    return Promise.reject(error);
  }
);

// ==========================================
// 2. CONSOLIDATED API FETCH FUNCTIONS
// ==========================================

// --- AUTH & PROFILE ---
export async function loginApi(credentials: LoginRequest): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>('/auth/login', credentials);
  return res.data;
}

export async function getCurrentUserApi(): Promise<UserInfo> {
  const res = await api.get<UserInfo>('/users/me');
  return res.data;
}

export async function changePasswordApi(data: { oldPassword: string; newPassword: string }): Promise<void> {
  await api.put('/users/profile/password', data);
}

// --- USER MANAGEMENT (ADMIN) ---
export async function getUsersApi(): Promise<UserData[]> {
  const res = await api.get<UserData[]>('/admin/users');
  return res.data;
}

export async function createUserApi(data: Partial<UserData> & { password?: string }): Promise<UserData> {
  const res = await api.post<UserData>('/admin/users', data);
  return res.data;
}

export async function updateUserApi(id: string, data: Partial<UserData>): Promise<UserData> {
  const res = await api.put<UserData>(`/admin/users/${id}`, data);
  return res.data;
}

export async function deleteUserApi(id: string): Promise<UserData> {
  const res = await api.delete<UserData>(`/admin/users/${id}`);
  return res.data;
}

export async function toggleUserStatusApi(id: string): Promise<void> {
  await api.put(`/admin/users/${id}/toggle-status`);
}

// --- CLASS GROUPS ---
export async function getClassGroupsApi(): Promise<ClassGroupDto[]> {
  const res = await api.get<ClassGroupDto[]>('/class-groups');
  return res.data;
}

export async function createClassGroupApi(
  name: string,
  courseId?: string,
  lecturerId?: string
): Promise<ClassGroupDto> {
  const res = await api.post<ClassGroupDto>('/admin/class-groups', {
    name,
    courseId,
    lecturerId,
  });
  return res.data;
}

export async function getClassGroupStudentsApi(classGroupId: string): Promise<StudentDto[]> {
  const res = await api.get<StudentDto[]>(`/class-groups/${classGroupId}/students`);
  return res.data;
}

export async function addStudentsToClassGroupApi(
  classGroupId: string,
  students: Array<{ studentId: string; name: string; email: string; gender?: string; classGroupName?: string }>
): Promise<any> {
  const res = await api.post(`/class-groups/${classGroupId}/students`, students);
  return res.data;
}

export async function updateStudentInClassApi(
  classGroupId: string,
  studentId: string,
  data: { name?: string; email?: string; gender?: string; examBanned?: boolean }
): Promise<any> {
  const res = await api.put(`/class-groups/${classGroupId}/students/${studentId}`, data);
  return res.data;
}

export async function removeStudentFromClassApi(classGroupId: string, studentId: string): Promise<any> {
  const res = await api.delete(`/class-groups/${classGroupId}/students/${studentId}`);
  return res.data;
}

export async function deleteClassGroupApi(classGroupId: string): Promise<any> {
  const res = await api.delete(`/admin/class-groups/${classGroupId}`);
  return res.data;
}

// --- COURSES & SEMESTERS ---
export async function getCoursesApi(): Promise<CourseDto[]> {
  const res = await api.get<CourseDto[]>('/courses');
  return res.data;
}

export async function createCourseApi(
  name: string,
  code: string,
  semesterId?: number,
  totalSessions: number = 15
): Promise<CourseDto> {
  const res = await api.post<CourseDto>('/courses', { name, code, semesterId, totalSessions });
  return res.data;
}

export async function getSemestersApi(): Promise<SemesterDto[]> {
  const res = await api.get<SemesterDto[]>('/semesters');
  return res.data;
}

export async function createSemesterApi(
  name: string,
  startDate?: string,
  endDate?: string
): Promise<SemesterDto> {
  const res = await api.post<SemesterDto>('/semesters', { name, startDate, endDate });
  return res.data;
}

export async function getLecturersApi(): Promise<Array<{ id: string; name: string; email: string }>> {
  try {
    const res = await api.get<Array<{ id: string; name: string; email: string }>>('/lecturers');
    if (res.data && res.data.length > 0) {
      return res.data;
    }
  } catch {}
  return [];
}

// --- SESSIONS ---
export async function getSessionsApi(): Promise<SessionResponse[]> {
  const res = await api.get<SessionResponse[]>('/sessions');
  return res.data;
}

export async function createSessionApi(data: {
  classGroupId: string;
  durationMinutes: number;
  latitude?: number;
  longitude?: number;
  maxRadiusMeters?: number;
}): Promise<SessionResponse> {
  const res = await api.post<SessionResponse>('/sessions', data);
  return res.data;
}

export async function getSessionByIdApi(id: string): Promise<SessionResponse> {
  const res = await api.get<SessionResponse>(`/sessions/${id}`);
  return res.data;
}

export async function closeSessionApi(id: string): Promise<SessionResponse> {
  const res = await api.put<SessionResponse>(`/sessions/${id}/close`);
  return res.data;
}

// --- ATTENDANCE ---
export async function submitAttendanceApi(payload: { qrToken: string }): Promise<AttendanceResponse> {
  const res = await api.post<AttendanceResponse>('/attendance', payload);
  return res.data;
}

export async function getSessionAttendanceApi(sessionId: string): Promise<AttendanceResponse[]> {
  const res = await api.get<AttendanceResponse[]>(`/sessions/${sessionId}/attendance`);
  return res.data;
}

export async function getMyAttendanceApi(): Promise<AttendanceResponse[]> {
  const res = await api.get<AttendanceResponse[]>('/attendance/my');
  return res.data;
}

export async function updateAttendanceStatusApi(
  sessionId: string,
  studentId: string,
  verificationStatus: string,
  note?: string
): Promise<AttendanceResponse> {
  const res = await api.put<AttendanceResponse>(`/sessions/${sessionId}/attendance/${studentId}`, {
    verificationStatus,
    note,
  });
  return res.data;
}

// --- SCORES ---
export async function getClassScoresApi(classGroupId: string): Promise<StudentScoreSummary[]> {
  const res = await api.get<StudentScoreSummary[]>(`/scores/class-group/${classGroupId}`);
  return res.data;
}

export async function getScoreConfigApi(classGroupId: string): Promise<ScoreConfig> {
  const res = await api.get<ScoreConfig>(`/scores/config/${classGroupId}`);
  return res.data;
}

export async function saveScoreConfigApi(config: ScoreConfig): Promise<ScoreConfig> {
  const res = await api.post<ScoreConfig>('/scores/config', config);
  return res.data;
}

export async function getStudentScoresApi(studentId: string): Promise<StudentScoreSummary[]> {
  const res = await api.get<StudentScoreSummary[]>(`/scores/student/${studentId}`);
  return res.data;
}

export async function calculateClassScoresApi(classGroupId: string): Promise<ClassScoreStatistics> {
  const res = await api.post<ClassScoreStatistics>(`/scores/calculate/${classGroupId}`);
  return res.data;
}

export async function updateStudentScoreApi(
  scoreId: string,
  data: Partial<AttendanceScore>
): Promise<AttendanceScore> {
  const res = await api.put<AttendanceScore>(`/scores/${scoreId}`, data);
  return res.data;
}

// --- REPORTS ---
export async function getClassGroupReportApi(classGroupId: string): Promise<ReportResponse> {
  const res = await api.get<ReportResponse>(`/reports/class-group/${classGroupId}`);
  return res.data;
}

export async function getSessionReportApi(sessionId: string): Promise<ReportResponse> {
  const res = await api.get<ReportResponse>(`/reports/session/${sessionId}`);
  return res.data;
}

export async function getStudentReportApi(studentId: string): Promise<ReportResponse> {
  const res = await api.get<ReportResponse>(`/reports/student/${studentId}`);
  return res.data;
}

// ==========================================
// 3. DASHBOARDS AGGREGATION (REAL BACKEND DATA)
// ==========================================

export async function getStudentDashboardApi() {
  const [enrolledClasses, myAttendanceRecords, allSessions] = await Promise.all([
    getClassGroupsApi().catch(() => []),
    getMyAttendanceApi().catch(() => []),
    getSessionsApi().catch(() => []),
  ]);

  const classDetails = enrolledClasses.map((cg) => {
    const classSessions = allSessions.filter((s) => s.classGroupId === cg.id);
    const myClassRecords = myAttendanceRecords.filter((rec) =>
      classSessions.some((s) => s.id === rec.sessionId)
    );

    const attendedCount = myClassRecords.filter(
      (r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'EXCUSED'
    ).length;

    const totalSessions = classSessions.length > 0 ? classSessions.length : (cg.totalSessions || 15);
    const missedCount = Math.max(0, classSessions.length - attendedCount);
    const attendancePercent =
      classSessions.length > 0 ? Math.round((attendedCount / classSessions.length) * 100) : 100;

    let riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED' = 'SAFE';
    if (cg.examBanned) {
      riskStatus = 'EXAM_BANNED';
    } else if (attendancePercent < 75) {
      riskStatus = 'ELIGIBLE_BAN';
    } else if (attendancePercent < 85) {
      riskStatus = 'WARNING';
    }

    return {
      classGroup: cg,
      sessions: classSessions,
      myRecords: myClassRecords,
      scoreConfig: {
        classGroupId: cg.id,
        enabled: true,
        defaultScore: 10,
        absentExcusedPenalty: 2,
        absentUnexcusedPenalty: 5,
        bonusScore: 0,
      },
      totalSessions,
      attendedCount,
      missedCount,
      attendancePercent,
      riskStatus,
    };
  });

  const totalAttended = myAttendanceRecords.filter(
    (r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'EXCUSED'
  ).length;

  const totalSessionsSum = classDetails.reduce((sum, c) => sum + c.sessions.length, 0);
  const overallPercent =
    totalSessionsSum > 0 ? Math.round((totalAttended / totalSessionsSum) * 100) : 100;

  const warningCount = classDetails.filter(
    (c) => c.riskStatus === 'WARNING' || c.riskStatus === 'ELIGIBLE_BAN' || c.riskStatus === 'EXAM_BANNED'
  ).length;

  return {
    classDetails,
    totalAttended,
    totalMissed: Math.max(0, totalSessionsSum - totalAttended),
    overallPercent,
    warningCount,
    recentRecords: myAttendanceRecords.slice(0, 5),
  };
}

export async function getLecturerDashboardApi() {
  const [sessions, classGroups] = await Promise.all([
    getSessionsApi().catch(() => []),
    getClassGroupsApi().catch(() => []),
  ]);

  const activeSessions = sessions.filter((s) => s.status === 'ACTIVE');
  const todayStr = new Date().toISOString().split('T')[0];
  const todaySessions = sessions.filter(
    (s) => s.startedAt && s.startedAt.startsWith(todayStr)
  );

  const totalCheckIns = sessions.reduce((acc, s) => acc + (s.attendanceCount || 0), 0);
  const totalStudents = classGroups.reduce((acc, cg) => acc + (cg.totalSessions || 45), 0);

  return {
    sessions,
    classGroups,
    activeSessions,
    todaySessions,
    stats: {
      activeSessionsCount: activeSessions.length,
      totalClassesCount: classGroups.length,
      todaySessionsCount: todaySessions.length,
      totalCheckIns,
      totalStudentsEnrolled: totalStudents,
    },
  };
}

export async function getAdminDashboardApi() {
  const [users, classGroups, sessions] = await Promise.all([
    getUsersApi().catch(() => []),
    getClassGroupsApi().catch(() => []),
    getSessionsApi().catch(() => []),
  ]);

  const studentCount = users.filter((u) => u.role === 'STUDENT').length;
  const lecturerCount = users.filter((u) => u.role === 'LECTURER').length;
  const activeSessions = sessions.filter((s) => s.status === 'ACTIVE');
  const totalCheckIns = sessions.reduce((sum, s) => sum + (s.attendanceCount || 0), 0);

  return {
    totalUsers: users.length,
    totalClasses: classGroups.length,
    totalSessions: sessions.length,
    totalCheckIns,
    studentCount,
    lecturerCount,
    activeSessionsCount: activeSessions.length,
  };
}

// ==========================================
// 4. OBJECT EXPORT
// ==========================================

export const apiService = {
  // Auth
  login: loginApi,
  getCurrentUser: getCurrentUserApi,
  changePassword: changePasswordApi,

  // Users
  getUsers: getUsersApi,
  createUser: createUserApi,
  updateUser: updateUserApi,
  deleteUser: deleteUserApi,
  toggleUserStatus: toggleUserStatusApi,

  // Classes
  getClassGroups: getClassGroupsApi,
  createClassGroup: createClassGroupApi,
  getClassGroupStudents: getClassGroupStudentsApi,
  addStudentsToClassGroup: addStudentsToClassGroupApi,
  updateStudentInClass: updateStudentInClassApi,
  removeStudentFromClass: removeStudentFromClassApi,
  deleteClassGroup: deleteClassGroupApi,

  // Courses & Semesters
  getCourses: getCoursesApi,
  createCourse: createCourseApi,
  getSemesters: getSemestersApi,
  createSemester: createSemesterApi,
  getLecturers: getLecturersApi,

  // Sessions
  getSessions: getSessionsApi,
  createSession: createSessionApi,
  getSessionById: getSessionByIdApi,
  closeSession: closeSessionApi,

  // Attendance
  submitAttendance: submitAttendanceApi,
  getSessionAttendance: getSessionAttendanceApi,
  getMyAttendance: getMyAttendanceApi,
  updateAttendanceStatus: updateAttendanceStatusApi,

  // Scores
  getClassScores: getClassScoresApi,
  getScoreConfig: getScoreConfigApi,
  saveScoreConfig: saveScoreConfigApi,
  getStudentScores: getStudentScoresApi,
  calculateClassScores: calculateClassScoresApi,
  updateStudentScore: updateStudentScoreApi,

  // Reports
  getClassGroupReport: getClassGroupReportApi,
  getSessionReport: getSessionReportApi,
  getStudentReport: getStudentReportApi,

  // Dashboards
  getStudentDashboard: getStudentDashboardApi,
  getLecturerDashboard: getLecturerDashboardApi,
  getAdminDashboard: getAdminDashboardApi,
};

export default api;
