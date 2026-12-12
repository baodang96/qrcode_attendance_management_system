import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { classService, DepartmentDto, NominalClassDto } from '../services/classService';

/**
 * Component trang thông tin hồ sơ cá nhân của người dùng (Sinh viên, Giảng viên, Quản trị viên).
 * Cách hoạt động:
 * - Khởi tạo dữ liệu biểu mẫu ban đầu từ thông tin người dùng đang đăng nhập trong `AuthContext`.
 * - Khi trang được tải, gọi song song API `/users/me` và `classService.getNominalClasses()` để đồng bộ dữ liệu hồ sơ mới nhất từ máy chủ cùng danh sách lớp danh nghĩa.
 * - Hỗ trợ bật/tắt chế độ chỉnh sửa để cập nhật họ tên, số điện thoại, giới tính, ngày sinh (và lớp danh nghĩa nếu là Admin), sau đó gửi `PUT /users/me` và cập nhật ngược lại vào `AuthContext`.
 * @author baodang96
 */
export default function ProfilePage() {
  // Biến lấy đối tượng người dùng hiện tại và hàm cập nhật thông tin người dùng từ AuthContext
  const { user, updateUser } = useAuth();

  // State bật/tắt chế độ cho phép chỉnh sửa các trường thông tin trên biểu mẫu hồ sơ
  const [isEditing, setIsEditing] = useState(false);
  // State theo dõi tiến trình đang gửi yêu cầu lưu thay đổi lên máy chủ để khóa nút bấm tránh gửi trùng
  const [isSaving, setIsSaving] = useState(false);
  // State lưu danh sách các lớp danh nghĩa trên hệ thống dùng để đối chiếu tên lớp và tên khoa trực thuộc
  const [nominalClasses, setNominalClasses] = useState<NominalClassDto[]>([]);
  // State lưu danh sách các khoa/viện trên hệ thống
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);

  // Profile Form States initialized from logged in user
  // State đối tượng lưu toàn bộ dữ liệu các trường của biểu mẫu hồ sơ cá nhân (mã tài khoản/MSSV, họ tên, email, SĐT, giới tính, ngày sinh, lớp danh nghĩa, khoa, trạng thái)
  const [formData, setFormData] = useState({
    username: user?.studentCode || (user?.email ? user.email.split('@')[0] : ''),
    fullName: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    gender: user?.gender || 'Nam',
    dob: user?.dob || '',
    classGroupId: (user as any)?.classGroupId || '',
    classGroupName: (user as any)?.classGroupName || '',
    departmentId: user?.departmentId || '',
    departmentCode: user?.departmentCode || '',
    departmentName: user?.departmentName || '',
    status: (user as any)?.status !== false,
  });

  /**
   * Hook hiệu ứng chạy một lần khi mở trang để tải thông tin hồ sơ chi tiết từ `/users/me`
   * đồng thời lấy danh sách lớp danh nghĩa từ `classService`, sau đó đồng bộ vào `nominalClasses` và `formData`.
   * @author baodang96
   */
  useEffect(() => {
    Promise.all([
      api.get('/users/me'),
      classService.getNominalClasses().catch(() => []),
      classService.getDepartments().catch(() => []),
    ])
      .then(([res, nomRes, deptRes]) => {
        // Biến lưu đối tượng dữ liệu hồ sơ người dùng chi tiết trả về từ API /users/me
        const u = res.data;
        setNominalClasses(nomRes);
        setDepartments(deptRes);
        setFormData({
          fullName: u.name || '',
          email: u.email || '',
          gender: u.gender || 'Nam',
          phone: u.phone || '',
          dob: u.dob || '',
          classGroupId: u.classGroupId != null ? String(u.classGroupId) : '',
          classGroupName: u.classGroupName || '',
          departmentId: u.departmentId != null ? String(u.departmentId) : '',
          departmentCode: u.departmentCode || '',
          departmentName: u.departmentName || '',
          username: u.studentCode || (u.email ? u.email.split('@')[0] : u.id),
          status: u.status !== false,
        });
        updateUser({
          name: u.name || '',
          gender: u.gender || 'Nam',
          phone: u.phone || '',
          dob: u.dob || '',
          classGroupId: u.classGroupId != null ? String(u.classGroupId) : '',
          classGroupName: u.classGroupName || '',
          departmentId: u.departmentId != null ? String(u.departmentId) : '',
          departmentCode: u.departmentCode || '',
          departmentName: u.departmentName || '',
          studentCode: u.studentCode || (u.email ? u.email.split('@')[0] : u.id),
          status: u.status !== false,
        });
      })
      .catch((err) => console.error('Lỗi lấy thông tin cá nhân:', err));
  }, []);

  // Biến cờ kiểm tra người dùng hiện tại có vai trò là Sinh viên (STUDENT) hay không
  const isStudent = user?.role === 'STUDENT';
  // Biến cờ kiểm tra người dùng hiện tại có vai trò là Quản trị viên (ADMIN) hay không
  const isAdmin = user?.role === 'ADMIN';
  // Biến cờ kiểm tra người dùng hiện tại có vai trò là Giảng viên (LECTURER) hay không
  const isLecturer = user?.role === 'LECTURER';

  /**
   * Hàm xử lý sự kiện lưu thay đổi thông tin hồ sơ cá nhân khi người dùng gửi biểu mẫu.
   * Cách hoạt động:
   * - Ngăn hành vi tải lại trang mặc định của form và kiểm tra trường họ tên không được để trống.
   * - Chuẩn bị dữ liệu `payload` gồm họ tên, giới tính, số điện thoại, ngày sinh (và `classGroupId` nếu người dùng là Admin).
   * - Gọi API `PUT /users/me` để lưu thay đổi xuống cơ sở dữ liệu, sau đó đồng bộ thông tin mới vào `AuthContext` qua `updateUser` và cập nhật lại `formData`.
   * - Tắt chế độ chỉnh sửa, hiển thị thông báo thành công (hoặc thông báo lỗi nếu API thất bại) và đặt lại `isSaving`.
   * @param e Sự kiện gửi biểu mẫu React.FormEvent
   * @author baodang96
   */
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim()) {
      alert('Vui lòng nhập họ và tên!');
      return;
    }

    setIsSaving(true);
    try {
      // Biến tìm thông tin lớp danh nghĩa tương ứng với mã lớp đang chọn trong formData
      const selectedNom = nominalClasses.find((nc) => nc.id === formData.classGroupId);
      // Biến đối tượng chứa dữ liệu hồ sơ hợp lệ chuẩn bị gửi lên API cập nhật
      const payload: any = {
        name: formData.fullName.trim(),
        gender: formData.gender,
        phone: formData.phone.trim(),
        dob: formData.dob || '',
      };
      // Chỉ quản trị viên mới được gửi thay đổi lớp danh nghĩa và khoa/viện
      if (isAdmin) {
        payload.classGroupId = formData.classGroupId || null;
        payload.departmentId = formData.departmentId || '';
      }

      const res = await api.put('/users/me', payload);
      const updatedUser = res.data || {};

      // Đồng bộ thông tin khoa/viện và lớp danh nghĩa trực tiếp từ phản hồi backend
      const updatedDeptId = updatedUser.departmentId != null ? String(updatedUser.departmentId) : formData.departmentId;
      const updatedDeptCode = updatedUser.departmentCode ?? formData.departmentCode;
      const updatedDept = updatedUser.departmentName ?? ((isAdmin && selectedNom) ? (selectedNom.departmentName || '') : formData.departmentName);
      const updatedGroupName = updatedUser.classGroupName ?? ((isAdmin && selectedNom) ? selectedNom.name : (isStudent ? formData.classGroupName : ''));

      updateUser({
        name: formData.fullName.trim(),
        gender: formData.gender,
        phone: formData.phone.trim(),
        dob: formData.dob,
        departmentId: updatedDeptId,
        departmentCode: updatedDeptCode,
        departmentName: updatedDept,
        ...(isAdmin ? { classGroupId: formData.classGroupId || '', classGroupName: updatedGroupName } : {}),
      });

      setFormData((prev) => ({
        ...prev,
        classGroupName: updatedGroupName,
        departmentId: updatedDeptId,
        departmentCode: updatedDeptCode,
        departmentName: updatedDept,
      }));

      setIsEditing(false);
      alert('Đã cập nhật thông tin hồ sơ cá nhân thành công!');
    } catch (err: any) {
      console.error('Lỗi cập nhật hồ sơ:', err);
      alert(err.response?.data?.message || 'Lỗi khi cập nhật hồ sơ cá nhân.');
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Hàm tiện ích tạo chuỗi chữ cái viết tắt từ họ và tên để hiển thị trong khung ảnh đại diện (Avatar).
   * Cách hoạt động:
   * - Nếu chuỗi `name` rỗng hoặc không tồn tại, trả về giá trị mặc định `'ND'` (Người dùng).
   * - Tách chuỗi họ tên theo khoảng trắng: nếu có từ 2 từ trở lên thì ghép chữ cái đầu của từ đầu tiên và từ cuối cùng viết hoa; nếu chỉ có 1 từ thì lấy 2 ký tự đầu tiên viết hoa.
   * @param name Chuỗi họ và tên người dùng (tùy chọn)
   * @returns Chuỗi 2 ký tự in hoa đại diện cho tên người dùng
   * @author baodang96
   */
  const getInitials = (name?: string) => {
    if (!name) return 'ND';
    // Biến mảng lưu danh sách các từ được tách ra từ chuỗi họ và tên sau khi loại bỏ khoảng trắng thừa hai đầu
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-5xl mx-auto py-4">
      {/* 1. Header Banner Card (Dark Blue IUH Theme) */}
      <div className="bg-[#1c4474] text-white rounded-2xl p-6 sm:p-8 shadow-md relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5 z-10">
          {/* Avatar Circle */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/20 border-2 border-white/40 text-white flex items-center justify-center text-xl sm:text-2xl font-black shadow-inner">
            {getInitials(formData.fullName)}
          </div>
          <div>
            <span className="text-xs font-semibold text-blue-200 tracking-wide uppercase">
              {isStudent ? 'Hồ sơ sinh viên' : isLecturer ? 'Hồ sơ giảng viên' : 'Hồ sơ quản trị viên'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black mt-0.5 tracking-tight">{formData.fullName || 'Chưa cập nhật họ tên'}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {formData.username && (
                <span className="text-xs font-mono font-bold bg-white/10 text-white px-2.5 py-1 rounded-full border border-white/20">
                  {isStudent ? `MSSV: ${formData.username}` : isLecturer ? `MSGV: ${formData.username}` : `Tài khoản: ${formData.username}`}
                </span>
              )}
              {/* Lớp danh nghĩa chỉ hiển thị cho sinh viên */}
              {isStudent && formData.classGroupName ? (
                <span className="text-[11px] font-bold bg-white/20 text-white px-2.5 py-1 rounded-full border border-white/30">
                   Lớp: {formData.classGroupName}
                </span>
              ) : null}
              {formData.departmentName ? (
                <span className="text-[11px] font-bold bg-white/15 text-blue-100 px-2.5 py-1 rounded-full border border-white/20">
                   {formData.departmentName}
                </span>
              ) : null}
              <span className="text-[11px] font-bold bg-emerald-500/30 text-emerald-200 px-2.5 py-1 rounded-full border border-emerald-400/40">
                {formData.status ? ' Đang hoạt động' : ' Đã khóa'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Edit Button */}
        <button
          type="button"
          onClick={() => setIsEditing(!isEditing)}
          className="z-10 bg-white/10 hover:bg-white/20 text-white border border-white/30 text-xs font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 backdrop-blur-sm transition-all self-end sm:self-auto"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
          </svg>
          {isEditing ? 'Hủy Chỉnh Sửa' : 'Chỉnh sửa hồ sơ'}
        </button>

        {/* Decorative Background Glow */}
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* 2. Main Form Card: Hồ sơ cơ bản */}
      <div className="glass-card p-6 sm:p-8 space-y-6">
        <div className="border-b border-iuh-100 pb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
              <svg className="w-5 h-5 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Hồ sơ cơ bản
            </h2>
            <p className="text-xs text-[#64748b] mt-0.5 font-medium">Cập nhật số điện thoại, giới tính, ngày sinh.</p>
          </div>

          {isEditing && (
            <span className="text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
              Chế độ chỉnh sửa
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Mã / Username */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Mã / Username</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  value={formData.username}
                  className="input-field text-xs bg-[#f8fafc] text-slate-500 border-slate-200 cursor-not-allowed pl-9 font-bold"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              </div>
            </div>

            {/* Họ và tên */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Họ và tên</label>
              <div className="relative">
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className={`input-field text-xs pl-9 font-bold ${!isEditing ? 'bg-[#f8fafc] cursor-not-allowed' : 'bg-white border-[#0055c9]'}`}
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Email</label>
              <div className="relative">
                <input
                  type="email"
                  disabled
                  value={formData.email}
                  className="input-field text-xs bg-[#f8fafc] text-slate-500 border-slate-200 cursor-not-allowed pl-9 font-mono font-bold"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-medium italic">Email không thể chỉnh sửa.</p>
            </div>

            {/* Số điện thoại */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Số điện thoại</label>
              <div className="relative">
                <input
                  type="text"
                  disabled={!isEditing}
                  placeholder="Chưa cập nhật SĐT"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={`input-field text-xs pl-9 font-bold ${!isEditing ? 'bg-[#f8fafc] cursor-not-allowed' : 'bg-white border-[#0055c9]'}`}
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </div>
            </div>

            {/* Giới tính */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Giới tính</label>
              <div className="relative">
                <select
                  disabled={!isEditing}
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className={`input-field text-xs pl-9 font-bold ${!isEditing ? 'bg-[#f8fafc] cursor-not-allowed' : 'bg-white border-[#0055c9]'}`}
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>

            {/* Ngày sinh */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Ngày sinh</label>
              <div className="relative">
                <input
                  type="date"
                  disabled={!isEditing}
                  value={formData.dob}
                  onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                  className={`input-field text-xs pl-9 font-bold ${!isEditing ? 'bg-[#f8fafc] cursor-not-allowed' : 'bg-white border-[#0055c9]'}`}
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
            </div>

            {/* Lớp Danh Nghĩa - Chỉ hiển thị cho sinh viên và không cho phép tự thay đổi */}
            {isStudent && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-extrabold text-[#43474e]">Lớp Danh Nghĩa</label>
                  <span className="text-[10px] font-semibold text-slate-400">Cố định</span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    disabled
                    value={formData.classGroupName ? ` ${formData.classGroupName}` : 'Chưa phân lớp danh nghĩa'}
                    className="input-field text-xs bg-[#f8fafc] text-slate-600 border-slate-200 cursor-not-allowed pl-9 font-bold"
                  />
                  <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 italic">
                  * Lớp danh nghĩa do Quản trị viên phân bổ, sinh viên không được tự ý thay đổi.
                </p>
              </div>
            )}

            {/* Khoa / Viện trực thuộc */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">Khoa / Viện Trực Thuộc</label>
              <div className="relative">
                {isAdmin && isEditing ? (
                  <select
                    value={formData.departmentId}
                    onChange={(e) => {
                      const deptId = e.target.value;
                      const matched = departments.find((d) => String(d.id) === deptId);
                      setFormData({
                        ...formData,
                        departmentId: deptId,
                        departmentCode: matched?.code || '',
                        departmentName: matched?.name || '',
                      });
                    }}
                    className="input-field text-xs pl-9 font-bold bg-white border-[#0055c9] cursor-pointer"
                  >
                    <option value="">-- Chọn Khoa / Viện hoặc để trống --</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled
                    value={
                      formData.departmentName
                        ? (formData.departmentCode ? `${formData.departmentName} (${formData.departmentCode})` : formData.departmentName)
                        : 'Chưa cập nhật'
                    }
                    className="input-field text-xs bg-[#f8fafc] text-slate-600 border-slate-200 cursor-not-allowed pl-9 font-bold"
                  />
                )}
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" />
                </svg>
              </div>
            </div>

            {/* Trạng thái học vụ / tài khoản */}
            <div>
              <label className="block text-xs font-extrabold text-[#43474e] mb-1.5">
                {isStudent ? 'Trạng Thái Học Vụ' : 'Trạng Thái Tài Khoản'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  value={formData.status ? (isStudent ? ' Đang theo học (Chính quy)' : ' Đang hoạt động') : ' Đã khóa'}
                  className="input-field text-xs bg-[#f8fafc] text-slate-700 border-slate-200 cursor-not-allowed pl-9 font-bold"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          {isEditing && (
            <div className="flex justify-end gap-3 pt-4 border-t border-iuh-100">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="btn-secondary text-xs py-2.5 px-5 font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-primary text-xs py-2.5 px-6 font-bold flex items-center gap-2"
              >
                {isSaving ? 'Đang Lưu...' : 'Lưu Thay Đổi Hồ Sơ'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
