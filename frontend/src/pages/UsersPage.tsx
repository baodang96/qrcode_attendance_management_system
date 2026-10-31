import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { classService, NominalClassDto } from '../services/classService';

interface UserData {
  id: string | number;
  studentCode?: string;
  name: string;
  email: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupId?: string | number;
  classGroupName?: string;
  status?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<UserData[]>([]);
  const [nominalClasses, setNominalClasses] = useState<NominalClassDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createStudentCode, setCreateStudentCode] = useState('');
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('1111');
  const [createRole, setCreateRole] = useState('STUDENT');
  const [createGender, setCreateGender] = useState('Nam');
  const [createPhone, setCreatePhone] = useState('');
  const [createDob, setCreateDob] = useState('');
  const [createClassGroupId, setCreateClassGroupId] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  const [editStudentCode, setEditStudentCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState('STUDENT');
  const [editGender, setEditGender] = useState('Nam');
  const [editPhone, setEditPhone] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editClassGroupId, setEditClassGroupId] = useState('');
  const [editStatus, setEditStatus] = useState(true);
  const [updating, setUpdating] = useState(false);

  const fetchUsers = () => {
    setLoading(true);
    Promise.all([
      api.get<UserData[]>('/admin/users'),
      classService.getNominalClasses().catch(() => []),
    ])
      .then(([usersRes, nomRes]) => {
        setUsers(usersRes.data);
        setNominalClasses(nomRes);
      })
      .catch((err) => console.error('Lỗi khi lấy dữ liệu người dùng:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim() || !createEmail.trim()) {
      alert('Vui lòng nhập đầy đủ Họ tên và Email!');
      return;
    }
    if (!createStudentCode.trim()) {
      alert('Vui lòng nhập Mã sinh viên / giảng viên!');
      return;
    }

    setCreating(true);
    try {
      await api.post('/admin/users', {
        studentCode: createStudentCode.trim(),
        name: createName.trim(),
        email: createEmail.trim(),
        password: createPassword.trim() || '1111',
        role: createRole,
        gender: createGender,
        phone: createPhone.trim(),
        dob: createDob,
        classGroupId: createRole === 'STUDENT' ? (createClassGroupId || null) : null,
      });

      alert(`Khởi tạo tài khoản thành công cho: ${createName.trim()} (Mật khẩu mặc định: ${createPassword.trim() || '1111'})`);
      setShowCreateModal(false);
      setCreateStudentCode('');
      setCreateName('');
      setCreateEmail('');
      setCreatePassword('1111');
      setCreateRole('STUDENT');
      setCreateGender('Nam');
      setCreatePhone('');
      setCreateDob('');
      setCreateClassGroupId('');
      fetchUsers();
    } catch (err: any) {
      console.error('Lỗi tạo người dùng:', err);
      alert(err.response?.data?.message || 'Không thể khởi tạo người dùng!');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (u: UserData) => {
    setEditingUser(u);
    setEditStudentCode(u.studentCode || '');
    setEditName(u.name);
    setEditEmail(u.email);
    setEditRole(u.role);
    setEditGender(u.gender || 'Nam');
    setEditPhone(u.phone || '');
    setEditDob(u.dob || '');
    setEditClassGroupId(u.classGroupId != null ? String(u.classGroupId) : '');
    setEditStatus(u.status !== false);
    setShowEditModal(true);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editName.trim() || !editEmail.trim()) {
      alert('Vui lòng nhập đầy đủ Họ tên và Email!');
      return;
    }

    setUpdating(true);
    try {
      await api.put(`/admin/users/${editingUser.id}`, {
        studentCode: editStudentCode.trim(),
        name: editName.trim(),
        email: editEmail.trim(),
        role: editRole,
        gender: editGender,
        phone: editPhone.trim(),
        dob: editDob,
        status: editStatus,
        classGroupId: editRole === 'STUDENT' ? (editClassGroupId || null) : null,
      });

      alert(`Đã cập nhật thông tin thành công cho: ${editName.trim()}`);
      setShowEditModal(false);
      setEditingUser(null);
      fetchUsers();
    } catch (err: any) {
      console.error('Lỗi cập nhật:', err);
      alert(err.response?.data?.message || 'Không thể cập nhật người dùng!');
    } finally {
      setUpdating(false);
    }
  };

  const handleSoftDelete = async (u: UserData) => {
    if (!window.confirm(`Bạn có chắc chắn muốn chuyển tài khoản "${u.name}" sang trạng thái Vô Hiệu / Đã Xóa (status = false)?`)) {
      return;
    }

    try {
      await api.delete(`/admin/users/${u.id}`);
      alert(`Đã chuyển trạng thái tài khoản "${u.name}" sang Vô hiệu (status = false).`);
      fetchUsers();
    } catch (err: any) {
      console.error('Lỗi xóa người dùng:', err);
      alert(err.response?.data?.message || 'Không thể vô hiệu hóa tài khoản!');
    }
  };

  const filtered = users.filter((u) => {
    const matchesRole = filter === 'ALL' || u.role === filter;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && u.status !== false) ||
      (statusFilter === 'INACTIVE' && u.status === false);
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.studentCode && u.studentCode.toLowerCase().includes(search.toLowerCase())) ||
      String(u.id).includes(search);
    return matchesRole && matchesStatus && matchesSearch;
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
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
            Quản Lý Hệ Thống · Phân Quyền
          </div>
          <h1 className="page-title">Quản Lý Người Dùng</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Danh sách tài khoản sinh viên, giảng viên và quản trị viên IUH
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2 shadow-md hover:scale-105 transition-transform cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Thêm Người Dùng Mới
          </button>
        )}
      </div>

      {/* Control Bar: Filter Tabs & Search Bar */}
      <div className="glass-card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Role Tabs */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1 overflow-x-auto">
            {['ALL', 'ADMIN', 'LECTURER', 'STUDENT'].map((role) => {
              const count = role === 'ALL' ? users.length : users.filter((u) => u.role === role).length;
              const label =
                role === 'ALL' ? 'Tất cả' : role === 'ADMIN' ? 'Quản trị' : role === 'LECTURER' ? 'Giảng viên' : 'Sinh viên';
              return (
                <button
                  key={role}
                  onClick={() => setFilter(role)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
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

          {/* Status Filter Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field text-xs font-bold py-1.5 px-3 bg-[#f0f4fc] border border-iuh-200 cursor-pointer rounded-xl w-auto"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">🟢 Đang hoạt động (Status = true)</option>
            <option value="INACTIVE">🔴 Đã vô hiệu / xóa (Status = false)</option>
          </select>
        </div>

        {/* Search */}
        <div className="w-full md:w-72 relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-iuh-100 bg-[#f0f4fc] font-bold text-[#022448] uppercase tracking-wider">
                <th className="px-5 py-3.5">Họ & Tên</th>
                <th className="px-5 py-3.5">Email Hệ Thống</th>
                <th className="px-4 py-3.5 text-center">Giới Tính</th>
                <th className="px-4 py-3.5 text-center">Vai Trò (Role)</th>
                <th className="px-4 py-3.5 text-center">Lớp Danh Nghĩa</th>
                <th className="px-4 py-3.5 text-center">Trạng Thái</th>
                <th className="px-4 py-3.5 text-center">Cập Nhật Cuối</th>
                <th className="px-5 py-3.5 text-right">Quản Lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-iuh-100 font-medium">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                    Không tìm thấy người dùng nào phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const isActive = u.status !== false;
                  return (
                    <tr key={u.id} className={`hover:bg-[#f0f4fc]/60 transition-colors ${!isActive ? 'bg-slate-50 opacity-75' : ''}`}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shadow-sm ${
                            u.role === 'ADMIN' ? 'bg-purple-600 text-white' : u.role === 'LECTURER' ? 'bg-[#0055c9] text-white' : 'bg-emerald-600 text-white'
                          }`}>
                            {u.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-extrabold text-[#022448]">{u.name}</p>
                            <p className="text-[10px] text-slate-500 font-mono">
                              ID: #{u.id} {u.studentCode ? `• Mã: ${u.studentCode}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-[#43474e] font-mono text-xs font-bold">{u.email}</td>
                      <td className="px-4 py-3.5 text-center font-semibold text-slate-700">
                        {u.gender === 'Nữ' ? 'Nữ' : 'Nam'}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                          u.role === 'ADMIN' ? 'bg-purple-100 text-purple-800 border-purple-200' :
                          u.role === 'LECTURER' ? 'bg-[#e5eeff] text-[#0055c9] border-[#adc8f5]' :
                          'bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {u.role === 'STUDENT' ? (
                          u.classGroupName ? (
                            <span className="font-bold text-[#0055c9] bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                              🏫 {u.classGroupName}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa gán</span>
                          )
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {isActive ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold border border-emerald-200">
                            Hoạt động
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold border border-rose-200">
                            Vô hiệu (Status = false)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center text-slate-500 font-mono text-[11px]">
                        {u.updatedAt
                          ? new Date(u.updatedAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                          : u.createdAt
                          ? new Date(u.createdAt).toLocaleDateString('vi-VN')
                          : '-'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isAdmin ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-[#0055c9] text-[#0055c9] hover:text-white rounded-lg text-xs font-bold transition-all border border-blue-200"
                            >
                              Sửa
                            </button>

                            {isActive && (
                              <button
                                type="button"
                                onClick={() => handleSoftDelete(u)}
                                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white rounded-lg text-xs font-bold transition-all border border-rose-200"
                                title="Chuyển status sang false (Xóa mềm)"
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 font-semibold italic text-[11px]">Chỉ xem</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: THÊM NGƯỜI DÙNG MỚI */}
      {showCreateModal && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
              <h2 className="text-lg font-black text-[#022448] flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0055c9]" />
                Thêm Người Dùng Mới
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-[#022448] font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs font-medium">
              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Mã Sinh Viên / Giảng Viên (*)
                </label>
                <input
                  type="text"
                  placeholder={createRole === 'LECTURER' ? 'VD: GV001' : createRole === 'ADMIN' ? 'VD: ADMIN001' : 'VD: SV2025001'}
                  value={createStudentCode}
                  onChange={(e) => setCreateStudentCode(e.target.value)}
                  className="input-field font-bold font-mono bg-[#f8fafc]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Họ và Tên (*)
                </label>
                <input
                  type="text"
                  placeholder="VD: Nguyễn Văn An"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  className="input-field font-bold bg-[#f8fafc]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Email Hệ Thống (*)
                </label>
                <input
                  type="email"
                  placeholder="VD: an.nguyen@attendance.com"
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  className="input-field font-bold bg-[#f8fafc]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Mật Khẩu (Mặc định là "1111")
                </label>
                <input
                  type="text"
                  placeholder="Mật khẩu (Mặc định: 1111)"
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  className="input-field font-mono font-bold bg-[#f0f4fc] border-blue-200"
                />
                <p className="text-[10px] text-slate-400 mt-1">* Nếu để trống, hệ thống sẽ tự động dùng mật khẩu mặc định là <strong>1111</strong></p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Số Điện Thoại
                  </label>
                  <input
                    type="text"
                    placeholder="VD: 0988891831"
                    value={createPhone}
                    onChange={(e) => setCreatePhone(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Ngày Sinh
                  </label>
                  <input
                    type="date"
                    value={createDob}
                    onChange={(e) => setCreateDob(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Vai Trò (Role)
                  </label>
                  <select
                    value={createRole}
                    onChange={(e) => setCreateRole(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="STUDENT">Sinh viên (STUDENT)</option>
                    <option value="LECTURER">Giảng viên (LECTURER)</option>
                    <option value="ADMIN">Quản trị viên (ADMIN)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Giới Tính
                  </label>
                  <select
                    value={createGender}
                    onChange={(e) => setCreateGender(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                </div>
              </div>

              {createRole === 'STUDENT' && (
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Lớp Danh Nghĩa (Lớp sinh hoạt cố định)
                  </label>
                  <select
                    value={createClassGroupId}
                    onChange={(e) => setCreateClassGroupId(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="">-- Chọn hoặc để trống --</option>
                    {nominalClasses.map((nc) => (
                      <option key={nc.id} value={nc.id}>
                        🏫 {nc.name} {nc.departmentName ? `(${nc.departmentName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-iuh-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary flex-1 py-2.5 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
                >
                  {creating ? 'Đang Tạo...' : 'Tạo Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: CHỈNH SỬA NGƯỜI DÙNG */}
      {showEditModal && editingUser && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
              <h2 className="text-lg font-black text-[#022448] flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0055c9]" />
                Chỉnh Sửa Người Dùng
              </h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-[#022448] font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="space-y-4 text-xs font-medium">
              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Mã Sinh Viên / Giảng Viên
                </label>
                <input
                  type="text"
                  placeholder="VD: SV2025001 hoặc GV001"
                  value={editStudentCode}
                  onChange={(e) => setEditStudentCode(e.target.value)}
                  className="input-field font-bold font-mono bg-[#f8fafc]"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Họ và Tên (*)
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="input-field font-bold bg-[#f8fafc]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Email Hệ Thống (*)
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="input-field font-bold bg-[#f8fafc]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Số Điện Thoại
                  </label>
                  <input
                    type="text"
                    placeholder="VD: 0988891831"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Ngày Sinh
                  </label>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Vai Trò (Role)
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="STUDENT">Sinh viên (STUDENT)</option>
                    <option value="LECTURER">Giảng viên (LECTURER)</option>
                    <option value="ADMIN">Quản trị viên (ADMIN)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Giới Tính
                  </label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                </div>
              </div>

              {editRole === 'STUDENT' && (
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Lớp Danh Nghĩa (Lớp sinh hoạt cố định)
                  </label>
                  <select
                    value={editClassGroupId}
                    onChange={(e) => setEditClassGroupId(e.target.value)}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="">-- Chọn hoặc để trống --</option>
                    {nominalClasses.map((nc) => (
                      <option key={nc.id} value={nc.id}>
                        🏫 {nc.name} {nc.departmentName ? `(${nc.departmentName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Trạng Thái Tài Khoản (Status)
                </label>
                <select
                  value={editStatus ? 'true' : 'false'}
                  onChange={(e) => setEditStatus(e.target.value === 'true')}
                  className={`input-field font-bold cursor-pointer ${editStatus ? 'bg-emerald-50 text-emerald-900 border-emerald-300' : 'bg-rose-50 text-rose-900 border-rose-300'}`}
                >
                  <option value="true">🟢 Hoạt động (Status = true)</option>
                  <option value="false">🔴 Vô hiệu hóa / Đã xóa (Status = false)</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4 border-t border-iuh-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="btn-secondary flex-1 py-2.5 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
                >
                  {updating ? 'Đang Lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

