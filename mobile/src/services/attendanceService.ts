import {
  apiService,
  submitAttendanceApi,
  getSessionAttendanceApi,
  getMyAttendanceApi,
  updateAttendanceStatusApi,
} from './api';

export const attendanceService = {
  submitAttendance: submitAttendanceApi,
  getSessionAttendance: getSessionAttendanceApi,
  getMyAttendance: getMyAttendanceApi,
  updateAttendanceStatus: updateAttendanceStatusApi,
};

export default attendanceService;
