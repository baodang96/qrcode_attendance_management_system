import api from './api';

export interface ClassGroupDto {
  id: string;
  name: string;
  courseName: string;
  courseCode: string;
  subjectName?: string;
  subjectCode?: string;
  departmentName?: string;
  lecturerName: string;
  semester?: string;
  examBanned?: boolean;
  totalSessions?: number;
  totalPeriods?: number;
  isActive?: boolean;
}

export interface StudyPeriodDto {
  periodNumber: number;
  shift: string;
  startTime: string;
  endTime: string;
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

export interface CurrentLessonStatusDto {
  courseId: number;
  courseName: string;
  serverTime: string;
  inLessonTime: boolean;
  canCreateQr: boolean;
  hasSession: boolean;
  sessionId?: string;
  sessionStatus?: string;
  canReopen?: boolean;
  hasReopened?: boolean;
  currentLesson?: CourseLessonDto | null;
  nextLesson?: CourseLessonDto | null;
  message: string;
}

export interface DepartmentDto {
  id: string;
  code: string;
  name: string;
}

export interface SubjectDto {
  id: string;
  code: string;
  name: string;
  credits: number;
  departmentId: string;
  departmentName: string;
  departmentCode: string;
}

export interface NominalClassDto {
  id: string;
  name: string;
  departmentId?: string;
  departmentName?: string;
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
  phone?: string;
  dob?: string;
  enrolledAt?: string;
  classGroupId?: string;
  classGroupName?: string;
  examBanned?: boolean;
  attendedCount?: number;
  totalSessions?: number;
}

export const classService = {
  async getDepartments(): Promise<DepartmentDto[]> {
    const res = await api.get<DepartmentDto[]>('/departments');
    return res.data;
  },

  async createDepartment(code: string, name: string): Promise<DepartmentDto> {
    const res = await api.post<DepartmentDto>('/departments', { code, name });
    return res.data;
  },

  async getSubjects(departmentId?: string): Promise<SubjectDto[]> {
    const params = departmentId ? { departmentId } : {};
    const res = await api.get<SubjectDto[]>('/subjects', { params });
    return res.data;
  },

  async createSubject(code: string, name: string, departmentId: string, credits: number = 3): Promise<SubjectDto> {
    const res = await api.post<SubjectDto>('/subjects', { code, name, departmentId, credits });
    return res.data;
  },

  async getNominalClasses(): Promise<NominalClassDto[]> {
    const res = await api.get<NominalClassDto[]>('/nominal-classes');
    return res.data;
  },

  async createNominalClass(name: string, departmentId?: string): Promise<NominalClassDto> {
    const res = await api.post<NominalClassDto>('/nominal-classes', { name, departmentId });
    return res.data;
  },

  async getSemesters(includeFuture: boolean = false): Promise<SemesterDto[]> {
    const res = await api.get<SemesterDto[]>('/semesters', {
      params: { includeFuture }
    });
    return res.data;
  },

  async createSemester(name: string, startDate?: string, endDate?: string): Promise<SemesterDto> {
    const res = await api.post<SemesterDto>('/semesters', { name, startDate, endDate });
    return res.data;
  },

  async getClassGroups(includeFuture: boolean = true): Promise<ClassGroupDto[]> {
    const res = await api.get<ClassGroupDto[]>(`/class-groups?includeFuture=${includeFuture}`);
    return res.data;
  },

  async getCourses(includeFuture: boolean = true): Promise<CourseDto[]> {
    const res = await api.get<CourseDto[]>(`/courses?includeFuture=${includeFuture}`);
    return res.data;
  },

  async createCourse(name: string, code: string, semesterId?: number, totalSessions: number = 15): Promise<CourseDto> {
    const res = await api.post<CourseDto>('/courses', { name, code, semesterId, totalSessions });
    return res.data;
  },

  async getLecturers(): Promise<Array<{ id: string; name: string; email: string }>> {
    try {
      const res = await api.get<Array<{ id: string; name: string; email: string }>>('/lecturers');
      if (res.data && res.data.length > 0) {
        return res.data;
      }
    } catch (e) {
      console.warn('Backend lecturers endpoint unavailable, using system defaults', e);
    }
    return [
      { id: 'usr-lec1-uuid-0000-000000000000', name: 'TS. Nguyễn Văn A', email: 'lecturer@attendance.com' },
      { id: 'usr-lec2-uuid-0000-000000000000', name: 'ThS. Trần Thị Mai', email: 'lecturer2@attendance.com' },
      { id: 'usr-admin-uuid-0000-000000000000', name: 'Admin System', email: 'admin@attendance.com' },
    ];
  },

  async createClassGroup(name: string, courseId?: string, lecturerId?: string): Promise<ClassGroupDto> {
    const res = await api.post<ClassGroupDto>('/admin/class-groups', {
      name,
      courseId,
      lecturerId,
    });
    return res.data;
  },

  async createCourseSection(data: {
    name: string;
    subjectId: string;
    semesterId?: number;
    lecturerId?: string;
    totalSessions?: number;
    totalPeriods?: number;
    lessons?: Array<{ lessonDate: string; startPeriod: number; numPeriods: number }>;
  }): Promise<ClassGroupDto> {
    const res = await api.post<ClassGroupDto>('/admin/class-groups', data);
    return res.data;
  },

  async getStudyPeriods(): Promise<StudyPeriodDto[]> {
    const res = await api.get<StudyPeriodDto[]>('/study-periods');
    return res.data;
  },

  async getCourseLessons(courseId: string): Promise<CourseLessonDto[]> {
    const res = await api.get<CourseLessonDto[]>(`/courses/${courseId}/lessons`);
    return res.data;
  },

  async getMySchedule(params?: { from?: string; to?: string; courseId?: string }): Promise<CourseLessonDto[]> {
    const res = await api.get<CourseLessonDto[]>('/schedule', { params });
    return res.data;
  },

  async getCurrentLessonStatus(courseId: string): Promise<CurrentLessonStatusDto> {
    const res = await api.get<CurrentLessonStatusDto>(`/courses/${courseId}/current-lesson`);
    return res.data;
  },

  async updateCourseLesson(
    courseId: string,
    lessonId: number,
    data: { lessonDate: string; startPeriod: number }
  ): Promise<CourseLessonDto[]> {
    const res = await api.put<CourseLessonDto[]>(`/admin/courses/${courseId}/lessons/${lessonId}`, data);
    return res.data;
  },

  async getClassGroupStudents(classGroupId: string): Promise<StudentDto[]> {
    const res = await api.get<StudentDto[]>(`/class-groups/${classGroupId}/students`);
    return res.data;
  },

  async checkStudentsExistence(students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>): Promise<{
    total: number;
    existing: any[];
    nonExistent: any[];
  }> {
    const res = await api.post('/students/check-existence', students);
    return res.data;
  },

  async registerStudentsBatch(students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>): Promise<{
    importedCount: number;
    enrolledCount: number;
    message: string;
  }> {
    const res = await api.post('/students/register-batch', students);
    return res.data;
  },

  async addStudentsToClassGroup(
    classGroupId: string,
    students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>
  ) {
    const res = await api.post(`/class-groups/${classGroupId}/students`, students);
    return res.data;
  },

  async updateStudentInClass(
    classGroupId: string,
    studentId: string,
    data: { name?: string; email?: string; gender?: string; examBanned?: boolean }
  ) {
    const res = await api.put(`/class-groups/${classGroupId}/students/${studentId}`, data);
    return res.data;
  },

  async removeStudentFromClass(classGroupId: string, studentId: string) {
    const res = await api.delete(`/class-groups/${classGroupId}/students/${studentId}`);
    return res.data;
  },
};

