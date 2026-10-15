import {
  apiService,
  getSessionsApi,
  createSessionApi,
  getSessionByIdApi,
  closeSessionApi,
} from './api';

export const sessionService = {
  getSessions: getSessionsApi,
  createSession: createSessionApi,
  getSessionById: getSessionByIdApi,
  closeSession: closeSessionApi,
};

export default sessionService;
