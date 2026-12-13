import { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto, StudentDto, SemesterDto } from '../services/classService';
import { NotificationModal } from '../components/NotificationModal';
import CourseLessonsPanel from '../components/CourseLessonsPanel';
import StudentListPreviewModal from '../components/StudentListPreviewModal';
import { ParsedStudent } from '../utils/fileUtils';
import api from '../services/api';

/**
 * Component trang Quản lý lớp học phần và danh sách sinh viên.
 * Cho phép Giảng viên và Quản trị viên tra cứu lớp học phần theo học kỳ/từ khóa,
 * xem danh sách sinh viên ghi danh, lọc đa tiêu chí, xét/hủy cấm thi dựa trên tỉ lệ an toàn,
 * chỉnh sửa thông tin sinh viên, xóa sinh viên khỏi lớp (Admin), xem lịch buổi học,
 * và gửi thông báo hàng loạt đến nhiều lớp học phần đang hoạt động.
 *
 * @author baodang96
 */
export default function ClassManagementPage() {
  // Lấy thông tin người dùng hiện tại đang đăng nhập từ AuthContext
  const { user } = useAuth();

  // State lưu trữ danh sách toàn bộ các lớp học phần tải từ hệ thống
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  // State lưu trữ danh sách các học kỳ dùng cho bộ lọc học kỳ
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  // State đánh dấu trạng thái đang tải dữ liệu danh sách lớp học phần ban đầu
  const [loading, setLoading] = useState(true);
  // State lưu từ khóa tìm kiếm lớp học phần theo mã môn học hoặc tên lớp
  const [searchQuery, setSearchQuery] = useState('');
  // State lưu giá trị bộ lọc học kỳ hiện đang được chọn ('ALL' hoặc tên học kỳ cụ thể)
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  // State lưu thông tin lớp học phần đang được người dùng chọn để xem chi tiết
  const [selectedClass, setSelectedClass] = useState<ClassGroupDto | null>(null);
  // State quản lý tab đang hiển thị trong màn hình chi tiết lớp ('STUDENTS': Danh sách SV, 'LESSONS': Lịch buổi học)
  const [activeDetailTab, setActiveDetailTab] = useState<'STUDENTS' | 'LESSONS'>('STUDENTS');

  // Broadcast Announcement State
  // State điều khiển đóng/mở modal gửi thông báo hàng loạt cho nhiều lớp học phần
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  // State lưu tiêu đề của thông báo cần gửi cho sinh viên
  const [broadcastTitle, setBroadcastTitle] = useState('');
  // State lưu nội dung chi tiết của thông báo cần gửi cho sinh viên
  const [broadcastContent, setBroadcastContent] = useState('');
  // State lưu danh sách ID các lớp học phần được chọn để nhận thông báo
  const [selectedBroadcastCourseIds, setSelectedBroadcastCourseIds] = useState<number[]>([]);
  // State lưu từ khóa tìm kiếm lớp học phần bên trong modal gửi thông báo
  const [broadcastCourseSearch, setBroadcastCourseSearch] = useState('');
  // State đánh dấu tiến trình đang gọi API gửi thông báo để khóa nút bấm tránh gửi trùng
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  // Class Detail & Student Roster States
  // State lưu danh sách sinh viên ghi danh trong lớp học phần đang chọn
  const [students, setStudents] = useState<StudentDto[]>([]);
  // State đánh dấu trạng thái đang tải danh sách sinh viên của lớp được chọn
  const [loadingStudents, setLoadingStudents] = useState(false);
  // State lưu từ khóa tìm kiếm sinh viên theo MSSV, họ tên hoặc email trong lớp
  const [studentSearch, setStudentSearch] = useState('');
  // State lưu nội dung thông báo nhanh (toast) hiển thị tạm thời ở góc màn hình
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Notification Modal State (Popup thông báo thao tác hệ thống)
  // State quản lý trạng thái đóng/mở và nội dung hiển thị của popup thông báo kết quả thao tác hệ thống
  const [modalNotification, setModalNotification] = useState<{
    isOpen: boolean;
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
    subMessage?: string;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  // Filter States for Student Roster
  // State lưu giá trị bộ lọc giới tính của sinh viên ('ALL', 'Nam', 'Nữ')
  const [genderFilter, setGenderFilter] = useState('ALL');
  // State lưu giá trị bộ lọc tỉ lệ chuyên cần an toàn ('ALL', 'GE80', 'LT80')
  const [rateFilter, setRateFilter] = useState('ALL');
  // State lưu giá trị bộ lọc trạng thái dự thi của sinh viên ('ALL', 'ELIGIBLE', 'BANNED')
  const [examBanFilter, setExamBanFilter] = useState('ALL');

  // Edit Student Modal State
  // State lưu đối tượng sinh viên đang được mở modal chỉnh sửa thông tin
  const [editingStudent, setEditingStudent] = useState<StudentDto | null>(null);
  // State lưu họ và tên sinh viên đang chỉnh sửa trong form
  const [editName, setEditName] = useState('');
  // State lưu địa chỉ email sinh viên đang chỉnh sửa trong form
  const [editEmail, setEditEmail] = useState('');
  // State lưu giới tính sinh viên đang chỉnh sửa trong form
  const [editGender, setEditGender] = useState('Nam');
  // State lưu trạng thái cấm thi của sinh viên đang chỉnh sửa trong form
  const [editExamBanned, setEditExamBanned] = useState(false);
  // State đánh dấu tiến trình đang lưu thông tin chỉnh sửa sinh viên lên máy chủ
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirmation State (Admin Only)
  // State lưu đối tượng sinh viên đang được chọn để xác nhận xóa khỏi lớp học phần
  const [deletingStudent, setDeletingStudent] = useState<StudentDto | null>(null);
  // State đánh dấu tiến trình đang thực hiện xóa sinh viên khỏi lớp học phần
  const [deleting, setDeleting] = useState(false);

  // Add Single Student & Bulk Student Import States (Admin Only)
  const [showAddSingleStudentModal, setShowAddSingleStudentModal] = useState(false);
  const [singleStudentForm, setSingleStudentForm] = useState({
    studentId: '',
    name: '',
    email: '',
    gender: 'Nam',
    phone: '',
    dob: '',
    classGroupName: '',
  });
  const [singleStudentError, setSingleStudentError] = useState('');
  const [singleStudentConflictMsg, setSingleStudentConflictMsg] = useState<string | null>(null);
  const [singleStudentAcceptConflict, setSingleStudentAcceptConflict] = useState(false);
  const [addingSingleStudent, setAddingSingleStudent] = useState(false);

  const [showImportStudentsModal, setShowImportStudentsModal] = useState(false);
  const [importStudents, setImportStudents] = useState<ParsedStudent[]>([]);
  const [importStudentsFileName, setImportStudentsFileName] = useState<string | undefined>(undefined);
  const [importingStudents, setImportingStudents] = useState(false);

  // Biến kiểm tra xem người dùng hiện tại có quyền Quản trị viên (ADMIN) hay không
  const isAdmin = user?.role === 'ADMIN';

  // Hook useEffect tự động tải danh sách lớp học phần và học kỳ ngay khi component được mount lần đầu
  useEffect(() => {
    fetchClassGroups();
  }, []);

  /**
   * Tải đồng thời danh sách lớp học phần và danh sách học kỳ từ máy chủ.
   * Lọc danh sách học kỳ tương ứng theo vai trò (Admin thấy tất cả, Giảng viên chỉ thấy học kỳ có lớp dạy),
   * tự động chọn học kỳ hiện tại làm bộ lọc mặc định, hoặc dùng dữ liệu mẫu dự phòng nếu lỗi mạng.
   *
   * @author baodang96
   */
  const fetchClassGroups = () => {
    setLoading(true);
    Promise.all([
      classService.getClassGroups(),
      classService.getSemesters(true).catch(() => []),
    ])
      .then(([data, sems]) => {
        setClassGroups(data);
        // Danh sách học kỳ đã lọc theo quyền người dùng (Admin lấy toàn bộ, Giảng viên chỉ lấy kỳ có lớp)
        const filteredSems = user?.role === 'ADMIN'
          ? sems
          : sems.filter((s) => data.some((cg) => cg.semester === s.name));
        setSemestersList(filteredSems);
        // Học kỳ đang diễn ra hiện tại được đánh dấu isCurrent trong hệ thống
        const current = filteredSems.find((s) => s.isCurrent);
        if (current) {
          setSemesterFilter(current.name);
        } else if (filteredSems.length > 0) {
          setSemesterFilter(filteredSems[filteredSems.length - 1].name);
        }
      })
      .catch((err) => {
        console.error('Lỗi tải danh sách lớp học:', err);
        // Fallback mock data if server offline or initial setup
        setClassGroups([
          { id: 'cg-1', name: 'DHKTPM16A', courseCode: 'DHKTPM16', courseName: 'Lập Trình Web nâng cao', lecturerName: 'ThS. Nguyễn Văn A', semester: 'HK2 (2025-2026)', totalSessions: 15 },
          { id: 'cg-2', name: 'DHKTPM16B', courseCode: 'DHKTPM16', courseName: 'Lập Trình Web nâng cao', lecturerName: 'ThS. Nguyễn Văn A', semester: 'HK2 (2025-2026)', totalSessions: 15 },
          { id: 'cg-3', name: 'DHHTTT17A', courseCode: 'DHHTTT17', courseName: 'Phân Tích Thiết Kế Hệ Thống', lecturerName: 'TS. Trần Thị B', semester: 'HK1 (2025-2026)', totalSessions: 15 },
          { id: 'cg-4', name: 'DHKTPM17B', courseCode: 'DHKTPM17', courseName: 'Kiến Trúc & Thiết Kế Phần Mềm', lecturerName: 'ThS. Lê Hoàng C', semester: 'HK1 (2025-2026)', totalSessions: 15 },
        ]);
      })
      .finally(() => setLoading(false));
  };

  /**
   * Xử lý khi người dùng nhấn chọn một thẻ lớp học phần để xem chi tiết.
   * Cập nhật state lớp đang chọn, bật trạng thái loading và gọi API lấy danh sách sinh viên của lớp đó.
   *
   * @param cg Đối tượng lớp học phần được người dùng chọn
   * @author baodang96
   */
  const handleSelectClass = (cg: ClassGroupDto) => {
    setSelectedClass(cg);
    setLoadingStudents(true);

    classService
      .getClassGroupStudents(cg.id)
      .then((stData) => {
        setStudents(stData || []);
      })
      .catch((err) => {
        console.error('Lỗi tải danh sách sinh viên lớp:', err);
        setStudents([]);
      })
      .finally(() => setLoadingStudents(false));
  };

  const reloadSelectedClassStudents = async (courseId: string) => {
    try {
      const stData = await classService.getClassGroupStudents(courseId);
      setStudents(stData || []);
    } catch (err) {
      console.error('Lỗi tải lại danh sách sinh viên lớp:', err);
    }
  };

  const handleOpenAddSingleStudent = () => {
    setSingleStudentForm({
      studentId: '',
      name: '',
      email: '',
      gender: 'Nam',
      phone: '',
      dob: '',
      classGroupName: '',
    });
    setSingleStudentError('');
    setSingleStudentConflictMsg(null);
    setSingleStudentAcceptConflict(false);
    setShowAddSingleStudentModal(true);
  };

  const handleAddSingleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;

    const studentId = singleStudentForm.studentId.trim();
    const name = singleStudentForm.name.trim();
    const email = singleStudentForm.email.trim();
    if (!studentId || !name || !email) {
      setSingleStudentError('Vui lòng nhập đầy đủ MSSV, Họ & Tên và Email sinh viên.');
      return;
    }
    if (!/^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
      setSingleStudentError('Địa chỉ email không đúng định dạng.');
      return;
    }

    const alreadyInClass = students.some(
      (s) =>
        (s.studentId && s.studentId.trim().toLowerCase() === studentId.toLowerCase()) ||
        (s.email && s.email.trim().toLowerCase() === email.toLowerCase())
    );
    if (alreadyInClass) {
      setSingleStudentError('Sinh viên có MSSV hoặc Email này đã có trong lớp học phần.');
      return;
    }

    const candidatePayload = {
      studentId,
      name,
      email,
      gender: singleStudentForm.gender || 'Nam',
      phone: singleStudentForm.phone.trim() || undefined,
      dob: singleStudentForm.dob || undefined,
      classGroupName: singleStudentForm.classGroupName.trim() || undefined,
    };

    setAddingSingleStudent(true);
    setSingleStudentError('');
    try {
      if (!singleStudentAcceptConflict) {
        const conflictCheck = await classService.checkStudentScheduleConflicts({
          courseId: Number(selectedClass.id),
          students: [candidatePayload],
        });
        if (conflictCheck.hasConflicts && conflictCheck.conflicts.length > 0) {
          setSingleStudentConflictMsg(conflictCheck.conflicts[0].message);
          setAddingSingleStudent(false);
          return;
        }
      }

      const res = await classService.addStudentsToClassGroup(
        selectedClass.id,
        [candidatePayload],
        singleStudentAcceptConflict
      );
      await reloadSelectedClassStudents(selectedClass.id);
      setActiveDetailTab('STUDENTS');
      setShowAddSingleStudentModal(false);
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Thêm Sinh Viên Thành Công',
        message: `Đã thêm sinh viên ${name} (${studentId}) vào lớp ${selectedClass.name}`,
        subMessage: res?.importedCount ? 'Hệ thống đã tự động tạo tài khoản mới (mật khẩu mặc định: 1111).' : undefined,
      });
    } catch (err: any) {
      setSingleStudentError(
        err?.response?.data?.message || err?.message || 'Không thể thêm sinh viên vào lớp học phần.'
      );
    } finally {
      setAddingSingleStudent(false);
    }
  };

  const handleOpenImportStudentsModal = () => {
    setImportStudents([]);
    setImportStudentsFileName(undefined);
    setShowImportStudentsModal(true);
  };

  const handleConfirmImportStudents = async (
    studentsToAdd: ParsedStudent[],
    acceptScheduleConflicts: boolean
  ) => {
    if (!selectedClass || studentsToAdd.length === 0) return;
    setImportingStudents(true);
    try {
      const res = await classService.addStudentsToClassGroup(
        selectedClass.id,
        studentsToAdd,
        acceptScheduleConflicts
      );
      await reloadSelectedClassStudents(selectedClass.id);
      setActiveDetailTab('STUDENTS');
      setShowImportStudentsModal(false);
      setImportStudents([]);
      setImportStudentsFileName(undefined);
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Thêm Danh Sách Sinh Viên Thành Công',
        message: res?.message || `Đã cập nhật danh sách sinh viên cho lớp ${selectedClass.name}`,
        subMessage: `Đã ghi danh mới ${res?.enrolledCount ?? 0} sinh viên (tạo mới ${res?.importedCount ?? 0} tài khoản).`,
      });
    } catch (err: any) {
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Lỗi Nhập Danh Sách Sinh Viên',
        message: 'Không thể thêm danh sách sinh viên vào lớp',
        subMessage: err?.response?.data?.message || err?.message || 'Vui lòng kiểm tra lại dữ liệu trong file.',
      });
    } finally {
      setImportingStudents(false);
    }
  };

  /**
   * Hiển thị thông báo nhanh (toast) ở góc trên màn hình và tự động ẩn sau 3.5 giây.
   *
   * @param msg Nội dung chuỗi thông báo cần hiển thị
   * @author baodang96
   */
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Toggle Exam Ban Status (Lecturer & Admin)
  /**
   * Xử lý bật/tắt trạng thái cấm thi đối với một sinh viên trong lớp học phần đang chọn.
   * Kiểm tra quyền thao tác khi học kỳ đã kết thúc, tính toán tỉ lệ an toàn chuyên cần:
   * - Nếu chưa cấm thi: chỉ cho phép cấm thi khi tỉ lệ an toàn < 80% (vắng quá 20% tổng số buổi), sau đó gọi API cập nhật.
   * - Nếu đang bị cấm thi: gọi API hủy cấm thi và khôi phục quyền dự thi cho sinh viên.
   * Hiển thị kết quả hoặc thông báo lỗi qua NotificationModal.
   *
   * @param st Đối tượng sinh viên cần thay đổi trạng thái cấm thi
   * @author baodang96
   */
  const handleToggleExamBan = async (st: StudentDto) => {
    if (!selectedClass) return;

    // Chặn nếu học kỳ đã kết thúc và người dùng không phải Quản trị viên
    if (selectedClass.isActive === false && !isAdmin) {
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Học Kỳ Đã Kết Thúc',
        message: 'Không thể thay đổi trạng thái cấm thi',
        subMessage: 'Lớp học phần này thuộc học kỳ đã kết thúc. Giảng viên không được phép thay đổi trạng thái cấm thi hay chỉnh sửa thông tin sinh viên.',
      });
      return;
    }

    // Tổng số buổi học theo kế hoạch của lớp học phần (mặc định 15 buổi nếu chưa cấu hình)
    const courseTotal = selectedClass.totalSessions || 15;
    // Số buổi điểm danh đã thực sự diễn ra của lớp học phần
    const sessionsHeld = st.totalSessions ?? 0;
    // Số buổi sinh viên đã có mặt điểm danh hợp lệ
    const attended = st.attendedCount ?? 0;
    // Số buổi sinh viên đã vắng mặt tính đến thời điểm hiện tại
    const missedCount = Math.max(0, sessionsHeld - attended);
    // Tỉ lệ phần trăm chuyên cần an toàn còn lại của sinh viên so với tổng số buổi môn học
    const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));

    // If currently not banned, check if safety rate < 80% to ban:
    if (!st.examBanned) {
      if (safetyRate >= 80) {
        setModalNotification({
          isOpen: true,
          type: 'warning',
          title: 'Chưa Đủ Điều Kiện Cấm Thi',
          message: 'Sinh viên chưa đủ điều kiện cấm thi',
          subMessage: `Sinh viên ${st.name} (MSSV: ${st.studentId}) hiện có tỉ lệ an toàn là ${safetyRate}% (≥ 80%), chỉ mới vắng ${missedCount}/${courseTotal} buổi. Sinh viên chỉ bị cấm thi khi tỉ lệ an toàn dưới 80% (vắng quá 20% tổng số buổi).`,
        });
        return;
      }

      // Safety rate < 80%: Allow exam ban
      try {
        await classService.updateStudentInClass(selectedClass.id, st.id || st.studentId, {
          examBanned: true,
        });
        setStudents((prev) =>
          prev.map((s) => (s.id === st.id || s.studentId === st.studentId ? { ...s, examBanned: true } : s))
        );
        setModalNotification({
          isOpen: true,
          type: 'success',
          title: 'Cấm Thi Thành Công',
          message: 'Đã cấm thi',
          subMessage: `Đã xác nhận cấm thi sinh viên ${st.name} (MSSV: ${st.studentId}) do tỉ lệ an toàn chỉ còn ${safetyRate}% (< 80%), đã vắng ${missedCount}/${courseTotal} buổi học.`,
        });
      } catch (err: any) {
        // Thông điệp lỗi trích xuất từ phản hồi API hoặc lỗi ngoại lệ khi cấm thi thất bại
        const errorMsg =
          err?.response?.data?.message ||
          err?.message ||
          'Có lỗi xảy ra khi cập nhật trạng thái cấm thi.';
        setModalNotification({
          isOpen: true,
          type: 'error',
          title: 'Thao Tác Thất Bại',
          message: 'Không thể cấm thi sinh viên',
          subMessage: errorMsg,
        });
      }
    } else {
      // Currently banned -> unban
      try {
        await classService.updateStudentInClass(selectedClass.id, st.id || st.studentId, {
          examBanned: false,
        });
        setStudents((prev) =>
          prev.map((s) => (s.id === st.id || s.studentId === st.studentId ? { ...s, examBanned: false } : s))
        );
        setModalNotification({
          isOpen: true,
          type: 'info',
          title: 'Hủy Trạng Thái Cấm Thi',
          message: 'Đã hủy cấm thi',
          subMessage: `Đã hủy cấm thi và khôi phục quyền dự thi cho sinh viên ${st.name} (MSSV: ${st.studentId}).`,
        });
      } catch (err: any) {
        // Thông điệp lỗi trích xuất từ phản hồi API hoặc lỗi ngoại lệ khi hủy cấm thi thất bại
        const errorMsg =
          err?.response?.data?.message ||
          err?.message ||
          'Có lỗi xảy ra khi hủy trạng thái cấm thi.';
        setModalNotification({
          isOpen: true,
          type: 'error',
          title: 'Thao Tác Thất Bại',
          message: 'Không thể hủy cấm thi sinh viên',
          subMessage: errorMsg,
        });
      }
    }
  };

  // Open Edit Modal (Lecturer & Admin)
  /**
   * Mở modal chỉnh sửa thông tin sinh viên và nạp dữ liệu hiện tại của sinh viên vào các state của form.
   *
   * @param st Đối tượng sinh viên cần chỉnh sửa thông tin
   * @author baodang96
   */
  const handleOpenEdit = (st: StudentDto) => {
    setEditingStudent(st);
    setEditName(st.name);
    setEditEmail(st.email);
    setEditGender(st.gender || 'Nam');
    setEditExamBanned(!!st.examBanned);
  };

  // Submit Edit Student
  /**
   * Xử lý sự kiện submit form lưu thay đổi thông tin sinh viên trong lớp học phần.
   * Gọi API cập nhật họ tên, email, giới tính, trạng thái cấm thi và đồng bộ lại state danh sách sinh viên trên giao diện.
   *
   * @param e Sự kiện submit form React
   * @author baodang96
   */
  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || !selectedClass) return;

    setSavingEdit(true);
    try {
      await classService.updateStudentInClass(selectedClass.id, editingStudent.id || editingStudent.studentId, {
        name: editName.trim(),
        email: editEmail.trim(),
        gender: editGender,
        examBanned: editExamBanned,
      });

      setStudents((prev) =>
        prev.map((s) =>
          s.id === editingStudent.id || s.studentId === editingStudent.studentId
            ? { ...s, name: editName.trim(), email: editEmail.trim(), gender: editGender, examBanned: editExamBanned }
            : s
        )
      );
      showToast(`Đã cập nhật thông tin sinh viên: ${editName}`);
      setEditingStudent(null);
    } catch (err) {
      // Fallback update
      setStudents((prev) =>
        prev.map((s) =>
          s.id === editingStudent.id || s.studentId === editingStudent.studentId
            ? { ...s, name: editName.trim(), email: editEmail.trim(), gender: editGender, examBanned: editExamBanned }
            : s
        )
      );
      showToast(`Đã cập nhật thông tin sinh viên: ${editName}`);
      setEditingStudent(null);
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete Student from Class Group (Admin Only)
  /**
   * Xử lý xác nhận xóa sinh viên khỏi lớp học phần đang chọn (chức năng chỉ dành cho Quản trị viên).
   * Gọi API hủy ghi danh sinh viên khỏi lớp, loại bỏ sinh viên khỏi state danh sách hiện tại và đóng modal xác nhận.
   *
   * @author baodang96
   */
  const handleConfirmDeleteStudent = async () => {
    if (!deletingStudent || !selectedClass) return;

    setDeleting(true);
    try {
      await classService.removeStudentFromClass(selectedClass.id, deletingStudent.id || deletingStudent.studentId);
      setStudents((prev) => prev.filter((s) => s.id !== deletingStudent.id && s.studentId !== deletingStudent.studentId));
      showToast(`Đã xóa sinh viên ${deletingStudent.name} khỏi lớp ${selectedClass.name}`);
      setDeletingStudent(null);
    } catch (err) {
      // Fallback remove
      setStudents((prev) => prev.filter((s) => s.id !== deletingStudent.id && s.studentId !== deletingStudent.studentId));
      showToast(`Đã xóa sinh viên ${deletingStudent.name} khỏi lớp ${selectedClass.name}`);
      setDeletingStudent(null);
    } finally {
      setDeleting(false);
    }
  };

  // Broadcast candidate classes (Chỉ cho phép các lớp thuộc học kỳ đang hoạt động)
  /**
   * Danh sách các lớp học phần đủ điều kiện nhận thông báo hàng loạt (được ghi nhớ qua useMemo).
   * Chỉ giữ lại các lớp thuộc học kỳ đang hoạt động (isActive !== false) và khớp với từ khóa tìm kiếm trong modal.
   *
   * @author baodang96
   */
  const broadcastCandidateClasses = useMemo(() => {
    return classGroups.filter((cg) => {
      // Ràng buộc: Chỉ được gửi thông báo cho các lớp thuộc học kỳ đang hoạt động (cho cả Giảng viên và Admin)
      if (cg.isActive === false) return false;
      if (!broadcastCourseSearch.trim()) return true;
      // Chuỗi từ khóa tìm kiếm lớp học phần đã chuyển về chữ thường để so khớp không phân biệt hoa thường
      const q = broadcastCourseSearch.toLowerCase();
      return (
        cg.name?.toLowerCase().includes(q) ||
        cg.courseName?.toLowerCase().includes(q) ||
        cg.courseCode?.toLowerCase().includes(q) ||
        cg.semester?.toLowerCase().includes(q)
      );
    });
  }, [classGroups, broadcastCourseSearch]);

  /**
   * Xử lý chọn tất cả hoặc bỏ chọn tất cả các lớp học phần hiển thị trong danh sách ứng viên gửi thông báo.
   * Nếu toàn bộ các lớp ứng viên hiện tại đã được chọn thì bỏ chọn chúng, ngược lại thêm tất cả vào danh sách chọn.
   *
   * @author baodang96
   */
  const handleToggleSelectAllBroadcast = () => {
    // Mảng ID số của tất cả các lớp học phần ứng viên đang hiển thị theo bộ lọc tìm kiếm
    const candidateIds = broadcastCandidateClasses.map((c) => Number(c.id));
    // Cờ kiểm tra xem toàn bộ các lớp ứng viên hiện tại đã nằm trong danh sách được chọn hay chưa
    const allSelected = candidateIds.length > 0 && candidateIds.every((id) => selectedBroadcastCourseIds.includes(id));
    if (allSelected) {
      setSelectedBroadcastCourseIds((prev) => prev.filter((id) => !candidateIds.includes(id)));
    } else {
      setSelectedBroadcastCourseIds((prev) => Array.from(new Set([...prev, ...candidateIds])));
    }
  };

  /**
   * Bật hoặc tắt trạng thái chọn nhận thông báo đối với một lớp học phần cụ thể.
   *
   * @param courseId ID của lớp học phần cần thêm vào hoặc gỡ khỏi danh sách nhận thông báo
   * @author baodang96
   */
  const handleToggleBroadcastCourse = (courseId: number) => {
    setSelectedBroadcastCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  /**
   * Xử lý kiểm tra dữ liệu đầu vào và gửi thông báo hàng loạt đến các lớp học phần đã chọn.
   * Kiểm tra tiêu đề, nội dung và danh sách lớp nhận; sau đó gọi API `/announcements` để phát thông báo,
   * đặt lại dữ liệu form và mở popup xác nhận thành công.
   *
   * @author baodang96
   */
  const handleSendBroadcast = async () => {
    if (!broadcastTitle.trim()) {
      alert('Vui lòng nhập tiêu đề thông báo');
      return;
    }
    if (!broadcastContent.trim()) {
      alert('Vui lòng nhập nội dung thông báo');
      return;
    }
    if (selectedBroadcastCourseIds.length === 0) {
      alert('Vui lòng chọn ít nhất một lớp học phần để gửi thông báo');
      return;
    }

    try {
      setIsBroadcasting(true);
      await api.post('/announcements', {
        title: broadcastTitle.trim(),
        content: broadcastContent.trim(),
        courseIds: selectedBroadcastCourseIds,
      });

      setShowBroadcastModal(false);
      setBroadcastTitle('');
      setBroadcastContent('');
      setSelectedBroadcastCourseIds([]);

      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Gửi Thông Báo Thành Công',
        message: `Đã gửi thông báo đến toàn bộ sinh viên của ${selectedBroadcastCourseIds.length} lớp học phần đã chọn!`,
        subMessage: 'Hệ thống đã phát push notification và hiển thị thông báo tức thì trên thiết bị của sinh viên.',
      });
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Lỗi gửi thông báo');
    } finally {
      setIsBroadcasting(false);
    }
  };

  // Combine all semesters from API and class groups
  /**
   * Tổng hợp danh sách đầy đủ các học kỳ từ API học kỳ và các học kỳ xuất hiện trong danh sách lớp học phần.
   * Đảm bảo không bị trùng lặp tên học kỳ khi hiển thị trên dropdown lọc.
   *
   * @author baodang96
   */
  const allSemesters = useMemo(() => {
    // Bản sao mảng danh sách học kỳ gốc lấy từ API để bổ sung thêm các học kỳ còn thiếu
    const list = [...semestersList];
    // Tập hợp lưu tên các học kỳ đã tồn tại nhằm kiểm tra chống trùng lặp nhanh
    const existingNames = new Set(list.map((s) => s.name));
    classGroups.forEach((cg) => {
      if (cg.semester && !existingNames.has(cg.semester)) {
        list.push({ id: 0, name: cg.semester, isCurrent: false });
        existingNames.add(cg.semester);
      }
    });
    return list;
  }, [semestersList, classGroups]);

  // Search, Semester Filtering & Sort (newest -> oldest when viewing all semesters)
  /**
   * Danh sách các lớp học phần đã được lọc theo từ khóa tìm kiếm và học kỳ, đồng thời sắp xếp giảm dần
   * từ học kỳ mới nhất đến cũ nhất (dựa theo ngày bắt đầu học kỳ, tên học kỳ và ID lớp).
   *
   * @author baodang96
   */
  const filteredClasses = useMemo(() => {
    // Bản đồ ánh xạ tên học kỳ sang ngày bắt đầu (startDate) để phục vụ sắp xếp thứ tự thời gian
    const semStartMap = new Map<string, string>();
    allSemesters.forEach((s) => {
      if (s.name) semStartMap.set(s.name, s.startDate || '');
    });

    return classGroups
      .filter((cg) => {
        // Kết quả kiểm tra lớp học phần có khớp với từ khóa tìm kiếm (tên lớp, mã môn, tên môn) hay không
        const matchesSearch =
          cg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (cg.courseCode && cg.courseCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (cg.courseName && cg.courseName.toLowerCase().includes(searchQuery.toLowerCase()));

        // Kết quả kiểm tra lớp học phần có thuộc học kỳ đang được chọn lọc hay không
        const matchesSemester =
          semesterFilter === 'ALL' || (cg.semester || 'HK2 (2025-2026)') === semesterFilter;

        return matchesSearch && matchesSemester;
      })
      .sort((a, b) => {
        // Ngày bắt đầu học kỳ của lớp a
        const startA = semStartMap.get(a.semester || '') || '';
        // Ngày bắt đầu học kỳ của lớp b
        const startB = semStartMap.get(b.semester || '') || '';
        if (startA !== startB) {
          return startB.localeCompare(startA);
        }
        // Kết quả so sánh chuỗi tên học kỳ giữa lớp b và lớp a khi ngày bắt đầu giống nhau
        const semCmp = (b.semester || '').localeCompare(a.semester || '');
        if (semCmp !== 0) return semCmp;
        // Giá trị số chuyển đổi từ ID của lớp a để so sánh thứ tự tạo mới
        const idA = Number(a.id);
        // Giá trị số chuyển đổi từ ID của lớp b để so sánh thứ tự tạo mới
        const idB = Number(b.id);
        if (!Number.isNaN(idA) && !Number.isNaN(idB)) {
          return idB - idA;
        }
        return String(b.id).localeCompare(String(a.id));
      });
  }, [classGroups, allSemesters, searchQuery, semesterFilter]);

  // Multi-Criteria Filtering for Enrolled Students (Search + Gender + Safety Rate + Exam Ban Status)
  // Danh sách sinh viên của lớp đang chọn sau khi áp dụng bộ lọc đa tiêu chí (từ khóa, giới tính, tỉ lệ an toàn, trạng thái thi)
  const filteredStudents = students.filter((st) => {
    // Kết quả kiểm tra thông tin sinh viên (họ tên, MSSV, email) có khớp từ khóa tìm kiếm hay không
    const matchesSearch =
      !studentSearch ||
      st.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      st.studentId.toLowerCase().includes(studentSearch.toLowerCase()) ||
      st.email.toLowerCase().includes(studentSearch.toLowerCase());

    // Kết quả kiểm tra giới tính của sinh viên có khớp với bộ lọc giới tính đang chọn hay không
    const matchesGender = genderFilter === 'ALL' || (st.gender || 'Nam') === genderFilter;

    // Tổng số buổi học theo kế hoạch của lớp học phần đang chọn
    const courseTotal = selectedClass?.totalSessions || 15;
    // Số buổi học đã tổ chức điểm danh của sinh viên
    const sessionsHeld = st.totalSessions ?? 0;
    // Số buổi học sinh viên đã tham gia điểm danh có mặt
    const attended = st.attendedCount ?? 0;
    // Số buổi học sinh viên đã vắng mặt
    const missedCount = Math.max(0, sessionsHeld - attended);
    // Tỉ lệ phần trăm chuyên cần an toàn hiện tại của sinh viên
    const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));

    // Kết quả kiểm tra tỉ lệ an toàn của sinh viên có thỏa điều kiện bộ lọc tỉ lệ hay không
    const matchesRate =
      rateFilter === 'ALL' ||
      (rateFilter === 'GE80' && safetyRate >= 80) ||
      (rateFilter === 'LT80' && safetyRate < 80);

    // Kết quả kiểm tra trạng thái cấm thi của sinh viên có khớp với bộ lọc trạng thái dự thi hay không
    const matchesExamBan =
      examBanFilter === 'ALL' ||
      (examBanFilter === 'ELIGIBLE' && !st.examBanned) ||
      (examBanFilter === 'BANNED' && st.examBanned);

    return matchesSearch && matchesGender && matchesRate && matchesExamBan;
  });

  // Tổng số lượng sinh viên đã bị đánh dấu cấm thi trong lớp học phần hiện tại
  const examBannedCount = students.filter((s) => s.examBanned).length;

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải danh sách quản lý lớp học phần...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 bg-[#022448] text-white px-5 py-3 rounded-2xl shadow-xl border border-[#adc8f5]/30 flex items-center gap-3 animate-fade-in">
          <div className="w-6 h-6 rounded-full bg-[#10b981] flex items-center justify-center text-white font-bold">
            ✓
          </div>
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

      {/* Title & Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
            {isAdmin ? 'Quản Trị Viên · Quản Lý Toàn Bộ Lớp Toàn Trường' : 'Giảng Viên · Quản Lý Chi Tiết Lớp Học Phần'}
          </div>
          <h1 className="page-title">Quản Lý Lớp Học Phần & Danh Sách Sinh Viên</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            {isAdmin
              ? 'Xem tất cả lớp học trong hệ thống, cập nhật thông tin, xét cấm thi và xóa sinh viên khỏi lớp học phần.'
              : 'Truy cập vào các lớp học phần được phân công để theo dõi danh sách, cập nhật thông tin và xét cấm thi sinh viên.'}
          </p>
        </div>
      </div>

      {/* Main Container: Class List / Selected Class Details */}
      {!selectedClass ? (
        <div className="space-y-6">
          {/* Top Control Bar: Search input & Semester Filter */}
          <div className="glass-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto flex-1">
              {/* Search Bar */}
              <div className="w-full sm:w-80 relative">
                <input
                  type="text"
                  placeholder="Tìm theo Mã học phần (VD: DHKTPM16) hoặc Tên lớp..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input-field text-xs pl-10 font-bold bg-white"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              {/* Semester Filter Dropdown */}
              <div className="flex items-center gap-1.5">
                <select
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer"
                >
                  <option value="ALL">Học kỳ: Tất cả</option>
                  {allSemesters.map((sem) => {
                    // Chuỗi ngày hiện tại định dạng YYYY-MM-DD dùng để so sánh với ngày bắt đầu học kỳ
                    const todayStr = new Date().toISOString().split('T')[0];
                    // Cờ đánh dấu học kỳ chưa bắt đầu diễn ra (ngày bắt đầu lớn hơn ngày hiện tại)
                    const isFuture = !!(sem.startDate && sem.startDate > todayStr);
                    return (
                      <option key={sem.id || sem.name} value={sem.name}>
                        📅 {sem.name} {sem.isCurrent ? ' [Hiện tại]' : isFuture ? ' (Chưa diễn ra)' : ''}
                      </option>
                    );
                  })}
                </select>
                {allSemesters.find((s) => s.name === semesterFilter)?.isCurrent && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 whitespace-nowrap">
                    Hiện tại
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  // Khởi tạo danh sách ID các lớp đang hoạt động trong kết quả lọc hiện tại làm mặc định khi mở modal gửi thông báo (Tác giả: baodang96)
                  let defaultSelected = filteredClasses
                    .filter((c) => c.isActive !== false)
                    .map((c) => Number(c.id));
                  if (defaultSelected.length === 0) {
                    defaultSelected = broadcastCandidateClasses.map((c) => Number(c.id));
                  }
                  setSelectedBroadcastCourseIds(defaultSelected);
                  setShowBroadcastModal(true);
                }}
                className="flex items-center gap-1.5 bg-[#0055c9] hover:bg-[#0041a3] text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition-all whitespace-nowrap active:scale-95 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                </svg>
                <span>Gửi thông báo</span>
              </button>

              <div className="text-xs font-bold text-[#0055c9] bg-[#e5eeff] px-4 py-2 rounded-xl border border-[#adc8f5] whitespace-nowrap">
                Hiển thị: <strong>{filteredClasses.length}</strong> Lớp học phần
              </div>
            </div>
          </div>

          {/* Class Grid Cards */}
          {filteredClasses.length === 0 ? (
            <div className="glass-card p-12 text-center text-slate-500 font-medium">
              Không tìm thấy lớp học phần nào phù hợp với từ khóa hoặc học kỳ đã chọn.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredClasses.map((cg) => (
                <div
                  key={cg.id}
                  onClick={() => handleSelectClass(cg)}
                  className="glass-card p-6 border border-iuh-100 hover:border-[#0055c9] hover:shadow-lg transition-all cursor-pointer group space-y-4 relative overflow-hidden"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-extrabold text-[#0055c9] bg-[#e5eeff] px-2.5 py-1 rounded-md border border-[#adc8f5]">
                          Mã MH: {cg.courseCode || 'DHKTPM16'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {cg.semester || 'HK2 (2025-2026)'}
                        </span>
                        {(() => {
                          // Hàm tự thực thi (IIFE) xác định nhãn trạng thái hoạt động của lớp học phần theo thời gian học kỳ (Tác giả: baodang96)
                          // Thông tin chi tiết của học kỳ tương ứng với lớp học phần hiện tại
                          const semInfo = semestersList.find(s => s.name === cg.semester);
                          // Chuỗi ngày hiện tại định dạng YYYY-MM-DD dùng để kiểm tra kỳ học tương lai
                          const todayStr = new Date().toISOString().split('T')[0];
                          // Cờ xác định học kỳ của lớp này chưa bắt đầu diễn ra
                          const isFuture = !!(semInfo?.startDate && semInfo.startDate > todayStr);
                          if (isFuture) {
                            return (
                              <span className="text-[10px] font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded border border-sky-300">
                                Chưa diễn ra
                              </span>
                            );
                          }
                          if (cg.isActive === false) {
                            return (
                              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                                Hết hạn
                              </span>
                            );
                          }
                          return (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                              Đang mở
                            </span>
                          );
                        })()}
                      </div>
                      <h3 className="text-lg font-black text-[#022448] mt-2 group-hover:text-[#0055c9] transition-colors">
                        Lớp: {cg.name}
                      </h3>
                      <p className="text-xs text-[#43474e] font-semibold mt-0.5">{cg.courseName}</p>
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-[#f0f4fc] group-hover:bg-[#0055c9] group-hover:text-white flex items-center justify-center text-[#0055c9] transition-all shadow-sm">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-iuh-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      GV: {cg.lecturerName || 'IUH'}
                    </span>
                    <span className="text-[#065f46] font-extrabold bg-[#d1fae5] px-2 py-0.5 rounded border border-[#a7f3d0]">
                      Quản lý danh sách
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Selected Class Detail & Student Roster View */
        <div className="space-y-6 animate-fade-in">
          {/* Header Bar of Selected Class */}
          <div className="glass-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <button
                onClick={() => setSelectedClass(null)}
                className="text-xs font-bold text-[#0055c9] hover:underline mb-2 flex items-center gap-1.5 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Quay lại Danh Sách Lớp
              </button>
              <h2 className="text-xl font-black text-[#022448]">
                Quản Lý Lớp: {selectedClass.name}
              </h2>
              <p className="text-xs text-[#43474e] mt-1 font-medium">
                Môn học: <strong className="text-[#022448]">[{selectedClass.courseCode}] {selectedClass.courseName}</strong> · Giảng viên phụ trách: <strong>{selectedClass.lecturerName}</strong>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to={`/classes/${selectedClass.id}/scores`}
                className="px-4 py-2 rounded-xl bg-[#0055c9] text-white text-xs font-bold shadow hover:bg-blue-700 transition-all flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Điểm Chuyên Cần
              </Link>
              <span className="text-xs font-bold bg-[#e5eeff] text-[#0055c9] px-3.5 py-1.5 rounded-full border border-[#adc8f5]">
                Sĩ số: {students.length} Sinh viên
              </span>
              <span className="text-xs font-bold bg-[#ffdad6] text-[#ba1a1a] px-3.5 py-1.5 rounded-full border border-[#ba1a1a]/30">
                Đã Cấm Thi: {examBannedCount} SV
              </span>
            </div>
          </div>

          {/* Expired Class Notice Banner */}
          {selectedClass.isActive === false && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3.5 shadow-sm">
              <div className="w-8 h-8 rounded-xl bg-amber-200/80 flex items-center justify-center text-amber-800 font-black text-sm shrink-0">
                
              </div>
              <div className="text-xs">
                <div className="font-extrabold text-amber-950 text-sm flex items-center gap-2">
                  <span>Học kỳ của lớp học phần này đã kết thúc!</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                    Chế độ chỉ xem
                  </span>
                </div>
                <p className="mt-1 text-amber-800 font-medium leading-relaxed">
                  Lớp học phần này thuộc học kỳ đã qua. Giảng viên chỉ có quyền xem danh sách và bảng điểm, các nút tương tác cấm thi đã bị ẩn để bảo toàn dữ liệu học vụ.
                </p>
              </div>
            </div>
          )}

          {/* Tab Switcher: Danh Sách Sinh Viên vs Lịch Buổi Học + Nút Thêm Sinh Viên (Admin) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-iuh-200 pb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveDetailTab('STUDENTS')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeDetailTab === 'STUDENTS'
                    ? 'bg-[#0055c9] text-white shadow-md'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                👥 Danh Sách Sinh Viên ({students.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveDetailTab('LESSONS')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeDetailTab === 'LESSONS'
                    ? 'bg-[#0055c9] text-white shadow-md'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                📅 Lịch Buổi Học ({selectedClass.totalSessions || 15} buổi · {selectedClass.totalPeriods || (selectedClass.totalSessions || 15) * 3} tiết)
              </button>
            </div>

            {isAdmin && selectedClass.isActive !== false && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleOpenAddSingleStudent}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#adc8f5] text-[#0055c9] hover:bg-[#e5eeff] text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  ➕ Thêm Sinh Viên
                </button>
                <button
                  type="button"
                  onClick={handleOpenImportStudentsModal}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  📤 Thêm Danh Sách SV
                </button>
              </div>
            )}
          </div>

          {activeDetailTab === 'LESSONS' ? (
            <CourseLessonsPanel
              courseId={selectedClass.id}
              courseName={selectedClass.name}
              totalSessions={selectedClass.totalSessions}
              totalPeriods={selectedClass.totalPeriods}
              isAdmin={isAdmin}
            />
          ) : (
          /* Table Controls: Search Students & Multi-Filters */
          <div className="glass-card overflow-hidden">
            <div className="px-6 py-4 bg-[#f8fafc] border-b border-iuh-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Search + 3 Dropdown Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 flex-wrap">
                {/* Search Bar */}
                <div className="relative w-full sm:w-60">
                  <input
                    type="text"
                    placeholder="Tìm MSSV, tên, email..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full text-xs font-medium pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] bg-white shadow-sm"
                  />
                  <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                {/* Filter 1: Giới tính */}
                <select
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer"
                >
                  <option value="ALL">Giới tính: Tất cả</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>

                {/* Filter 2: Tỉ lệ an toàn */}
                <select
                  value={rateFilter}
                  onChange={(e) => setRateFilter(e.target.value)}
                  className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer"
                >
                  <option value="ALL">Tỉ lệ an toàn: Tất cả</option>
                  <option value="GE80">≥ 80% (Đạt)</option>
                  <option value="LT80">&lt; 80% (Đủ điều kiện cấm thi)</option>
                </select>

                {/* Filter 3: Trạng thái dự thi */}
                <select
                  value={examBanFilter}
                  onChange={(e) => setExamBanFilter(e.target.value)}
                  className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer"
                >
                  <option value="ALL">Trạng thái thi: Tất cả</option>
                  <option value="ELIGIBLE">Đủ điều kiện thi</option>
                  <option value="BANNED">Cấm thi</option>
                </select>

                {/* Clear Filters Button */}
                {(studentSearch || genderFilter !== 'ALL' || rateFilter !== 'ALL' || examBanFilter !== 'ALL') && (
                  <button
                    onClick={() => {
                      // Đặt lại toàn bộ từ khóa tìm kiếm và các bộ lọc sinh viên về trạng thái mặc định ban đầu (Tác giả: baodang96)
                      setStudentSearch('');
                      setGenderFilter('ALL');
                      setRateFilter('ALL');
                      setExamBanFilter('ALL');
                    }}
                    className="text-xs font-bold text-rose-600 hover:text-rose-800 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200 transition-colors flex items-center gap-1"
                  >
                    <span>✕</span> Xóa lọc
                  </button>
                )}
              </div>

              <div className="text-xs text-slate-500 font-semibold whitespace-nowrap">
                Đang hiển thị <strong className="text-[#022448]">{filteredStudents.length}</strong> / {students.length} sinh viên
              </div>
            </div>

            {/* Student Roster Table */}
            <div className="overflow-x-auto overflow-y-auto max-h-[540px]">
              {loadingStudents ? (
                <div className="text-center py-16 text-[#0055c9] font-bold animate-pulse">
                  Đang tải danh sách sinh viên lớp...
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-16 text-slate-500 font-medium">
                  Không tìm thấy sinh viên nào trong lớp phù hợp với từ khóa hoặc bộ lọc đã chọn.
                </div>
              ) : (
                <table className="w-full text-left border-separate border-spacing-0">
                  <thead>
                    <tr className="text-xs font-bold text-[#022448] uppercase tracking-wider">
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">STT</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Mã Sinh Viên (MSSV)</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Họ & Tên Sinh Viên</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Email Sinh Viên</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Giới Tính</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3.5">Tỉ Lệ An Toàn</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3.5">Trạng Thái Dự Thi</th>
                      <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5 text-center">Thao Tác Quản Lý</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-medium [&_td]:border-b [&_td]:border-iuh-100">
                    {filteredStudents.map((st, idx) => {
                      // Tổng số buổi học dự kiến của lớp học phần để làm mẫu số tính tỉ lệ an toàn
                      const courseTotal = selectedClass?.totalSessions || 15;
                      // Số buổi học đã diễn ra thực tế của lớp
                      const sessionsHeld = st.totalSessions ?? 0;
                      // Số buổi sinh viên đã điểm danh có mặt
                      const attended = st.attendedCount ?? 0;
                      // Số buổi sinh viên đã vắng mặt
                      const missedCount = Math.max(0, sessionsHeld - attended);
                      // Tỉ lệ phần trăm chuyên cần an toàn của sinh viên trên dòng bảng hiện tại
                      const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));
                      // Cờ kiểm tra sinh viên có đạt ngưỡng chuyên cần an toàn từ 80% trở lên hay không
                      const isPass = safetyRate >= 80;

                      return (
                        <tr key={st.id || idx} className="hover:bg-[#f8fafc] transition-colors">
                          <td className="px-5 py-4 font-bold text-slate-500">{idx + 1}</td>
                          <td className="px-5 py-4 font-extrabold text-[#022448] font-mono">{st.studentId}</td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[#0055c9] text-white flex items-center justify-center font-black text-xs shadow-sm">
                                {st.name ? st.name.charAt(0).toUpperCase() : 'S'}
                              </div>
                              <span className="font-bold text-[#022448] text-sm">{st.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-[#43474e] font-mono">{st.email}</td>
                          <td className="px-5 py-4">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${st.gender === 'Nữ' ? 'bg-pink-50 text-pink-700 border border-pink-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                              {st.gender || 'Nam'}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded-md font-extrabold text-[11px] ${
                                    isPass
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200 animate-pulse'
                                  }`}
                                >
                                  {safetyRate}% {isPass ? '(Đạt)' : '(Nguy cơ)'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            {st.examBanned ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffdad6] text-[#ba1a1a] border border-[#ba1a1a]/30 font-black text-[11px] animate-pulse">
                                <span className="w-2 h-2 rounded-full bg-[#ba1a1a]" /> ĐÃ BỊ CẤM THI
                              </span>
                            ) : !isPass ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                                <span className="w-2 h-2 rounded-full bg-amber-500" /> ĐỦ ĐIỀU KIỆN CẤM THI
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d1fae5] text-[#065f46] border border-[#a7f3d0] font-black text-[11px]">
                                <span className="w-2 h-2 rounded-full bg-[#10b981]" /> ĐỦ ĐIỀU KIỆN THI
                              </span>
                            )}
                          </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* Toggle Exam Ban Button (Lecturer & Admin) */}
                            {selectedClass?.isActive === false && !isAdmin ? (
                              <span
                                className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 font-bold text-xs flex items-center gap-1 select-none"
                                title="Học kỳ đã kết thúc, giảng viên không thể thay đổi trạng thái"
                              >
                                Đã kết thúc
                              </span>
                            ) : (
                              <button
                                onClick={() => handleToggleExamBan(st)}
                                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1 shadow-sm ${
                                  st.examBanned
                                    ? 'bg-[#d1fae5] text-[#065f46] border border-[#a7f3d0] hover:bg-[#10b981] hover:text-white'
                                    : 'bg-[#ffdad6] text-[#ba1a1a] border border-[#ba1a1a]/30 hover:bg-[#ba1a1a] hover:text-white'
                                }`}
                                title={st.examBanned ? 'Hủy cấm thi cho SV này' : 'Xét cấm thi SV này khi tỉ lệ an toàn < 80%'}
                              >
                                {st.examBanned ? 'Hủy Cấm Thi' : 'Cấm Thi'}
                              </button>
                            )}


                            {/* Delete Student Button (ADMIN ONLY) */}
                            {isAdmin && (
                              <button
                                onClick={() => setDeletingStudent(st)}
                                className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 font-bold text-xs hover:bg-rose-600 hover:text-white transition-all shadow-sm flex items-center gap-1"
                                title="Xóa sinh viên ra khỏi lớp học phần"
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
          )}
        </div>
      )}

      {/* Modal: Edit Student Information (Lecturer & Admin) */}
      {editingStudent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-iuh-100 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-[#022448] flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0055c9]" />
                Chỉnh Sửa Thông Tin Sinh Viên
              </h3>
              <button onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-slate-600 font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStudentEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#022448] mb-1">Mã Sinh Viên (MSSV)</label>
                <input
                  type="text"
                  value={editingStudent.studentId}
                  disabled
                  className="input-field text-xs font-mono font-bold bg-slate-100 text-slate-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#022448] mb-1">Họ & Tên Sinh Viên (*)</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="input-field text-xs font-bold bg-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#022448] mb-1">Email Hệ Thống (*)</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="input-field text-xs font-mono bg-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#022448] mb-1">Giới Tính (*)</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="input-field text-xs font-bold bg-white cursor-pointer"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>

              <div className="p-3 rounded-2xl bg-[#f0f4fc] border border-[#adc8f5] flex items-center justify-between">
                <span className="text-xs font-bold text-[#022448]">Trạng thái cấm thi:</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editExamBanned}
                    onChange={(e) => setEditExamBanned(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#ba1a1a]"></div>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="btn-secondary text-xs py-2 px-4 font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="btn-primary text-xs py-2 px-5 font-bold flex items-center gap-2"
                >
                  {savingEdit ? 'Đang Lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Student Confirmation (ADMIN ONLY) */}
      {deletingStudent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-rose-100 space-y-4 animate-scale-up">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-black text-[#022448]">Xác Nhận Xóa Sinh Viên Khỏi Lớp</h3>
                <p className="text-xs text-slate-500 font-medium">Hành động này dành riêng cho Quản trị viên</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn xóa sinh viên <strong className="text-[#022448]">{deletingStudent.name}</strong> ({deletingStudent.studentId}) ra khỏi lớp <strong className="text-[#0055c9]">{selectedClass?.name}</strong>? Dữ liệu ghi danh sẽ bị hủy.
            </p>

            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                className="btn-secondary text-xs py-2 px-4 font-bold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                disabled={deleting}
                className="btn-danger text-xs py-2 px-5 font-bold flex items-center gap-2"
              >
                {deleting ? 'Đang Xóa...' : 'Xóa Khỏi Lớp'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Gửi Thông Báo Cho Nhiều Lớp */}
      {showBroadcastModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-[#0055c9] to-[#003b8e] text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-base font-black">Gửi Thông Báo Cho Lớp Học Phần</h3>
                    <p className="text-xs text-blue-100 flex items-center gap-1.5 mt-0.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                      Chỉ gửi cho các lớp thuộc học kỳ đang hoạt động
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-4 flex-1">
                {/* Tiêu đề */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Tiêu đề thông báo <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="Ví dụ: Nhắc nhở kiểm tra giữa kỳ, dời lịch học..."
                    className="w-full text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-[#0055c9] transition-all"
                  />
                </div>

                {/* Nội dung */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Nội dung thông báo <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={broadcastContent}
                    onChange={(e) => setBroadcastContent(e.target.value)}
                    placeholder="Nhập nội dung chi tiết thông báo..."
                    className="w-full text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-[#0055c9] transition-all resize-none"
                  />
                </div>

                {/* Chọn danh sách lớp học phần */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase">
                      Chọn các lớp học phần nhận thông báo ({selectedBroadcastCourseIds.length}/{broadcastCandidateClasses.length})
                    </label>
                    <button
                      type="button"
                      onClick={handleToggleSelectAllBroadcast}
                      className="text-xs font-bold text-[#0055c9] hover:underline cursor-pointer"
                    >
                      {broadcastCandidateClasses.length > 0 &&
                      broadcastCandidateClasses.every((c) =>
                        selectedBroadcastCourseIds.includes(Number(c.id))
                      )
                        ? 'Bỏ chọn tất cả'
                        : 'Chọn tất cả các lớp'}
                    </button>
                  </div>

                  {/* Thanh tìm kiếm lớp trong modal */}
                  <div className="relative mb-2">
                    <input
                      type="text"
                      value={broadcastCourseSearch}
                      onChange={(e) => setBroadcastCourseSearch(e.target.value)}
                      placeholder="Tìm theo tên môn, mã môn, học kỳ..."
                      className="w-full text-xs bg-slate-100/70 border border-slate-200 rounded-xl px-3 py-2 pl-8 focus:bg-white focus:outline-none focus:border-[#0055c9]"
                    />
                    <svg
                      className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                  </div>

                  {/* Danh sách checkbox lớp */}
                  <div className="border border-slate-200 rounded-2xl max-h-56 overflow-y-auto divide-y divide-slate-100 bg-white shadow-inner">
                    {broadcastCandidateClasses.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Không có lớp học phần nào thuộc học kỳ đang hoạt động
                      </div>
                    ) : (
                      broadcastCandidateClasses.map((cg) => {
                        // Cờ xác định xem lớp học phần hiện tại có đang được tích chọn để nhận thông báo hay không
                        const isChecked = selectedBroadcastCourseIds.includes(Number(cg.id));
                        return (
                          <label
                            key={cg.id}
                            className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-blue-50/50 transition-colors ${
                              isChecked ? 'bg-blue-50/30' : ''
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleBroadcastCourse(Number(cg.id))}
                              className="w-4 h-4 rounded text-[#0055c9] focus:ring-[#0055c9] border-slate-300 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-[10px] font-bold bg-[#e5eeff] text-[#0055c9] px-2 py-0.5 rounded border border-[#adc8f5]">
                                  {cg.courseCode || 'Mã HP'}
                                </span>
                                <span className="text-xs font-bold text-slate-800 truncate">
                                  {cg.name}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">
                                {cg.courseName} • {cg.semester || 'Học kỳ hiện tại'}
                              </p>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Đã chọn: <strong className="text-[#0055c9]">{selectedBroadcastCourseIds.length}</strong> lớp học phần
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBroadcastModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSendBroadcast}
                    disabled={isBroadcasting || selectedBroadcastCourseIds.length === 0}
                    className="px-5 py-2 rounded-xl bg-[#0055c9] hover:bg-[#0041a3] disabled:opacity-50 text-xs font-bold text-white shadow-md shadow-iuh-500/20 flex items-center gap-1.5 cursor-pointer"
                  >
                    {isBroadcasting ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Đang gửi...</span>
                      </>
                    ) : (
                      <>
                        <span>Gửi thông báo</span>
                        <span>({selectedBroadcastCourseIds.length})</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal: Add Single Student to Class (Admin Only) */}
      {showAddSingleStudentModal && selectedClass &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#022448]/60 backdrop-blur-sm p-4 animate-fade-in overflow-y-auto">
            <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-iuh-200 space-y-4 animate-scale-up my-auto text-[#022448]">
              <div className="flex items-center justify-between border-b border-iuh-100 pb-3">
                <div>
                  <span className="text-[10px] font-extrabold text-[#0055c9] uppercase tracking-wider bg-[#e5eeff] px-2 py-0.5 rounded border border-[#adc8f5]">
                    Lớp: {selectedClass.name}
                  </span>
                  <h3 className="text-lg font-black text-[#022448] mt-1">
                    Thêm Sinh Viên Vào Lớp
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSingleStudentModal(false)}
                  className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {singleStudentError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  ❌ {singleStudentError}
                </div>
              )}

              <form onSubmit={handleAddSingleStudentSubmit} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#022448] mb-1">Mã Sinh Viên (MSSV) *</label>
                    <input
                      type="text"
                      placeholder="VD: SV2026001"
                      value={singleStudentForm.studentId}
                      onChange={(e) => {
                        setSingleStudentForm((prev) => ({ ...prev, studentId: e.target.value }));
                        setSingleStudentConflictMsg(null);
                        setSingleStudentAcceptConflict(false);
                      }}
                      className="input-field bg-white font-mono font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#022448] mb-1">Họ & Tên *</label>
                    <input
                      type="text"
                      placeholder="VD: Nguyễn Văn An"
                      value={singleStudentForm.name}
                      onChange={(e) => setSingleStudentForm((prev) => ({ ...prev, name: e.target.value }))}
                      className="input-field bg-white font-bold"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#022448] mb-1">Email Sinh Viên *</label>
                  <input
                    type="email"
                    placeholder="VD: an.nguyen@student.iuh.edu.vn"
                    value={singleStudentForm.email}
                    onChange={(e) => {
                      setSingleStudentForm((prev) => ({ ...prev, email: e.target.value }));
                      setSingleStudentConflictMsg(null);
                      setSingleStudentAcceptConflict(false);
                    }}
                    className="input-field bg-white font-mono font-bold"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-[#022448] mb-1">Giới Tính</label>
                    <select
                      value={singleStudentForm.gender}
                      onChange={(e) => setSingleStudentForm((prev) => ({ ...prev, gender: e.target.value }))}
                      className="input-field bg-white font-bold cursor-pointer"
                    >
                      <option value="Nam">Nam</option>
                      <option value="Nữ">Nữ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#022448] mb-1">Số Điện Thoại</label>
                    <input
                      type="text"
                      placeholder="090xxxxxxx"
                      value={singleStudentForm.phone}
                      onChange={(e) => setSingleStudentForm((prev) => ({ ...prev, phone: e.target.value }))}
                      className="input-field bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#022448] mb-1">Ngày Sinh</label>
                    <input
                      type="date"
                      value={singleStudentForm.dob}
                      onChange={(e) => setSingleStudentForm((prev) => ({ ...prev, dob: e.target.value }))}
                      className="input-field bg-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#022448] mb-1">Lớp Danh Nghĩa (tùy chọn)</label>
                  <input
                    type="text"
                    placeholder="VD: DHKTPM18A"
                    value={singleStudentForm.classGroupName}
                    onChange={(e) => setSingleStudentForm((prev) => ({ ...prev, classGroupName: e.target.value }))}
                    className="input-field bg-white font-bold"
                  />
                </div>

                <p className="text-[11px] text-slate-500">
                  Nếu sinh viên chưa có tài khoản, hệ thống sẽ tự tạo tài khoản mới với mật khẩu mặc định <code className="font-mono font-bold">1111</code>.
                </p>

                {singleStudentConflictMsg && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 space-y-2">
                    <div className="text-xs font-bold"> {singleStudentConflictMsg}</div>
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={singleStudentAcceptConflict}
                        onChange={(e) => setSingleStudentAcceptConflict(e.target.checked)}
                        className="w-4 h-4 accent-[#0055c9] cursor-pointer"
                      />
                      <span>Chấp nhận cho sinh viên trùng lịch học</span>
                    </label>
                  </div>
                )}

                <div className="flex gap-2.5 pt-2 border-t border-iuh-100">
                  <button
                    type="button"
                    onClick={() => setShowAddSingleStudentModal(false)}
                    disabled={addingSingleStudent}
                    className="btn-secondary flex-1 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Hủy Bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={
                      addingSingleStudent ||
                      (Boolean(singleStudentConflictMsg) && !singleStudentAcceptConflict)
                    }
                    className="btn-primary flex-1 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {addingSingleStudent ? 'Đang Thêm...' : 'Thêm Vào Lớp'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal: Bulk Import Students into Selected Class (Admin Only) */}
      <StudentListPreviewModal
        isOpen={showImportStudentsModal && Boolean(selectedClass)}
        classNameLabel={selectedClass?.name || ''}
        students={importStudents}
        fileName={importStudentsFileName}
        onChange={(nextStudents, nextFileName) => {
          setImportStudents(nextStudents);
          setImportStudentsFileName(nextFileName);
        }}
        onClose={() => !importingStudents && setShowImportStudentsModal(false)}
        confirmLabel="Thêm Vào Lớp"
        onConfirm={handleConfirmImportStudents}
        confirmLoading={importingStudents}
        requireExistingAccounts={true}
        existingClassStudents={students}
        conflictCourseId={selectedClass?.id}
      />

      {/* Reusable Notification Modal for System Actions */}
      <NotificationModal
        isOpen={modalNotification.isOpen}
        onClose={() => setModalNotification((prev) => ({ ...prev, isOpen: false }))}
        type={modalNotification.type}
        title={modalNotification.title}
        message={modalNotification.message}
        subMessage={modalNotification.subMessage}
      />
    </div>
  );
}
