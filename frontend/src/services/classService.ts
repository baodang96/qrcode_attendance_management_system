import api from './api';

export interface ClassGroupDto {
  id: string;
  name: string;
  courseName: string;
  courseCode: string;
  lecturerName: string;
}

export interface CourseDto {
  id: string;
  name: string;
  code: string;
  semester: string;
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
}

export const classService = {
  async getClassGroups(): Promise<ClassGroupDto[]> {
    const res = await api.get<ClassGroupDto[]>('/class-groups');
    return res.data;
  },

  async getCourses(): Promise<CourseDto[]> {
    const res = await api.get<CourseDto[]>('/courses');
    return res.data;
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

