import {
  apiService,
  getUsersApi,
  createUserApi,
  updateUserApi,
  deleteUserApi,
  toggleUserStatusApi,
  changePasswordApi,
} from './api';

export const userService = {
  getUsers: getUsersApi,
  createUser: createUserApi,
  updateUser: updateUserApi,
  deleteUser: deleteUserApi,
  toggleUserStatus: toggleUserStatusApi,
  changePassword: changePasswordApi,
};

export default userService;
