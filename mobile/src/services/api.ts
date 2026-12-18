import axios, { AxiosInstance } from 'axios';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, STORAGE_KEYS } from '@/utils/constants';
import {
  LoginRequest,
  LoginResponse,
  UserInfo,
  UserData,
  DepartmentDto,
  ClassGroupDto,
  StudentDto,
  CourseDto,
  CourseLessonDto,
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
let refreshPromise: Promise<string> | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let tokenRefreshedHandler: ((newToken: string) => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

export function setTokenRefreshedHandler(handler: ((newToken: string) => void) | null) {
  tokenRefreshedHandler = handler;
}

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

async function clearStoredAuthSession() {
  clearApiToken();
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN),
      SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN),
      AsyncStorage.removeItem(STORAGE_KEYS.USER_INFO),
    ]);
  } catch {}
  sessionExpiredHandler?.();
}

// Response interceptor: auto refresh 30m Access Token using 7d Refresh Token on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as any;
    const reqUrl = String(originalRequest?.url || '');

    if (error.response?.status === 401) {
      if (reqUrl.includes('/auth/login')) {
        return Promise.reject(error);
      }

      if (!originalRequest || originalRequest._retry || reqUrl.includes('/auth/refresh') || reqUrl.includes('/auth/logout')) {
        await clearStoredAuthSession();
        return Promise.reject(error);
      }

      let storedRefreshToken: string | null = null;
      try {
        storedRefreshToken = await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
      } catch {}

      if (!storedRefreshToken) {
        await clearStoredAuthSession();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = axios
          .post<LoginResponse>(
            `${API_BASE_URL}/auth/refresh`,
            { refreshToken: storedRefreshToken },
            {
              headers: { 'Content-Type': 'application/json' },
              timeout: 15000,
            }
          )
          .then(async (res) => {
            const data = res.data;
            setApiToken(data.accessToken);
            const writes: Promise<void>[] = [
              SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken),
            ];
            if (data.refreshToken) {
              writes.push(SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken));
            }
            await Promise.all(writes);
            tokenRefreshedHandler?.(data.accessToken);
            return data.accessToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      try {
        const newAccessToken = await refreshPromise;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        await clearStoredAuthSession();
        return Promise.reject(refreshError);
      }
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

export async function logoutApi(refreshToken?: string | null): Promise<void> {
  await api.post('/auth/logout', refreshToken ? { refreshToken } : {});
}

export async function getCurrentUserApi(): Promise<UserInfo> {
  const res = await api.get<UserInfo>('/users/me');
  return res.data;
}

export async function updateCurrentUserProfileApi(data: {
  name?: string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupId?: string | null;
  departmentId?: string | null;
}): Promise<UserInfo> {
  const res = await api.put<UserInfo>('/users/me', data);
  return res.data;
}

export interface NominalClassItem {
  id: string;
  name: string;
  departmentId?: string;
  departmentName?: string;
}

export async function getNominalClassesApi(): Promise<NominalClassItem[]> {
  const res = await api.get<NominalClassItem[]>('/nominal-classes');
  return res.data;
}

export async function getDepartmentsApi(): Promise<DepartmentDto[]> {
  const res = await api.get<DepartmentDto[]>('/departments');
  return Array.isArray(res.data) ? res.data : [];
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
  return Array.isArray(res.data) ? res.data : [];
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
  students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>
): Promise<any> {
  const res = await api.post(`/class-groups/${classGroupId}/students`, students);
  return res.data;
}

export async function checkStudentsExistenceApi(
  students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>
): Promise<{
  total: number;
  existing: any[];
  nonExistent: any[];
}> {
  const res = await api.post('/students/check-existence', students);
  return res.data;
}

export async function registerStudentsBatchApi(
  students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>
): Promise<{
  importedCount: number;
  enrolledCount: number;
  message: string;
}> {
  const res = await api.post('/students/register-batch', students);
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

export async function getMyScheduleApi(params?: {
  from?: string;
  to?: string;
  courseId?: string;
}): Promise<CourseLessonDto[]> {
  const res = await api.get<CourseLessonDto[]>('/schedule', { params });
  return Array.isArray(res.data) ? res.data : [];
}

export async function getCourseLessonsApi(courseId: string): Promise<CourseLessonDto[]> {
  const res = await api.get<CourseLessonDto[]>(`/courses/${courseId}/lessons`);
  return Array.isArray(res.data) ? res.data : [];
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

export async function reopenSessionApi(
  id: string,
  durationMinutes: number = 15,
  latitude?: number,
  longitude?: number,
  maxRadiusMeters?: number
): Promise<SessionResponse> {
  const payload: {
    durationMinutes: number;
    latitude?: number;
    longitude?: number;
    maxRadiusMeters?: number;
  } = { durationMinutes };
  if (latitude !== undefined && longitude !== undefined) {
    payload.latitude = latitude;
    payload.longitude = longitude;
  }
  if (maxRadiusMeters !== undefined) {
    payload.maxRadiusMeters = maxRadiusMeters;
  }
  const res = await api.put<SessionResponse>(`/sessions/${id}/reopen`, payload);
  return res.data;
}

export async function getSessionsByClassGroupApi(classGroupId: string): Promise<SessionResponse[]> {
  const res = await api.get<SessionResponse[]>(`/sessions/class-group/${classGroupId}`);
  return res.data;
}

/**
 * Generates a 6-digit numeric PIN from a session QR token.
 * Matches backend com.example.attendance.service.SessionService.generatePinFromToken.
 */
export function generatePinFromToken(token?: string): string {
  if (!token) return '000000';
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) % 1000000;
  }
  return hash.toString().padStart(6, '0');
}

// --- ATTENDANCE ---
export async function submitAttendanceApi(payload: {
  qrToken: string;
  latitude?: number;
  longitude?: number;
  deviceId?: string;
}): Promise<AttendanceResponse> {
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
  const res = await api.get<StudentScoreSummary[]>(`/classes/${classGroupId}/scores`);
  return res.data;
}

export async function getScoreConfigApi(classGroupId: string): Promise<ScoreConfig> {
  const res = await api.get<ScoreConfig>(`/classes/${classGroupId}/score-config`);
  return res.data;
}

export async function saveScoreConfigApi(
  classGroupIdOrConfig: string | ScoreConfig,
  maybeConfig?: Partial<ScoreConfig>
): Promise<ScoreConfig> {
  let classGroupId: string;
  let config: Partial<ScoreConfig>;

  if (typeof classGroupIdOrConfig === 'string') {
    classGroupId = classGroupIdOrConfig;
    config = maybeConfig || {};
  } else {
    classGroupId = classGroupIdOrConfig.classGroupId;
    config = classGroupIdOrConfig;
  }

  const res = await api.put<ScoreConfig>(`/classes/${classGroupId}/score-config`, config);
  return res.data;
}

export async function getStudentScoresApi(studentId?: string): Promise<StudentScoreSummary[]> {
  const res = await api.get<StudentScoreSummary[]>('/scores/my');
  return res.data;
}

export async function getMyScoreInClassApi(classGroupId: string): Promise<StudentScoreSummary> {
  const res = await api.get<StudentScoreSummary>(`/scores/my/${classGroupId}`);
  return res.data;
}

export async function getMyAllScoresApi(): Promise<StudentScoreSummary[]> {
  const res = await api.get<StudentScoreSummary[]>('/scores/my');
  return res.data;
}

export async function calculateClassScoresApi(classGroupId: string): Promise<void> {
  await api.post(`/classes/${classGroupId}/scores/calculate`);
}


export async function getClassStatisticsApi(classGroupId: string): Promise<ClassScoreStatistics> {
  const res = await api.get<ClassScoreStatistics>(`/classes/${classGroupId}/scores/statistics`);
  return res.data;
}

export async function updateStudentScoreApi(
  scoreId: string,
  data: Partial<AttendanceScore>
): Promise<AttendanceScore> {
  const res = await api.put<AttendanceScore>(`/scores/${scoreId}`, data);
  return res.data;
}

export async function adjustStudentScoreApi(
  sessionId: string,
  studentId: string,
  data: { newScore: number; reason: string }
): Promise<AttendanceScore> {
  const res = await api.put<AttendanceScore>(
    `/sessions/${sessionId}/scores/${studentId}`,
    { score: data.newScore, reason: data.reason }
  );
  return res.data;
}

// --- REPORTS ---
export async function getAttendanceReportsApi(): Promise<ReportResponse[]> {
  const res = await api.get<ReportResponse[]>('/reports/attendance');
  return res.data;
}

export async function getClassGroupReportApi(classGroupId: string): Promise<ReportResponse> {
  const res = await api.get<ReportResponse>(`/reports/attendance/${classGroupId}`);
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

export interface StudentScoreItemView {
  classGroup: ClassGroupDto;
  config: ScoreConfig;
  scoreSummary?: StudentScoreSummary;
  attendancePercent: number; // % điểm danh = số lần điểm danh thành công / số phiên đã tạo của lớp
  attendedSessions: number;  // số lần điểm danh thành công
  createdSessions: number;   // số phiên điểm danh đã tạo của lớp
  totalSessions: number;     // tổng số tiết học của môn học (mặc định 15)
  missedSessions: number;    // số buổi vắng
  safetyPercent: number;     // % an toàn = (tổng số tiết môn - số buổi vắng) / tổng số tiết môn * 100%
  isEligible: boolean;       // đủ điều kiện dự thi: !examBanned && safetyPercent >= 80
  riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED';
  scoreDisplay?: number | null;      // thang 10, null nếu lớp chưa bật tính điểm chuyên cần
}

export async function getStudentScoresViewApi(): Promise<StudentScoreItemView[]> {
  const [classes, myAttendance] = await Promise.all([
    getClassGroupsApi().catch(() => []),
    getMyAttendanceApi().catch(() => []),
  ]);

  const items: StudentScoreItemView[] = [];

  for (const cls of classes) {
    const classSessions = await getSessionsByClassGroupApi(cls.id).catch(() => []);
    const sessionIds = new Set(classSessions.map((s) => String(s.id)));
    const classRecords = myAttendance.filter((r) => sessionIds.has(String(r.sessionId)));

    const attended = classRecords.filter(
      (r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'EXCUSED' || r.verificationStatus === 'LATE'
    ).length;

    // Số phiên đã tạo của lớp
    const createdSessions = classSessions.length;
    // Tổng số tiết/buổi của môn học (mặc định 15)
    const courseTotalSessions = cls.totalSessions || 15;

    // % Điểm danh = số lần đã điểm danh thành công / số phiên điểm danh đã tạo của lớp
    const attendancePercent =
      createdSessions > 0 ? Math.round((attended / createdSessions) * 100) : 100;

    // Số buổi vắng = số phiên đã tạo - số lần điểm danh thành công
    const missedSessions = Math.max(0, createdSessions - attended);

    // % An toàn = (tổng số tiết môn - số buổi vắng) / tổng số tiết môn * 100%
    const safetyPercent = Math.max(
      0,
      Math.min(
        100,
        Math.round(((courseTotalSessions - missedSessions) / courseTotalSessions) * 100)
      )
    );

    // Quy định cấm thi IUH:
    // Dưới 85%: nguy cơ cấm thi
    // Dưới 80%: đủ điều kiện cấm thi
    let riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED' = 'SAFE';
    if (cls.examBanned === true) {
      riskStatus = 'EXAM_BANNED';
    } else if (safetyPercent < 80) {
      riskStatus = 'ELIGIBLE_BAN';
    } else if (safetyPercent < 85) {
      riskStatus = 'WARNING';
    } else {
      riskStatus = 'SAFE';
    }

    const isEligible = !cls.examBanned && safetyPercent >= 80;

    let config: ScoreConfig = {
      classGroupId: cls.id,
      enabled: false,
      defaultScore: 10,
      absentPenalty: 1.0,
      latePenalty: 0.5,
    };
    let scoreSummary: StudentScoreSummary | undefined = undefined;

    try {
      config = await getScoreConfigApi(cls.id);
      if (config.enabled) {
        scoreSummary = await getMyScoreInClassApi(cls.id);
        if (scoreSummary?.sessionScores) {
          scoreSummary.sessionScores = [...scoreSummary.sessionScores].sort((a, b) => {
            if (a.sessionNumber != null && b.sessionNumber != null) {
              return a.sessionNumber - b.sessionNumber;
            }
            if (a.sessionStartedAt && b.sessionStartedAt) {
              return new Date(a.sessionStartedAt).getTime() - new Date(b.sessionStartedAt).getTime();
            }
            return 0;
          });
        }
      }
    } catch {}

    // Tính điểm hiển thị thang 10:
    let scoreDisplay: number | null = null;
    if (config.enabled) {
      if (scoreSummary && (typeof scoreSummary.totalScore === 'number' || typeof scoreSummary.averageScore === 'number')) {
        scoreDisplay = scoreSummary.totalScore ?? scoreSummary.averageScore;
      } else {
        scoreDisplay = config.defaultScore ?? 10.0;
      }
    }

    items.push({
      classGroup: cls,
      config,
      scoreSummary,
      attendancePercent,
      attendedSessions: attended,
      createdSessions,
      totalSessions: courseTotalSessions,
      missedSessions,
      safetyPercent,
      isEligible,
      riskStatus,
      scoreDisplay,
    });
  }

  return items;
}

export async function getStudentDashboardApi() {
  const [enrolledClasses, myAttendanceRecords, scheduleLessons] = await Promise.all([
    getClassGroupsApi().catch(() => []),
    getMyAttendanceApi().catch(() => []),
    getMyScheduleApi().catch(() => []),
  ]);

  const classDetails = await Promise.all(
    enrolledClasses.map(async (cg) => {
      const classSessions = await getSessionsByClassGroupApi(cg.id).catch(() => []);
      const sessionIds = new Set(classSessions.map((s) => String(s.id)));
      const myClassRecords = myAttendanceRecords.filter((rec) =>
        sessionIds.has(String(rec.sessionId))
      );

      const attendedCount = myClassRecords.filter(
        (r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'EXCUSED' || r.verificationStatus === 'LATE'
      ).length;

      const createdSessions = classSessions.length;
      const courseTotalSessions = cg.totalSessions || 15;

      // % Điểm danh = số lần đã điểm danh thành công / số phiên điểm danh đã tạo của lớp
      const attendancePercent =
        createdSessions > 0 ? Math.round((attendedCount / createdSessions) * 100) : 100;

      // Số buổi vắng = số phiên đã tạo - số lần điểm danh thành công
      const missedCount = Math.max(0, createdSessions - attendedCount);

      // % An toàn = (tổng số tiết môn - số buổi vắng) / tổng số tiết môn * 100%
      const safetyPercent = Math.max(
        0,
        Math.min(
          100,
          Math.round(((courseTotalSessions - missedCount) / courseTotalSessions) * 100)
        )
      );

      let riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED' = 'SAFE';
      if (cg.examBanned === true) {
        riskStatus = 'EXAM_BANNED';
      } else if (safetyPercent < 80) {
        riskStatus = 'ELIGIBLE_BAN';
      } else if (safetyPercent < 85) {
        riskStatus = 'WARNING';
      } else {
        riskStatus = 'SAFE';
      }

      return {
        classGroup: cg,
        sessions: classSessions,
        myRecords: myClassRecords,
        scoreConfig: {
          classGroupId: cg.id,
          enabled: false,
          defaultScore: 10,
          absentPenalty: 1.0,
          latePenalty: 0.5,
        },
        totalSessions: createdSessions,
        courseTotalSessions,
        attendedCount,
        missedCount,
        attendancePercent,
        safetyPercent,
        riskStatus,
      };
    })
  );

  const totalAttended = myAttendanceRecords.filter(
    (r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'EXCUSED' || r.verificationStatus === 'LATE'
  ).length;

  const totalCreatedSessionsSum = classDetails.reduce((sum, c) => sum + c.totalSessions, 0);
  const totalMissed = classDetails.reduce((sum, c) => sum + c.missedCount, 0);

  const overallPercent =
    totalCreatedSessionsSum > 0 ? Math.round((totalAttended / totalCreatedSessionsSum) * 100) : 100;

  const warningCount = classDetails.filter(
    (c) => c.riskStatus === 'WARNING' || c.riskStatus === 'ELIGIBLE_BAN' || c.riskStatus === 'EXAM_BANNED'
  ).length;

  return {
    classDetails,
    scheduleLessons,
    totalAttended,
    totalMissed,
    overallPercent,
    warningCount,
    recentRecords: myAttendanceRecords.slice(0, 5),
  };
}

export async function getLecturerDashboardApi() {
  const [sessions, classGroups, scheduleLessons] = await Promise.all([
    getSessionsApi().catch(() => []),
    getClassGroupsApi().catch(() => []),
    getMyScheduleApi().catch(() => []),
  ]);

  // Fetch actual enrolled students for each class group to get true enrolled count
  const classGroupsWithStudents = await Promise.all(
    classGroups.map(async (cg) => {
      try {
        const students = await getClassGroupStudentsApi(cg.id);
        return {
          ...cg,
          studentCount: students.length,
          students,
        };
      } catch {
        return {
          ...cg,
          studentCount: 0,
          students: [],
        };
      }
    })
  );

  const sortedSessions = [...sessions].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );

  const activeSessions = sortedSessions.filter((s) => s.status === 'ACTIVE');
  const todayStr = new Date().toISOString().split('T')[0];
  const todaySessions = sortedSessions.filter(
    (s) => s.startedAt && s.startedAt.startsWith(todayStr)
  );

  const totalCheckIns = sortedSessions.reduce((acc, s) => acc + (s.attendanceCount || 0), 0);
  const totalStudents = classGroupsWithStudents.reduce(
    (acc, cg) => acc + (cg.studentCount || 0),
    0
  );

  return {
    sessions: sortedSessions,
    classGroups: classGroupsWithStudents,
    activeSessions,
    todaySessions,
    scheduleLessons,
    totalStudents,
    totalClasses: classGroups.length,
    recentSessions: sortedSessions.slice(0, 5),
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

export interface EditableImportUserRow {
  studentCode: string;
  name: string;
  email: string;
  password: string;
  role: 'STUDENT' | 'LECTURER' | 'ADMIN' | string;
  gender: 'Nam' | 'Nữ' | string;
  phone: string;
  dob: string;
  classGroupId: string;
  departmentId: string;
}

export interface BulkImportUsersResponse {
  importedCount: number;
  failedCount: number;
  totalRows: number;
  errors: string[];
  message: string;
}

export async function previewUsersExcelApi(file: {
  uri: string;
  name: string;
  mimeType?: string;
}): Promise<{ rows: EditableImportUserRow[]; totalRows: number }> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name || 'users.xlsx',
    type:
      file.mimeType ||
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  } as any);

  const res = await api.post<{ rows: EditableImportUserRow[]; totalRows: number }>(
    '/admin/users/import-excel/preview',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    }
  );
  return res.data;
}

export async function importUsersBatchApi(
  rows: EditableImportUserRow[]
): Promise<BulkImportUsersResponse> {
  const res = await api.post<BulkImportUsersResponse>('/admin/users/import-batch', rows, {
    timeout: 60000,
  });
  return res.data;
}

export async function downloadUsersImportTemplateApi(): Promise<ArrayBuffer> {
  const res = await api.get<ArrayBuffer>('/admin/users/import-template', {
    responseType: 'arraybuffer',
  });
  return res.data;
}

export async function downloadClassListTemplateApi(): Promise<ArrayBuffer> {
  const res = await api.get<ArrayBuffer>('/admin/class-groups/import-template', {
    responseType: 'arraybuffer',
  });
  return res.data;
}

export async function downloadScheduleTemplateApi(
  totalSessions: number = 10,
  totalPeriods: number = 30,
  semesterStartDate?: string
): Promise<ArrayBuffer> {
  const params: Record<string, string | number> = { totalSessions, totalPeriods };
  if (semesterStartDate) {
    params.semesterStartDate = semesterStartDate;
  }
  const res = await api.get<ArrayBuffer>('/admin/schedules/import-template', {
    params,
    responseType: 'arraybuffer',
  });
  return res.data;
}

export async function importUsersExcelApi(file: {
  uri: string;
  name: string;
  mimeType?: string;
}): Promise<BulkImportUsersResponse> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name || 'users.xlsx',
    type:
      file.mimeType ||
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  } as any);

  const res = await api.post<BulkImportUsersResponse>('/admin/users/import-excel', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return res.data;
}

export const apiService = {
  // Auth
  login: loginApi,
  getCurrentUser: getCurrentUserApi,
  updateCurrentUserProfile: updateCurrentUserProfileApi,
  getNominalClasses: getNominalClassesApi,
  getDepartments: getDepartmentsApi,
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
  checkStudentsExistence: checkStudentsExistenceApi,
  registerStudentsBatch: registerStudentsBatchApi,
  updateStudentInClass: updateStudentInClassApi,
  removeStudentFromClass: removeStudentFromClassApi,
  deleteClassGroup: deleteClassGroupApi,

  // Courses & Semesters
  getCourses: getCoursesApi,
  createCourse: createCourseApi,
  getMySchedule: getMyScheduleApi,
  getCourseLessons: getCourseLessonsApi,
  getSemesters: getSemestersApi,
  createSemester: createSemesterApi,
  getLecturers: getLecturersApi,

  // Sessions
  getSessions: getSessionsApi,
  getSessionsByClassGroup: getSessionsByClassGroupApi,
  createSession: createSessionApi,
  getSessionById: getSessionByIdApi,
  closeSession: closeSessionApi,
  reopenSession: reopenSessionApi,
  generatePinFromToken: generatePinFromToken,

  // Attendance
  submitAttendance: submitAttendanceApi,
  getSessionAttendance: getSessionAttendanceApi,
  getMyAttendance: getMyAttendanceApi,
  updateAttendanceStatus: updateAttendanceStatusApi,

  // Scores
  getClassScores: getClassScoresApi,
  getScoreConfig: getScoreConfigApi,
  saveScoreConfig: saveScoreConfigApi,
  getMyScoreInClass: getMyScoreInClassApi,
  getMyAllScores: getMyAllScoresApi,
  getStudentScores: getStudentScoresApi,
  getStudentScoresView: getStudentScoresViewApi,
  calculateClassScores: calculateClassScoresApi,
  adjustStudentScore: adjustStudentScoreApi,
  getClassStatistics: getClassStatisticsApi,
  updateStudentScore: updateStudentScoreApi,

  // Reports
  getAttendanceReports: getAttendanceReportsApi,
  getClassGroupReport: getClassGroupReportApi,
  getSessionReport: getSessionReportApi,
  getStudentReport: getStudentReportApi,

  // Dashboards
  getStudentDashboard: getStudentDashboardApi,
  getLecturerDashboard: getLecturerDashboardApi,
  getAdminDashboard: getAdminDashboardApi,

  // Admin bulk users & dynamic Excel templates
  downloadUsersImportTemplate: downloadUsersImportTemplateApi,
  downloadClassListTemplate: downloadClassListTemplateApi,
  downloadScheduleTemplate: downloadScheduleTemplateApi,
  previewUsersExcel: previewUsersExcelApi,
  importUsersBatch: importUsersBatchApi,
  importUsersExcel: importUsersExcelApi,
};

export default api;
