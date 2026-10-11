import { apiService, loginApi, getCurrentUserApi } from './api';

export const authService = {
  login: loginApi,
  getCurrentUser: getCurrentUserApi,
};

export default authService;
