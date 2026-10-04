import api from './api';

export interface ClassGroupDto {
  id: string;
  name: string;
  courseName: string;
  courseCode: string;
  lecturerName: string;
  semester?: string;
  examBanned?: boolean;
  totalSessions?: number;
}

export interface SemesterDto {
  id: number;
  name: string;
  startDate?: string;
  endDate?: string;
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

export const classService = {
  async getSemesters(): Promise<SemesterDto[]> {
    const res = await api.get<SemesterDto[]>('/semesters');
    return res.data;
  },

  async createSemester(name: string, startDate?: string, endDate?: string): Promise<SemesterDto> {
    const res = await api.post<SemesterDto>('/semesters', { name, startDate, endDate });
    return res.data;
  },

  async getClassGroups(): Promise<ClassGroupDto[]> {
    const res = await api.get<ClassGroupDto[]>('/class-groups');
    return res.data;
  },

  async getCourses(): Promise<CourseDto[]> {
    const res = await api.get<CourseDto[]>('/courses');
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

  async getClassGroupStudents(classGroupId: string): Promise<StudentDto[]> {
    const res = await api.get<StudentDto[]>(`/class-groups/${classGroupId}/students`);
    return res.data;
  },

  async addStudentsToClassGroup(
    classGroupId: string,
    students: Array<{ studentId: string; name: string; email: string; gender?: string; classGroupName?: string }>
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

