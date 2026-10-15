import {
  apiService,
  getClassGroupReportApi,
  getSessionReportApi,
  getStudentReportApi,
} from './api';

export const reportService = {
  getClassGroupReport: getClassGroupReportApi,
  getSessionReport: getSessionReportApi,
  getStudentReport: getStudentReportApi,
};

export default reportService;
