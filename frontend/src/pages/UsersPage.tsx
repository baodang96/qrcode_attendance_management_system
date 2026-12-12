import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { classService, DepartmentDto, NominalClassDto } from '../services/classService';
import { PaginationBar } from '../components/PaginationBar';

const USERS_PAGE_SIZE = 10;

// Cấu trúc dữ liệu mô tả thông tin tài khoản người dùng trong hệ thống (Tác giả: baodang96)
interface UserData {
  // Mã định danh duy nhất (ID) của tài khoản người dùng trong cơ sở dữ liệu
  id: string | number;
  // Mã số sinh viên, mã giảng viên hoặc mã quản trị viên
  studentCode?: string;
  // Họ và tên đầy đủ của người dùng
  name: string;
  // Địa chỉ email đăng nhập hệ thống của người dùng
  email: string;
  // Vai trò phân quyền của tài khoản ('ADMIN', 'LECTURER', 'STUDENT')
  role: string;
  // Giới tính của người dùng ('Nam' hoặc 'Nữ')
  gender?: string;
  // Số điện thoại liên hệ của người dùng
  phone?: string;
  // Ngày tháng năm sinh của người dùng
  dob?: string;
  // Mã định danh của lớp danh nghĩa (lớp sinh hoạt cố định) mà sinh viên trực thuộc
  classGroupId?: string | number;
  // Tên hiển thị của lớp danh nghĩa mà sinh viên trực thuộc
  classGroupName?: string;
  // Mã định danh khoa/viện trực thuộc của người dùng
  departmentId?: string | number | null;
  // Mã viết tắt khoa/viện trực thuộc của người dùng
  departmentCode?: string;
  // Tên hiển thị khoa/viện trực thuộc của người dùng
  departmentName?: string;
  // Trạng thái hoạt động của tài khoản (true: đang hoạt động, false: đã vô hiệu hóa / xóa mềm)
  status?: boolean;
  // Thời điểm khởi tạo tài khoản trong hệ thống
  createdAt?: string;
  // Thời điểm cập nhật thông tin tài khoản lần gần nhất
  updatedAt?: string;
}

/**
 * Component trang Quản lý người dùng hệ thống (Sinh viên, Giảng viên, Quản trị viên).
 * Cách thức hoạt động:
 * - Lấy thông tin tài khoản đang đăng nhập từ `AuthContext` để xác định quyền Quản trị viên (`ADMIN`).
 * - Tải danh sách toàn bộ tài khoản người dùng cùng danh sách lớp danh nghĩa từ API khi khởi chạy trang.
 * - Hỗ trợ lọc danh sách theo vai trò ('ALL', 'ADMIN', 'LECTURER', 'STUDENT'), theo trạng thái kích hoạt và tìm kiếm theo tên/email/mã số.
 * - Nếu người dùng là `ADMIN`, cho phép mở modal tạo tài khoản mới, chỉnh sửa thông tin tài khoản hoặc xóa mềm (chuyển `status = false`).
 * @author baodang96
 */
