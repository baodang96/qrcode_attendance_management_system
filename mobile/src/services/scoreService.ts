import {
  apiService,
  getClassScoresApi,
  getScoreConfigApi,
  saveScoreConfigApi,
  getStudentScoresApi,
  calculateClassScoresApi,
  updateStudentScoreApi,
} from './api';

export const scoreService = {
  getClassScores: getClassScoresApi,
  getScoreConfig: getScoreConfigApi,
  saveScoreConfig: saveScoreConfigApi,
  getStudentScores: getStudentScoresApi,
  calculateClassScores: calculateClassScoresApi,
  updateStudentScore: updateStudentScoreApi,
};

export default scoreService;
