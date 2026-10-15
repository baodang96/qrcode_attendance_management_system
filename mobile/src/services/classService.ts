import {
  apiService,
  getClassGroupsApi,
  createClassGroupApi,
  getClassGroupStudentsApi,
  addStudentsToClassGroupApi,
  updateStudentInClassApi,
  removeStudentFromClassApi,
  deleteClassGroupApi,
  getCoursesApi,
  createCourseApi,
  getSemestersApi,
  createSemesterApi,
  getLecturersApi,
} from './api';

export const classService = {
  getSemesters: getSemestersApi,
  createSemester: createSemesterApi,
  getClassGroups: getClassGroupsApi,
  getCourses: getCoursesApi,
  createCourse: createCourseApi,
  getLecturers: getLecturersApi,
  createClassGroup: createClassGroupApi,
  getClassGroupStudents: getClassGroupStudentsApi,
  addStudentsToClassGroup: addStudentsToClassGroupApi,
  updateStudentInClass: updateStudentInClassApi,
  removeStudentFromClass: removeStudentFromClassApi,
  deleteClassGroup: deleteClassGroupApi,
};

export default classService;
