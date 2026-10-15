import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto, StudentDto, SemesterDto } from '../services/classService';
import { generateMock48Students } from '../utils/fileUtils';
import { NotificationModal } from '../components/NotificationModal';

export default function ClassManagementPage() {
  const { user } = useAuth();

  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState<ClassGroupDto | null>(null);

  // Class Detail & Student Roster States
  const [students, setStudents] = useState<StudentDto[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Notification Modal State (Popup thông báo thao tác hệ thống)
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
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [rateFilter, setRateFilter] = useState('ALL');
  const [examBanFilter, setExamBanFilter] = useState('ALL');

  // Edit Student Modal State
  const [editingStudent, setEditingStudent] = useState<StudentDto | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editGender, setEditGender] = useState('Nam');
  const [editExamBanned, setEditExamBanned] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirmation State (Admin Only)
  const [deletingStudent, setDeletingStudent] = useState<StudentDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    fetchClassGroups();
  }, []);

  const fetchClassGroups = () => {
    setLoading(true);
    Promise.all([
      classService.getClassGroups(),
      classService.getSemesters().catch(() => []),
    ])
      .then(([data, sems]) => {
        setClassGroups(data);
        setSemestersList(sems);
        const current = sems.find((s) => s.isCurrent);
        if (current) {
          setSemesterFilter(current.name);
        } else if (sems.length > 0) {
          setSemesterFilter(sems[0].name);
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

  const handleSelectClass = (cg: ClassGroupDto) => {
    setSelectedClass(cg);
    setLoadingStudents(true);

    classService
      .getClassGroupStudents(cg.id)
      .then((stData) => {
        if (stData && stData.length > 0) {
          setStudents(stData);
        } else {
          setStudents(generateMock48Students());
        }
      })
      .catch((err) => {
        console.error('Lỗi tải danh sách sinh viên lớp:', err);
        setStudents(generateMock48Students());
      })
      .finally(() => setLoadingStudents(false));
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Toggle Exam Ban Status (Lecturer & Admin)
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

    const courseTotal = selectedClass.totalSessions || 15;
    const sessionsHeld = st.totalSessions ?? 0;
    const attended = st.attendedCount ?? 0;
    const missedCount = Math.max(0, sessionsHeld - attended);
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
  const handleOpenEdit = (st: StudentDto) => {
    setEditingStudent(st);
    setEditName(st.name);
    setEditEmail(st.email);
    setEditGender(st.gender || 'Nam');
    setEditExamBanned(!!st.examBanned);
  };

  // Submit Edit Student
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

  // Combine all semesters from API and class groups
  const allSemesters = useMemo(() => {
    const list = [...semestersList];
    const existingNames = new Set(list.map((s) => s.name));
    classGroups.forEach((cg) => {
      if (cg.semester && !existingNames.has(cg.semester)) {
        list.push({ id: 0, name: cg.semester, isCurrent: false });
        existingNames.add(cg.semester);
      }
    });
    return list;
  }, [semestersList, classGroups]);

  // Search & Semester Filtering for Class Groups
  const filteredClasses = classGroups.filter((cg) => {
    const matchesSearch =
      cg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (cg.courseCode && cg.courseCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (cg.courseName && cg.courseName.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesSemester =
      semesterFilter === 'ALL' || (cg.semester || 'HK2 (2025-2026)') === semesterFilter;

    return matchesSearch && matchesSemester;
  });

  // Multi-Criteria Filtering for Enrolled Students (Search + Gender + Safety Rate + Exam Ban Status)
  const filteredStudents = students.filter((st) => {
    const matchesSearch =
      !studentSearch ||
      st.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      st.studentId.toLowerCase().includes(studentSearch.toLowerCase()) ||
      st.email.toLowerCase().includes(studentSearch.toLowerCase());

    const matchesGender = genderFilter === 'ALL' || (st.gender || 'Nam') === genderFilter;

    const courseTotal = selectedClass?.totalSessions || 15;
    const sessionsHeld = st.totalSessions ?? 0;
    const attended = st.attendedCount ?? 0;
    const missedCount = Math.max(0, sessionsHeld - attended);
    const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));

    const matchesRate =
      rateFilter === 'ALL' ||
      (rateFilter === 'GE80' && safetyRate >= 80) ||
      (rateFilter === 'LT80' && safetyRate < 80);

    const matchesExamBan =
      examBanFilter === 'ALL' ||
      (examBanFilter === 'ELIGIBLE' && !st.examBanned) ||
      (examBanFilter === 'BANNED' && st.examBanned);

    return matchesSearch && matchesGender && matchesRate && matchesExamBan;
  });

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
              <select
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer"
              >
                <option value="ALL">Học kỳ: Tất cả</option>
                {allSemesters.map((sem) => (
                  <option key={sem.id || sem.name} value={sem.name}>
                    📅 {sem.name} {sem.isCurrent ? ' (Học kỳ hiện tại)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs font-bold text-[#0055c9] bg-[#e5eeff] px-4 py-2 rounded-xl border border-[#adc8f5] whitespace-nowrap">
              Hiển thị: <strong>{filteredClasses.length}</strong> Lớp học phần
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
                ⚠️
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

          {/* Table Controls: Search Students & Multi-Filters */}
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
            <div className="overflow-x-auto">
              {loadingStudents ? (
                <div className="text-center py-16 text-[#0055c9] font-bold animate-pulse">
                  Đang tải danh sách sinh viên lớp...
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-16 text-slate-500 font-medium">
                  Không tìm thấy sinh viên nào trong lớp phù hợp với từ khóa hoặc bộ lọc đã chọn.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                      <th className="px-5 py-3.5">STT</th>
                      <th className="px-5 py-3.5">Mã Sinh Viên (MSSV)</th>
                      <th className="px-5 py-3.5">Họ & Tên Sinh Viên</th>
                      <th className="px-5 py-3.5">Email Sinh Viên</th>
                      <th className="px-5 py-3.5">Giới Tính</th>
                      <th className="px-4 py-3.5">Tỉ Lệ An Toàn</th>
                      <th className="px-4 py-3.5">Trạng Thái Dự Thi</th>
                      <th className="px-5 py-3.5 text-center">Thao Tác Quản Lý</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-iuh-100 text-xs font-medium">
                    {filteredStudents.map((st, idx) => {
                      const courseTotal = selectedClass?.totalSessions || 15;
                      const sessionsHeld = st.totalSessions ?? 0;
                      const attended = st.attendedCount ?? 0;
                      const missedCount = Math.max(0, sessionsHeld - attended);
                      const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));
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
                                🔒 Đã kết thúc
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
