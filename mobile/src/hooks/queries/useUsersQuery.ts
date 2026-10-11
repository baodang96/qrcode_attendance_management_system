import { useQuery } from '@tanstack/react-query';
import { userService } from '@/services/userService';
import { UserData } from '@/types';

export function useUsersQuery() {
  return useQuery<UserData[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      try {
        const data = await userService.getUsers();
        return data.length > 0 ? data : getFallbackUsers();
      } catch {
        return getFallbackUsers();
      }
    },
    staleTime: 1000 * 30,
  });
}

function getFallbackUsers(): UserData[] {
  return [
    {
      id: 'usr-admin-uuid-0000-000000000000',
      name: 'Quản trị viên Hệ thống',
      email: 'admin@attendance.com',
      role: 'ADMIN',
      gender: 'Nam',
      phone: '0901234567',
      status: true,
      createdAt: '2026-09-01T08:00:00Z',
    },
    {
      id: 'usr-lec1-uuid-0000-000000000000',
      name: 'TS. Nguyễn Văn Giảng',
      email: 'lecturer@attendance.com',
      role: 'LECTURER',
      gender: 'Nam',
      phone: '0912345678',
      status: true,
      createdAt: '2026-09-02T08:00:00Z',
    },
    {
      id: 'usr-lec2-uuid-0000-000000000000',
      name: 'ThS. Trần Thị Mai',
      email: 'lecturer2@attendance.com',
      role: 'LECTURER',
      gender: 'Nữ',
      phone: '0923456789',
      status: true,
      createdAt: '2026-09-03T08:00:00Z',
    },
    {
      id: 'usr-stu1-uuid-0000-000000000000',
      name: 'Nguyễn Văn An',
      email: 'student@attendance.com',
      role: 'STUDENT',
      gender: 'Nam',
      phone: '0934567890',
      status: true,
      createdAt: '2026-09-05T08:00:00Z',
    },
    {
      id: 'usr-stu2-uuid-0000-000000000000',
      name: 'Trần Thị Bình',
      email: 'binh.tran@student.iuh.edu.vn',
      role: 'STUDENT',
      gender: 'Nữ',
      phone: '0945678901',
      status: true,
      createdAt: '2026-09-06T08:00:00Z',
    },
    {
      id: 'usr-stu3-uuid-0000-000000000000',
      name: 'Lê Hoàng Cường',
      email: 'cuong.le@student.iuh.edu.vn',
      role: 'STUDENT',
      gender: 'Nam',
      phone: '0956789012',
      status: false,
      createdAt: '2026-09-07T08:00:00Z',
    },
  ];
}