export default function UsersPage() {
  // Biến lấy thông tin người dùng hiện đang đăng nhập từ ngữ cảnh xác thực AuthContext
  const { user: currentUser } = useAuth();
  // Biến cờ kiểm tra người dùng hiện tại có quyền Quản trị viên ('ADMIN') hay không để hiển thị các nút thao tác quản trị
  const isAdmin = currentUser?.role === 'ADMIN';

  // State lưu trữ danh sách toàn bộ tài khoản người dùng tải về từ máy chủ
  const [users, setUsers] = useState<UserData[]>([]);
  // State lưu trữ danh sách các lớp danh nghĩa (lớp sinh hoạt cố định) để chọn gán cho sinh viên
  const [nominalClasses, setNominalClasses] = useState<NominalClassDto[]>([]);
  // State lưu trữ danh sách các Khoa/Viện để gán cho người dùng
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  // State quản lý trạng thái đang tải dữ liệu danh sách người dùng từ API
  const [loading, setLoading] = useState(true);
  // State lưu giá trị tab lọc theo vai trò người dùng (mặc định là 'ALL' - tất cả vai trò)
  const [filter, setFilter] = useState<string>('ALL');
  // State lưu giá trị bộ lọc theo trạng thái tài khoản ('ALL', 'ACTIVE', 'INACTIVE')
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  // State lưu chuỗi từ khóa tìm kiếm người dùng theo họ tên, email, mã định danh hoặc ID
  const [search, setSearch] = useState('');
  // State lưu trang hiện tại của bảng danh sách người dùng (10 người dùng/trang)
  const [currentPage, setCurrentPage] = useState(1);

  // Create Modal State
  // State điều khiển trạng thái đóng/mở hộp thoại (modal) thêm người dùng mới
  const [showCreateModal, setShowCreateModal] = useState(false);
  // State lưu mã sinh viên / giảng viên / quản trị viên nhập trong biểu mẫu tạo mới
  const [createStudentCode, setCreateStudentCode] = useState('');
  // State lưu họ và tên người dùng nhập trong biểu mẫu tạo mới
  const [createName, setCreateName] = useState('');
  // State lưu địa chỉ email hệ thống nhập trong biểu mẫu tạo mới
  const [createEmail, setCreateEmail] = useState('');
  // State lưu mật khẩu khởi tạo cho tài khoản mới (giá trị mặc định là '1111')
  const [createPassword, setCreatePassword] = useState('1111');
  // State lưu vai trò phân quyền được chọn cho tài khoản mới (mặc định là 'STUDENT')
  const [createRole, setCreateRole] = useState('STUDENT');
  // State lưu giới tính được chọn cho tài khoản mới (mặc định là 'Nam')
  const [createGender, setCreateGender] = useState('Nam');
  // State lưu số điện thoại liên hệ nhập trong biểu mẫu tạo mới
  const [createPhone, setCreatePhone] = useState('');
  // State lưu ngày sinh nhập trong biểu mẫu tạo mới
  const [createDob, setCreateDob] = useState('');
  // State lưu mã lớp danh nghĩa được chọn cho sinh viên trong biểu mẫu tạo mới
  const [createClassGroupId, setCreateClassGroupId] = useState('');
  // State lưu mã Khoa/Viện được chọn trong biểu mẫu tạo mới
  const [createDepartmentId, setCreateDepartmentId] = useState('');
  // State quản lý trạng thái đang gửi yêu cầu khởi tạo tài khoản mới lên máy chủ
  const [creating, setCreating] = useState(false);

  // Edit Modal State
  // State điều khiển trạng thái đóng/mở hộp thoại (modal) chỉnh sửa thông tin người dùng
  const [showEditModal, setShowEditModal] = useState(false);
  // State lưu đối tượng người dùng hiện đang được chọn để chỉnh sửa thông tin
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  // State lưu mã sinh viên / giảng viên đang chỉnh sửa trong biểu mẫu cập nhật
  const [editStudentCode, setEditStudentCode] = useState('');
  // State lưu họ và tên người dùng đang chỉnh sửa trong biểu mẫu cập nhật
  const [editName, setEditName] = useState('');
  // State lưu địa chỉ email hệ thống đang chỉnh sửa trong biểu mẫu cập nhật
  const [editEmail, setEditEmail] = useState('');
  // State lưu vai trò người dùng đang chỉnh sửa trong biểu mẫu cập nhật
  const [editRole, setEditRole] = useState('STUDENT');
  // State lưu giới tính người dùng đang chỉnh sửa trong biểu mẫu cập nhật
  const [editGender, setEditGender] = useState('Nam');
  // State lưu số điện thoại người dùng đang chỉnh sửa trong biểu mẫu cập nhật
  const [editPhone, setEditPhone] = useState('');
  // State lưu ngày sinh người dùng đang chỉnh sửa trong biểu mẫu cập nhật
  const [editDob, setEditDob] = useState('');
  // State lưu mã lớp danh nghĩa của sinh viên đang chỉnh sửa trong biểu mẫu cập nhật
  const [editClassGroupId, setEditClassGroupId] = useState('');
  // State lưu mã Khoa/Viện đang chỉnh sửa trong biểu mẫu cập nhật
  const [editDepartmentId, setEditDepartmentId] = useState('');
  // State lưu trạng thái hoạt động của tài khoản (true: hoạt động, false: vô hiệu hóa) trong biểu mẫu cập nhật
  const [editStatus, setEditStatus] = useState(true);
  // State quản lý trạng thái đang gửi yêu cầu cập nhật thông tin người dùng lên máy chủ
  const [updating, setUpdating] = useState(false);

  // Reset Password Modal & Confirmation Modal State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showConfirmPasswordModal, setShowConfirmPasswordModal] = useState(false);
  const [passwordTargetUser, setPasswordTargetUser] = useState<UserData | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Bulk Excel Import Users Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importingUsers, setImportingUsers] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    failedCount: number;
    totalRows: number;
    errors: string[];
    message: string;
  } | null>(null);
  const [importError, setImportError] = useState('');

  /**
   * Hàm tải danh sách toàn bộ người dùng và danh sách lớp danh nghĩa từ máy chủ.
   * Cách thức hoạt động: Bật cờ `loading`, sử dụng `Promise.all` gọi đồng thời API `GET /admin/users`
   * và `classService.getNominalClasses()`, cập nhật dữ liệu nhận được vào state `users` và `nominalClasses`,
   * ghi log nếu có lỗi xảy ra và tắt `loading` sau khi hoàn tất.
   * Tác giả: baodang96
   */
  const fetchUsers = () => {
    setLoading(true);
    Promise.all([
      api.get<UserData[]>('/admin/users'),
      classService.getNominalClasses().catch(() => []),
      classService.getDepartments().catch(() => []),
    ])
      .then(([usersRes, nomRes, deptRes]) => {
        setUsers(usersRes.data);
        setNominalClasses(nomRes);
        setDepartments(deptRes);
      })
      .catch((err) => console.error('Lỗi khi lấy dữ liệu người dùng:', err))
      .finally(() => setLoading(false));
  };

  /**
   * Hook useEffect khởi chạy một lần duy nhất khi component được gắn (mount) lên giao diện để tải dữ liệu người dùng ban đầu.
   * Cách thức hoạt động: Gọi hàm `fetchUsers()` ngay sau lần render đầu tiên.
   * Tác giả: baodang96
   */
  useEffect(() => {
    fetchUsers();
  }, []);

  /**
   * Hàm xử lý sự kiện gửi biểu mẫu (submit form) khởi tạo tài khoản người dùng mới.
   * Cách thức hoạt động:
   * - Ngăn hành vi tải lại trang mặc định của form (`e.preventDefault()`) và kiểm tra tính hợp lệ của các trường bắt buộc (Họ tên, Email, Mã SV/GV).
   * - Bật trạng thái `creating`, gửi yêu cầu `POST /admin/users` kèm thông tin tài khoản (nếu để trống mật khẩu sẽ dùng mặc định '1111', chỉ gán lớp danh nghĩa nếu vai trò là 'STUDENT').
   * - Sau khi tạo thành công, hiển thị thông báo, đóng modal, đặt lại toàn bộ các state của form về mặc định và gọi `fetchUsers()` để làm mới danh sách.
   * Tác giả: baodang96
   */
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
        departmentId: createDepartmentId || '',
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
      setCreateDepartmentId('');
      fetchUsers();
    } catch (err: any) {
      console.error('Lỗi tạo người dùng:', err);
      alert(err.response?.data?.message || 'Không thể khởi tạo người dùng!');
    } finally {
      setCreating(false);
    }
  };

  /**
   * Hàm mở hộp thoại chỉnh sửa và nạp dữ liệu hiện tại của người dùng được chọn vào các trường của biểu mẫu cập nhật.
   * Cách thức hoạt động: Nhận đối tượng người dùng `u` (`UserData`), gán thông tin chi tiết của `u` vào `editingUser`
   * cùng các state `edit...` tương ứng, sau đó bật `showEditModal` lên `true` để hiển thị modal.
   * Tác giả: baodang96
   */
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
    setEditDepartmentId(u.departmentId != null ? String(u.departmentId) : '');
    setEditStatus(u.status !== false);
    setShowEditModal(true);
  };

  /**
   * Hàm xử lý sự kiện gửi biểu mẫu (submit form) lưu thông tin chỉnh sửa của người dùng.
   * Cách thức hoạt động:
   * - Ngăn hành vi submit mặc định, kiểm tra sự tồn tại của `editingUser` và tính hợp lệ của Họ tên, Email.
   * - Bật cờ `updating`, gửi yêu cầu `PUT /admin/users/${editingUser.id}` với dữ liệu đã chỉnh sửa lên máy chủ.
   * - Khi thành công, thông báo kết quả, đóng modal chỉnh sửa, xóa `editingUser` và gọi `fetchUsers()` để cập nhật lại bảng dữ liệu.
   * Tác giả: baodang96
   */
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
        departmentId: editDepartmentId || '',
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

  /**
   * Hàm thực hiện xóa mềm (vô hiệu hóa) tài khoản người dùng bằng cách chuyển trạng thái `status` sang `false`.
   * Cách thức hoạt động: Nhận đối tượng người dùng `u`, hiển thị hộp thoại xác nhận `window.confirm`; nếu quản trị viên đồng ý
   * thì gọi API `DELETE /admin/users/${u.id}`, thông báo kết quả thành công và tải lại danh sách người dùng qua `fetchUsers()`.
   * Tác giả: baodang96
   */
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

  const openPasswordModal = (u: UserData) => {
    setPasswordTargetUser(u);
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setShowConfirmPasswordModal(false);
    setShowPasswordModal(true);
  };

  const closePasswordFlow = () => {
    setShowPasswordModal(false);
    setShowConfirmPasswordModal(false);
    setPasswordTargetUser(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
  };

  const handlePasswordFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) {
      setPasswordError('Vui lòng nhập mật khẩu mới!');
      return;
    }
    if (newPassword.length < 4) {
      setPasswordError('Mật khẩu mới phải có ít nhất 4 ký tự!');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Mật khẩu nhập lại không khớp!');
      return;
    }
    setPasswordError('');
    setShowConfirmPasswordModal(true);
  };

  const handleConfirmResetPassword = async () => {
    if (!passwordTargetUser) return;
    setUpdatingPassword(true);
    try {
      await api.put(`/admin/users/${passwordTargetUser.id}/password`, {
        newPassword,
      });
      alert(`Đã cập nhật mật khẩu thành công cho: ${passwordTargetUser.name}`);
      closePasswordFlow();
      fetchUsers();
    } catch (err: any) {
      console.error('Lỗi cập nhật mật khẩu:', err);
      setShowConfirmPasswordModal(false);
      setPasswordError(err.response?.data?.message || 'Không thể cập nhật mật khẩu!');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const openImportModal = () => {
    setImportFile(null);
    setImportResult(null);
    setImportError('');
    setShowImportModal(true);
  };

  const handleDownloadUserTemplate = async () => {
    setDownloadingTemplate(true);
    setImportError('');
    try {
      const response = await api.get('/admin/users/import-template', {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'mau_nhap_danh_sach_nguoi_dung.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Lỗi tải tệp Excel mẫu:', err);
      setImportError(err.response?.data?.message || 'Không thể tải tệp Excel mẫu!');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleImportUsersExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      setImportError('Vui lòng chọn tệp Excel (.xlsx hoặc .xls) trước khi nhập!');
      return;
    }

    setImportingUsers(true);
    setImportError('');
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', importFile);

      const response = await api.post('/admin/users/import-excel', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(response.data);
      if (response.data?.importedCount > 0) {
        fetchUsers();
      }
    } catch (err: any) {
      console.error('Lỗi nhập danh sách người dùng:', err);
      setImportError(err.response?.data?.message || 'Không thể nhập danh sách người dùng từ tệp Excel!');
    } finally {
      setImportingUsers(false);
    }
  };

  // Biến lưu danh sách người dùng sau khi đã lọc kết hợp theo vai trò, trạng thái tài khoản và từ khóa tìm kiếm
  const filtered = users.filter((u) => {
    // Biến kiểm tra vai trò của tài khoản có khớp với bộ lọc vai trò hiện tại hay không
    const matchesRole = filter === 'ALL' || u.role === filter;
    // Biến kiểm tra trạng thái hoạt động của tài khoản có khớp với bộ lọc trạng thái đang chọn hay không
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && u.status !== false) ||
      (statusFilter === 'INACTIVE' && u.status === false);
    // Biến kiểm tra họ tên, email, mã định danh hoặc ID người dùng có chứa chuỗi tìm kiếm hay không
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.studentCode && u.studentCode.toLowerCase().includes(search.toLowerCase())) ||
      String(u.id).includes(search);
    return matchesRole && matchesStatus && matchesSearch;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / USERS_PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedUsers = filtered.slice(
    (safeCurrentPage - 1) * USERS_PAGE_SIZE,
    safeCurrentPage * USERS_PAGE_SIZE
  );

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
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openImportModal}
              className="btn-secondary text-xs py-2.5 px-4 flex items-center gap-2 shadow-sm hover:scale-105 transition-transform cursor-pointer border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Nhập Danh Sách Người Dùng
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2 shadow-md hover:scale-105 transition-transform cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Thêm Người Dùng Mới
            </button>
          </div>
        )}
      </div>

      {/* Control Bar: Filter Tabs & Search Bar */}
      <div className="glass-card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Role Tabs */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1 overflow-x-auto">
            {['ALL', 'ADMIN', 'LECTURER', 'STUDENT'].map((role) => {
              // Biến đếm tổng số tài khoản thuộc từng nhóm vai trò để hiển thị trên nút tab lọc
              const count = role === 'ALL' ? users.length : users.filter((u) => u.role === role).length;
              // Biến xác định nhãn tiếng Việt hiển thị tương ứng với từng mã vai trò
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
            <option value="ACTIVE"> Đang hoạt động (Status = true)</option>
            <option value="INACTIVE"> Đã vô hiệu / xóa (Status = false)</option>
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
                <th className="px-4 py-3.5 text-center">Khoa / Viện</th>
                <th className="px-4 py-3.5 text-center">Trạng Thái</th>
                <th className="px-4 py-3.5 text-center">Cập Nhật Cuối</th>
                <th className="px-5 py-3.5 text-right">Quản Lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-iuh-100 font-medium">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-slate-400">
                    Không tìm thấy người dùng nào phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  // Biến cờ kiểm tra xem tài khoản người dùng ở dòng hiện tại có đang hoạt động (status !== false) hay không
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
                               {u.classGroupName}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa gán</span>
                          )
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {u.departmentName ? (
                          <span className="font-semibold text-[#022448] bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200 inline-block max-w-[170px] truncate" title={u.departmentName}>
                            {u.departmentName}
                          </span>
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
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-[#0055c9] text-[#0055c9] hover:text-white rounded-lg text-xs font-bold transition-all border border-blue-200 whitespace-nowrap"
                            >
                              Sửa
                            </button>

                            <button
                              type="button"
                              onClick={() => openPasswordModal(u)}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white rounded-lg text-xs font-bold transition-all border border-amber-200 whitespace-nowrap"
                              title="Cập nhật lại mật khẩu cho tài khoản này"
                            >
                              Cập nhật mật khẩu
                            </button>

                            {isActive && (
                              <button
                                type="button"
                                onClick={() => handleSoftDelete(u)}
                                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white rounded-lg text-xs font-bold transition-all border border-rose-200 whitespace-nowrap"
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
        <PaginationBar
          currentPage={safeCurrentPage}
          totalItems={filtered.length}
          pageSize={USERS_PAGE_SIZE}
          itemLabel="người dùng"
          onPageChange={setCurrentPage}
        />
      </div>

      {/* MODAL 1: THÊM NGƯỜI DÙNG MỚI */}
      {showCreateModal && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] space-y-5">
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

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Khoa / Viện
                </label>
                <select
                  value={createDepartmentId}
                  onChange={(e) => setCreateDepartmentId(e.target.value)}
                  className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                >
                  <option value="">-- Chọn Khoa / Viện hoặc để trống --</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>

              {createRole === 'STUDENT' && (
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Lớp Danh Nghĩa (Lớp sinh hoạt cố định)
                  </label>
                  <select
                    value={createClassGroupId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCreateClassGroupId(val);
                      if (!createDepartmentId && val) {
                        const matched = nominalClasses.find((nc) => String(nc.id) === val);
                        if (matched?.departmentId) {
                          setCreateDepartmentId(String(matched.departmentId));
                        }
                      }
                    }}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="">-- Chọn hoặc để trống --</option>
                    {nominalClasses.map((nc) => (
                      <option key={nc.id} value={nc.id}>
                         {nc.name} {nc.departmentName ? `(${nc.departmentName})` : ''}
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
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] space-y-5">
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

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Khoa / Viện
                </label>
                <select
                  value={editDepartmentId}
                  onChange={(e) => setEditDepartmentId(e.target.value)}
                  className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                >
                  <option value="">-- Chọn Khoa / Viện hoặc để trống --</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>

              {editRole === 'STUDENT' && (
                <div>
                  <label className="block text-xs font-extrabold text-[#022448] mb-1">
                    Lớp Danh Nghĩa (Lớp sinh hoạt cố định)
                  </label>
                  <select
                    value={editClassGroupId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditClassGroupId(val);
                      if (!editDepartmentId && val) {
                        const matched = nominalClasses.find((nc) => String(nc.id) === val);
                        if (matched?.departmentId) {
                          setEditDepartmentId(String(matched.departmentId));
                        }
                      }
                    }}
                    className="input-field font-bold bg-[#f8fafc] cursor-pointer"
                  >
                    <option value="">-- Chọn hoặc để trống --</option>
                    {nominalClasses.map((nc) => (
                      <option key={nc.id} value={nc.id}>
                         {nc.name} {nc.departmentName ? `(${nc.departmentName})` : ''}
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
                  <option value="true"> Hoạt động (Status = true)</option>
                  <option value="false"> Vô hiệu hóa / Đã xóa (Status = false)</option>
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
      {/* MODAL 3: CẬP NHẬT MẬT KHẨU NGƯỜI DÙNG */}
      {showPasswordModal && passwordTargetUser && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
              <h2 className="text-lg font-black text-[#022448] flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-amber-500" />
                Cập Nhật Mật Khẩu
              </h2>
              <button
                type="button"
                onClick={closePasswordFlow}
                className="text-slate-400 hover:text-[#022448] font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#f0f4fc] rounded-2xl p-3.5 border border-iuh-100">
              <p className="text-xs font-extrabold text-[#022448]">{passwordTargetUser.name}</p>
              <p className="text-[11px] text-slate-500 font-mono mt-0.5">{passwordTargetUser.email}</p>
            </div>

            <form onSubmit={handlePasswordFormSubmit} className="space-y-4 text-xs font-medium">
              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Mật khẩu mới (*)
                </label>
                <input
                  type="password"
                  placeholder="Nhập mật khẩu mới (tối thiểu 4 ký tự)"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  className="input-field font-bold bg-[#f8fafc]"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1">
                  Nhập lại mật khẩu (*)
                </label>
                <input
                  type="password"
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmNewPassword}
                  onChange={(e) => {
                    setConfirmNewPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  className="input-field font-bold bg-[#f8fafc]"
                  required
                />
              </div>

              {passwordError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {passwordError}
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-iuh-100">
                <button
                  type="button"
                  onClick={closePasswordFlow}
                  className="btn-secondary flex-1 py-2.5 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
                >
                  OK
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 4: XÁC NHẬN CẬP NHẬT MẬT KHẨU */}
      {showConfirmPasswordModal && passwordTargetUser && createPortal(
        <div className="fixed inset-0 bg-[#022448]/70 backdrop-blur-sm flex items-center justify-center z-[10000] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-amber-200 animate-scale-up text-[#022448] space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 font-black text-lg">
                !
              </div>
              <div className="flex-1">
                <h3 className="text-base font-black text-[#022448] leading-snug">
                  Cập nhật mật khẩu cho {passwordTargetUser.name}
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Bạn có chắc chắn muốn đổi mật khẩu cho tài khoản{' '}
                  <span className="font-mono font-bold text-[#022448]">{passwordTargetUser.email}</span>?
                </p>
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={updatingPassword}
                onClick={() => setShowConfirmPasswordModal(false)}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={updatingPassword}
                onClick={handleConfirmResetPassword}
                className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
              >
                {updatingPassword ? 'Đang cập nhật...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* MODAL 5: NHẬP DANH SÁCH NGƯỜI DÙNG TỪ EXCEL */}
      {showImportModal && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
              <h2 className="text-lg font-black text-[#022448] flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                Nhập Danh Sách Người Dùng (Excel)
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-[#022448] font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#f0f4fc] rounded-2xl p-4 border border-iuh-100 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-[#022448]">Tệp Excel mẫu chuẩn bảng users</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Gồm các cột: <span className="font-mono font-semibold text-[#0055c9]">student_code, name, email, password, role, gender, phone, dob, class_group_id, department_id</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadUserTemplate}
                  disabled={downloadingTemplate}
                  className="shrink-0 px-3 py-2 bg-white hover:bg-[#0055c9] text-[#0055c9] hover:text-white border border-blue-200 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  {downloadingTemplate ? 'Đang tải...' : 'Tải file Excel mẫu'}
                </button>
              </div>
              <p className="text-[10px] text-slate-500">
                * Hệ thống tự sinh <span className="font-mono">id, status, created_at, updated_at</span>. File mẫu có kèm sheet <strong>HuongDan</strong> chứa danh sách ID Khoa/Viện và Lớp danh nghĩa hiện có.
              </p>
            </div>

            <form onSubmit={handleImportUsersExcel} className="space-y-4 text-xs font-medium">
              <div>
                <label className="block text-xs font-extrabold text-[#022448] mb-1.5">
                  Chọn tệp Excel (.xlsx, .xls) (*)
                </label>
                <label className="flex flex-col items-center justify-center w-full p-5 border-2 border-dashed border-iuh-200 rounded-2xl bg-[#f8fafc] hover:bg-[#f0f4fc] cursor-pointer transition-colors">
                  <svg className="w-8 h-8 text-[#0055c9] mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span className="text-xs font-bold text-[#022448]">
                    {importFile ? importFile.name : 'Nhấn để chọn tệp Excel từ máy tính'}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1">
                    {importFile
                      ? `${(importFile.size / 1024).toFixed(1)} KB`
                      : 'Hỗ trợ định dạng .xlsx và .xls'}
                  </span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setImportFile(f);
                      setImportError('');
                      setImportResult(null);
                    }}
                  />
                </label>
              </div>

              {importError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {importError}
                </div>
              )}

              {importResult && (
                <div className={`p-4 rounded-2xl border space-y-2 ${
                  importResult.failedCount > 0
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-emerald-50 border-emerald-200'
                }`}>
                  <p className={`text-xs font-extrabold ${
                    importResult.failedCount > 0 ? 'text-amber-800' : 'text-emerald-800'
                  }`}>
                    {importResult.message}
                  </p>
                  <div className="flex items-center gap-3 text-[11px] font-bold">
                    <span className="text-emerald-700">Thành công: {importResult.importedCount}</span>
                    <span className="text-rose-600">Lỗi: {importResult.failedCount}</span>
                    <span className="text-slate-500">Tổng dòng: {importResult.totalRows}</span>
                  </div>
                  {importResult.errors && importResult.errors.length > 0 && (
                    <div className="max-h-36 overflow-y-auto bg-white/80 rounded-xl p-2.5 border border-amber-200 space-y-1">
                      {importResult.errors.map((errMsg, idx) => (
                        <p key={idx} className="text-[11px] text-rose-700">
                          • {errMsg}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-iuh-100">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="btn-secondary flex-1 py-2.5 text-xs font-bold"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={importingUsers || !importFile}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md disabled:opacity-50"
                >
                  {importingUsers ? 'Đang Nhập...' : 'Nhập Danh Sách'}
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
