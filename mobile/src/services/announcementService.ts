import api from './api';
import { AnnouncementDto, CreateAnnouncementRequest } from '@/types';

export const announcementService = {
  /**
   * Giảng viên tạo thông báo cho 1 hoặc nhiều lớp (chỉ semester active)
   */
  async createAnnouncement(data: CreateAnnouncementRequest): Promise<AnnouncementDto> {
    const response = await api.post('/announcements', data);
    return response.data;
  },

  /**
   * Giảng viên xem các thông báo đã gửi
   */
  async getLecturerAnnouncements(): Promise<AnnouncementDto[]> {
    const response = await api.get('/announcements/lecturer');
    return response.data;
  },

  /**
   * Sinh viên xem các thông báo thuộc các lớp mình học
   */
  async getStudentAnnouncements(page = 0, size = 20): Promise<AnnouncementDto[]> {
    const response = await api.get('/announcements/student', {
      params: { page, size },
    });
    return response.data;
  },
};

export default announcementService;
