import { useEffect, useState } from 'react';
import api from '../services/api';

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/admin/users').then((res) => setUsers(res.data)).finally(() => setLoading(false));
  }, []);

  const filtered = users.filter(u => {
    const matchesRole = filter === 'ALL' || u.role === filter;
    const matchesSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
                          u.email.toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesSearch;
  });

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải danh sách người dùng hệ thống...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
            Quản Trị Viên · Quản Lý Hệ Thống
          </div>
          <h1 className="page-title">Quản Lý Người Dùng & Phân Quyền</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">Danh sách tài khoản sinh viên, giảng viên và quản trị viên IUH</p>
        </div>

        <button
          onClick={() => alert('Thêm người dùng mới')}
          className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Thêm Tài Khoản Mới
        </button>
      </div>

      {/* Control Bar: Filter Tabs & Search Bar */}
      <div className="glass-card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Role Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
          {['ALL', 'ADMIN', 'LECTURER', 'STUDENT'].map((role) => {
            const count = role === 'ALL' ? users.length : users.filter(u => u.role === role).length;
            const label = role === 'ALL' ? 'Tất cả' : role === 'ADMIN' ? 'Quản trị' : role === 'LECTURER' ? 'Giảng viên' : 'Sinh viên';
            return (
              <button
                key={role}
                onClick={() => setFilter(role)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                  filter === role
                    ? 'bg-[#0055c9] text-white shadow-sm'
                    : 'bg-[#f0f4fc] text-[#022448] border border-iuh-200 hover:bg-white'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="w-full md:w-72 relative">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc email..."
            className="input-field text-xs pl-9 font-medium"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Users Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-iuh-100 bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider">
                <th className="px-6 py-3.5">Họ & Tên</th>
                <th className="px-6 py-3.5">Email Hệ Thống</th>
                <th className="px-6 py-3.5">Vai Trò (Role)</th>
                <th className="px-6 py-3.5">Ngày Khởi Tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-iuh-100 text-sm font-medium">
              {filtered.map((user) => (
                <tr key={user.id} className="hover:bg-[#f0f4fc]/60 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#0055c9] text-white flex items-center justify-center text-sm font-black shadow-sm">
                        {user.name.charAt(0)}
                      </div>
                      <span className="font-extrabold text-[#022448]">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-[#43474e] font-mono text-xs font-bold">{user.email}</td>
                  <td className="px-6 py-4">
                    <span className={`text-[11px] font-black px-2.5 py-1 rounded-full border ${
                      user.role === 'ADMIN' ? 'bg-purple-100 text-purple-800 border-purple-200' :
                      user.role === 'LECTURER' ? 'bg-[#e5eeff] text-[#0055c9] border-[#adc8f5]' :
                      'bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-[#64748b] text-xs font-semibold">
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString('vi-VN') : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
