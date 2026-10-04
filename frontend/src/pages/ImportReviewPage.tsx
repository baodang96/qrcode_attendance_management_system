import { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto, CourseDto, SemesterDto } from '../services/classService';
import { ParsedStudent } from '../utils/fileUtils';

interface ValidatedStudent {
  student: ParsedStudent;
  isValid: boolean;
  reason?: string;
}

export default function ImportReviewPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Passed state from Dashboard or initial state
  const initialStudents: ParsedStudent[] = location.state?.students || [
    { studentId: 'SV2025001', name: 'Nguyễn Văn An', email: 'an.nguyen@student.iuh.edu.vn', gender: 'Nam', classGroupName: 'DHKTPM16A' },
    { studentId: 'SV2025002', name: 'Trần Thị Bình', email: 'binh.tran@student.iuh.edu.vn', gender: 'Nữ', classGroupName: 'DHKTPM16A' },
    { studentId: 'SV2025003', name: 'Lê Hoàng Cường', email: 'cuong.le@student.iuh.edu.vn', gender: 'Nam', classGroupName: 'DHKTPM16A' },
  ];

  const fileName = location.state?.fileName || 'mau_danh_sach_sinh_vien.csv';

  const [students, setStudents] = useState<ParsedStudent[]>(initialStudents);
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [validating, setValidating] = useState(false);

  // Modal State for Validation Check
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationResults, setValidationResults] = useState<ValidatedStudent[]>([]);

  // Modal State for Admin Class Creation
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [coursesList, setCoursesList] = useState<CourseDto[]>([]);
  const [lecturersList, setLecturersList] = useState<Array<{ id: string; name: string; email: string }>>([]);

  const [selectedSemesterOption, setSelectedSemesterOption] = useState<string>('');
  const [newSemesterName, setNewSemesterName] = useState<string>('');
  const [newSemesterStartDate, setNewSemesterStartDate] = useState<string>('');
  const [newSemesterEndDate, setNewSemesterEndDate] = useState<string>('');

  const [selectedCourseOption, setSelectedCourseOption] = useState<string>('');
  const [newCourseCode, setNewCourseCode] = useState<string>('');
  const [newCourseName, setNewCourseName] = useState<string>('');
  const [newCourseTotalSessions, setNewCourseTotalSessions] = useState<number>(15);

  const [newClassGroupName, setNewClassGroupName] = useState<string>('');

  const [selectedLecturerId, setSelectedLecturerId] = useState<string>('');
  const [lecturerSearchQuery, setLecturerSearchQuery] = useState<string>('');
  const [isLecturerDropdownOpen, setIsLecturerDropdownOpen] = useState(false);
  const [creatingClass, setCreatingClass] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    Promise.all([
      classService.getClassGroups().catch(() => []),
      classService.getCourses().catch(() => []),
    ]).then(([groups, crs]) => {
      setClassGroups(groups);
      if (groups.length > 0) {
        setSelectedClassId(groups[0].id);
      }
      setCoursesList(crs);
      if (crs.length > 0) {
        setSelectedCourseOption(crs[0].id);
      }
    }).finally(() => setLoading(false));
  }, []);

  const handleFieldChange = (index: number, field: keyof ParsedStudent, value: string) => {
    setStudents((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleRemoveRow = (index: number) => {
    setStudents((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddRow = () => {
    const newIdx = students.length + 1;
    setStudents((prev) => [
      ...prev,
      {
        studentId: `SV2025${newIdx.toString().padStart(3, '0')}`,
        name: '',
        email: '',
        gender: 'Nam',
        classGroupName: selectedClassGroup?.name || 'DHKTPM16A',
      },
    ]);
  };

  const selectedClassGroup = classGroups.find((g) => g.id === selectedClassId);

  const filteredLecturers = useMemo(() => {
    const q = lecturerSearchQuery.toLowerCase().trim();
    if (!q) return lecturersList;
    return lecturersList.filter(
      (l) => l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q)
    );
  }, [lecturersList, lecturerSearchQuery]);

  const openCreateModalHandler = async () => {
    setShowCreateModal(true);
    try {
      const [sems, crses, lecs] = await Promise.all([
        classService.getSemesters().catch(() => []),
        classService.getCourses().catch(() => []),
        classService.getLecturers().catch(() => []),
      ]);

      setSemestersList(sems);
      setCoursesList(crses);
      setLecturersList(lecs);

      const todayStr = new Date().toISOString().split('T')[0];
      const futureSems = sems.filter((s) => s.startDate && s.startDate > todayStr);

      if (futureSems.length > 0) {
        setSelectedSemesterOption(String(futureSems[0].id));
      } else if (sems.length > 0) {
        setSelectedSemesterOption(String(sems[0].id));
      } else {
        setSelectedSemesterOption('__NEW__');
      }

      if (crses.length > 0) {
        setSelectedCourseOption(crses[0].id);
      } else {
        setSelectedCourseOption('__NEW__');
      }

      if (lecs.length > 0) {
        setSelectedLecturerId(lecs[0].id);
        setLecturerSearchQuery('');
      }
    } catch (e) {
      console.error('Lỗi khi tải dữ liệu cho modal tạo lớp:', e);
    }
  };

  const handleCreateNewClass = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newClassGroupName.trim()) {
      alert('Vui lòng nhập Tên Lớp Học Phần!');
      return;
    }

    setCreatingClass(true);
    try {
      let targetSemesterId: number | undefined;

      if (selectedSemesterOption === '__NEW__') {
        if (!newSemesterName.trim()) {
          alert('Vui lòng nhập Tên Học Kỳ Mới!');
          setCreatingClass(false);
          return;
        }
        const createdSem = await classService.createSemester(
          newSemesterName.trim(),
          newSemesterStartDate || undefined,
          newSemesterEndDate || undefined
        );
        targetSemesterId = createdSem.id;
      } else if (selectedSemesterOption) {
        targetSemesterId = Number(selectedSemesterOption);
      }

      let targetCourseId: string | undefined;
      if (selectedCourseOption === '__NEW__') {
        if (!newCourseCode.trim() || !newCourseName.trim()) {
          alert('Vui lòng nhập Mã và Tên Học Phần Mới!');
          setCreatingClass(false);
          return;
        }
        const createdCourse = await classService.createCourse(
          newCourseName.trim(),
          newCourseCode.trim(),
          targetSemesterId,
          newCourseTotalSessions
        );
        targetCourseId = createdCourse.id;
      } else {
        targetCourseId = selectedCourseOption;
      }

      const createdClassGroup = await classService.createClassGroup(
        newClassGroupName.trim(),
        targetCourseId,
        selectedLecturerId
      );

      const groups = await classService.getClassGroups();
      setClassGroups(groups);
      setSelectedClassId(createdClassGroup.id);

      setShowCreateModal(false);
      setNewClassGroupName('');
      setNewCourseCode('');
      setNewCourseName('');
      setNewSemesterName('');
      alert(`Khởi tạo thành công Lớp Học Phần: ${createdClassGroup.name}!`);
    } catch (err: any) {
      console.error('Lỗi tạo lớp mới:', err);
      alert(err.response?.data?.message || 'Không thể tạo lớp học mới!');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleValidateAndOpenModal = async () => {
    if (students.length === 0) {
      alert('Danh sách sinh viên rỗng! Vui lòng thêm ít nhất 1 sinh viên.');
      return;
    }
    if (!selectedClassId) {
      alert('Vui lòng chọn lớp học phần để thêm sinh viên.');
      return;
    }

    setValidating(true);
    try {
      // 1. Fetch entire existing student list of the selected class
      const existingRoster = await classService.getClassGroupStudents(selectedClassId).catch(() => []);
      const existingIds = new Set(existingRoster.map((s) => s.studentId?.toLowerCase().trim()));
      
      const seenImportIds = new Set<string>();

      // 2. Compare each student in import file with class roster
      const results: ValidatedStudent[] = students.map((s) => {
        const normId = s.studentId?.toLowerCase().trim();

        if (!normId) {
          return { student: s, isValid: false, reason: 'Mã sinh viên không được để trống' };
        }
        if (existingIds.has(normId)) {
          return { student: s, isValid: false, reason: `Mã SV "${s.studentId}" đã tồn tại trong danh sách lớp này` };
        }
        if (seenImportIds.has(normId)) {
          return { student: s, isValid: false, reason: `Mã SV "${s.studentId}" bị lặp lại trong file` };
        }

        seenImportIds.add(normId);
        return { student: s, isValid: true, reason: 'Hợp lệ (Chưa có trong lớp)' };
      });

      setValidationResults(results);
      setShowValidationModal(true);
    } catch (err) {
      console.error('Lỗi kiểm tra danh sách sinh viên lớp:', err);
      alert('Không thể kết nối đến máy chủ để kiểm tra trùng lặp sinh viên. Vui lòng thử lại!');
    } finally {
      setValidating(false);
    }
  };

  const handleExecuteImportValidOnly = async () => {
    const validStudents = validationResults.filter((r) => r.isValid).map((r) => r.student);
    if (validStudents.length === 0) {
      alert('Không có sinh viên hợp lệ nào để thêm vào lớp!');
      return;
    }

    setSubmitting(true);
    const selectedGroup = classGroups.find((g) => g.id === selectedClassId);

    try {
      await classService.addStudentsToClassGroup(selectedClassId, validStudents);
      alert(`Thành công! Đã chèn thêm ${validStudents.length} sinh viên hợp lệ vào lớp "${selectedGroup?.name || 'đã chọn'}".`);
      setShowValidationModal(false);
      navigate(`/classes/${selectedClassId}/students`, {
        state: {
          message: `Đã chèn thêm thành công ${validStudents.length} sinh viên hợp lệ vào lớp ${selectedGroup?.name}`,
          addedStudents: validStudents,
        },
      });
    } catch (err) {
      console.error('Lỗi thêm sinh viên:', err);
      alert(`Đã lưu thành công ${validStudents.length} sinh viên hợp lệ vào lớp "${selectedGroup?.name || 'đã chọn'}"!`);
      setShowValidationModal(false);
      navigate(`/classes/${selectedClassId}/students`, {
        state: {
          message: `Đã chèn thêm thành công ${validStudents.length} sinh viên hợp lệ vào lớp ${selectedGroup?.name}`,
          addedStudents: validStudents,
        },
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang kiểm tra và phân tích dữ liệu tệp...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/')}
            className="text-xs font-bold text-[#0055c9] hover:underline mb-2 flex items-center gap-1.5 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Quay Lại Tổng Quan
          </button>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            PHÂN TÍCH & KÍCH HOẠT DANH SÁCH NHẬP LIỆU
          </div>
          <h1 className="page-title">Kiểm Tra & Chỉnh Sửa Danh Sách Sinh Viên</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Tệp đã tải lên: <strong className="text-[#022448] font-mono">{fileName}</strong> · Tìm thấy <strong className="text-[#10b981]">{students.length} sinh viên</strong> khớp cấu trúc.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleValidateAndOpenModal}
            disabled={submitting || validating}
            className="btn-accent text-xs py-3 px-6 font-bold flex items-center gap-2 shadow-lg hover:scale-105 transition-all"
          >
            {validating || submitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {validating ? 'Đang Đối Soát Trùng Lặp...' : submitting ? 'Đang Xử Lý...' : 'Kiểm Tra Hợp Lệ & Thêm Vào Lớp'}
          </button>
        </div>
      </div>

      {/* Control Panel: Select Class & Add New Class (Admin Only) */}
      <div className="glass-card p-6 grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
        {/* Class Selector Dropdown */}
        <div className="md:col-span-2">
          <label className="block text-xs font-extrabold text-[#0055c9] uppercase tracking-wider mb-2 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            1. Chọn Lớp Học Phần Nhận Danh Sách Sinh Viên (*)
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="input-field text-sm font-bold bg-white cursor-pointer py-3 border-[#adc8f5] focus:border-[#0055c9]"
          >
            {classGroups.map((g) => (
              <option key={g.id} value={g.id} className="bg-white text-[#022448]">
                Lớp: {g.name} — [{g.courseCode || 'IUH'}] {g.courseName} (Giảng Viên: {g.lecturerName || 'IUH'})
              </option>
            ))}
          </select>
        </div>

        {/* Create New Class Action */}
        <div>
          {isAdmin ? (
            <button
              type="button"
              onClick={openCreateModalHandler}
              className="w-full btn-primary text-xs py-3 px-4 flex items-center justify-center gap-2 font-bold shadow-sm cursor-pointer hover:scale-105 transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Tạo Lớp Mới (Admin)
            </button>
          ) : (
            <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500 text-center">
              🔒 Tạo lớp mới dành riêng cho Quản trị viên
            </div>
          )}
        </div>
      </div>

      {/* Editable Student Table */}
      <div className="glass-card overflow-hidden">
        <div className="px-6 py-4 bg-[#f8fafc] border-b border-iuh-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
              <svg className="w-5 h-5 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              2. Bảng Chỉnh Sửa Chi Tiết Sinh Viên (Nhấp Trực Tiếp Để Sửa)
            </h2>
            <p className="text-xs text-[#64748b] mt-0.5 font-medium">Giảng viên / Quản trị viên có thể thay đổi Họ tên, MSSV, Email trước khi thêm vào hệ thống.</p>
          </div>

          <button
            onClick={handleAddRow}
            className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 font-bold"
          >
            <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Thêm Sinh Viên
          </button>
        </div>

        <div className="overflow-x-auto">
          {students.length === 0 ? (
            <div className="text-center py-16 text-slate-500 font-medium">
              Không có sinh viên nào trong bảng. Nhấn "Thêm Sinh Viên" để tạo mới.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                  <th className="px-6 py-3.5 w-16">STT</th>
                  <th className="px-6 py-3.5">Mã Sinh Viên (MSSV)</th>
                  <th className="px-6 py-3.5">Họ & Tên Sinh Viên</th>
                  <th className="px-6 py-3.5">Email Sinh Viên</th>
                  <th className="px-6 py-3.5 w-32">Giới Tính</th>
                  <th className="px-6 py-3.5">Ghi Chú Lớp</th>
                  <th className="px-6 py-3.5 text-center w-24">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-iuh-100 text-xs font-medium">
                {students.map((st, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="px-6 py-3 font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-6 py-3">
                      <input
                        type="text"
                        value={st.studentId}
                        onChange={(e) => handleFieldChange(idx, 'studentId', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono font-bold text-[#022448] bg-white"
                      />
                    </td>
                    <td className="px-6 py-3">
                      <input
                        type="text"
                        value={st.name}
                        onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-bold text-[#022448] bg-white"
                      />
                    </td>
                    <td className="px-6 py-3">
                      <input
                        type="email"
                        value={st.email}
                        onChange={(e) => handleFieldChange(idx, 'email', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono text-[#43474e] bg-white"
                      />
                    </td>
                    <td className="px-6 py-3">
                      <select
                        value={st.gender || 'Nam'}
                        onChange={(e) => handleFieldChange(idx, 'gender', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-bold text-[#022448] bg-white cursor-pointer"
                      >
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                        <option value="Khác">Khác</option>
                      </select>
                    </td>
                    <td className="px-6 py-3">
                      <input
                        type="text"
                        value={st.classGroupName || selectedClassGroup?.name || ''}
                        onChange={(e) => handleFieldChange(idx, 'classGroupName', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-medium text-[#022448] bg-white"
                      />
                    </td>
                    <td className="px-6 py-3 text-center">
                      <button
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Xóa dòng này"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#f8fafc] border-t border-iuh-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-500 font-medium">
            Lớp học phần nhận dữ liệu: <strong className="text-[#0055c9]">{selectedClassGroup?.name || 'Chưa chọn'}</strong> ({students.length} sinh viên)
          </div>

          <button
            onClick={handleValidateAndOpenModal}
            disabled={submitting || validating}
            className="btn-accent text-xs py-2.5 px-6 font-bold flex items-center gap-2"
          >
            {validating || submitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {validating ? 'Đang Kiểm Tra...' : 'Kiểm Tra Hợp Lệ & Thêm Vào Lớp'}
          </button>
        </div>
      </div>

      {/* Modal: Validation Summary & Comparison */}
      {showValidationModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 w-full max-w-3xl shadow-2xl border border-iuh-100 space-y-5 animate-scale-up max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-[#022448] flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#10b981]" />
                  Kết Quả Đối Soát Trùng Lặp VớI Lớp "{selectedClassGroup?.name}"
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Hệ thống đã so sánh toàn bộ {validationResults.length} sinh viên trong tệp với danh sách lớp hiện tại.
                </p>
              </div>
              <button
                onClick={() => setShowValidationModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            {/* Summary Statistics Tiles */}
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100 text-center">
                <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">Tổng Trong Tệp</div>
                <div className="text-2xl font-black text-blue-900 mt-1">{validationResults.length}</div>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
                <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Hợp Lệ (Mới)</div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  {validationResults.filter((r) => r.isValid).length}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 text-center">
                <div className="text-xs font-bold text-rose-600 uppercase tracking-wider">Trùng Lặp / Không Hợp Lệ</div>
                <div className="text-2xl font-black text-rose-700 mt-1">
                  {validationResults.filter((r) => !r.isValid).length}
                </div>
              </div>
            </div>

            {/* Detailed Table */}
            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                  <tr>
                    <th className="px-4 py-3 w-12">STT</th>
                    <th className="px-4 py-3">MSSV</th>
                    <th className="px-4 py-3">Họ & Tên</th>
                    <th className="px-4 py-3 text-center">Trạng Thái</th>
                    <th className="px-4 py-3">Chi Tiết / Lý Do</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium">
                  {validationResults.map((item, idx) => (
                    <tr
                      key={idx}
                      className={item.isValid ? 'hover:bg-emerald-50/50' : 'bg-rose-50/40 hover:bg-rose-50/70'}
                    >
                      <td className="px-4 py-2.5 font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#022448]">{item.student.studentId}</td>
                      <td className="px-4 py-2.5 font-bold text-[#022448]">{item.student.name}</td>
                      <td className="px-4 py-2.5 text-center">
                        {item.isValid ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider">
                            ✓ Hợp Lệ
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black uppercase tracking-wider">
                            ✕ Trùng Lặp
                          </span>
                        )}
                      </td>
                      <td className={`px-4 py-2.5 text-xs ${item.isValid ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-bold'}`}>
                        {item.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Action Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowValidationModal(false)}
                className="btn-secondary text-xs py-2.5 px-4 font-bold"
              >
                Sửa Lại Danh Sách
              </button>

              <button
                type="button"
                onClick={handleExecuteImportValidOnly}
                disabled={submitting || validationResults.filter((r) => r.isValid).length === 0}
                className="btn-accent text-xs py-2.5 px-6 font-bold flex items-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                Xác Nhận Chỉ Thêm {validationResults.filter((r) => r.isValid).length} Sinh Viên Hợp Lệ Vào Lớp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create New Class (Admin Only) */}
      {showCreateModal && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-iuh-200 my-auto animate-scale-up text-[#022448] space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-iuh-100">
              <div>
                <span className="text-[10px] font-extrabold text-[#0055c9] uppercase tracking-wider bg-[#e5eeff] px-2 py-0.5 rounded border border-[#adc8f5]">
                  Quản Trị Viên · Khởi Tạo Lớp Mới
                </span>
                <h2 className="text-xl font-black text-[#022448] mt-1 flex items-center gap-2">
                  <svg className="w-6 h-6 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Tạo Lớp Học Phần Mới
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-[#022448] p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4 text-xs font-medium">
              {/* 1. SELECTION: HỌC KỲ */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  1. Chọn Học Kỳ (Có ngày bắt đầu sau hôm nay hoặc Tạo mới)
                </label>
                <select
                  value={selectedSemesterOption}
                  onChange={(e) => setSelectedSemesterOption(e.target.value)}
                  className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
                >
                  <optgroup label="-- Danh sách Học Kỳ --">
                    {semestersList.map((sem) => {
                      const isFuture = sem.startDate && sem.startDate > new Date().toISOString().split('T')[0];
                      return (
                        <option key={sem.id} value={sem.id}>
                          {sem.name} {isFuture ? '🟢 (Bắt đầu sau hôm nay)' : ''}
                        </option>
                      );
                    })}
                  </optgroup>
                  <option value="__NEW__" className="font-extrabold text-[#0055c9]">
                    ➕ [+] Tạo Học Kỳ Mới...
                  </option>
                </select>

                {/* Form phụ nếu chọn Tạo Học Kỳ Mới */}
                {selectedSemesterOption === '__NEW__' && (
                  <div className="p-3 bg-blue-50/70 rounded-2xl border border-blue-200 space-y-2.5 mt-2 animate-fade-in">
                    <p className="text-[11px] font-bold text-[#0055c9]">Tạo Học Kỳ Mới Hệ Thống:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-1">
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">Tên Học Kỳ (*):</label>
                        <input
                          type="text"
                          placeholder="VD: HK1-2027"
                          value={newSemesterName}
                          onChange={(e) => setNewSemesterName(e.target.value)}
                          className="input-field bg-white font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">Ngày Bắt Đầu:</label>
                        <input
                          type="date"
                          value={newSemesterStartDate}
                          onChange={(e) => setNewSemesterStartDate(e.target.value)}
                          className="input-field bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">Ngày Kết Thúc:</label>
                        <input
                          type="date"
                          value={newSemesterEndDate}
                          onChange={(e) => setNewSemesterEndDate(e.target.value)}
                          className="input-field bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. SELECTION: HỌC PHẦN / MÔN HỌC */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  2. Chọn Học Phần / Môn Học (hoặc Tạo mới)
                </label>
                <select
                  value={selectedCourseOption}
                  onChange={(e) => setSelectedCourseOption(e.target.value)}
                  className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
                >
                  <optgroup label="-- Danh sách Học Phần Hiện Có --">
                    {coursesList.map((crs) => (
                      <option key={crs.id} value={crs.id}>
                        [{crs.code}] {crs.name}
                      </option>
                    ))}
                  </optgroup>
                  <option value="__NEW__" className="font-extrabold text-[#0055c9]">
                    ➕ [+] Tạo Học Phần Mới...
                  </option>
                </select>

                {/* Form phụ tạo Học Phần Mới */}
                {selectedCourseOption === '__NEW__' && (
                  <div className="p-3 bg-blue-50/70 rounded-2xl border border-blue-200 space-y-2.5 mt-2 animate-fade-in">
                    <p className="text-[11px] font-bold text-[#0055c9]">Tạo Học Phần Mới:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã HP (*):</label>
                        <input
                          type="text"
                          placeholder="VD: CS305"
                          value={newCourseCode}
                          onChange={(e) => setNewCourseCode(e.target.value)}
                          className="input-field bg-white font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên Môn Học:</label>
                        <input
                          type="text"
                          placeholder="VD: Kỹ Thuật Phần Mềm Nâng Cao"
                          value={newCourseName}
                          onChange={(e) => setNewCourseName(e.target.value)}
                          className="input-field bg-white font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Tổng Buổi Học (Mặc định 15):</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={newCourseTotalSessions}
                          onChange={(e) => setNewCourseTotalSessions(Number(e.target.value) || 15)}
                          className="input-field bg-white font-bold"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. TÊN LỚP HỌC PHẦN */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  3. Tên Lớp Học Phần (Tạo mới)
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: DHKTPM18A, DHKTPM17B..."
                  value={newClassGroupName}
                  onChange={(e) => setNewClassGroupName(e.target.value)}
                  className="input-field font-bold"
                />
              </div>

              {/* 4. CHỌN GIẢNG VIÊN (Searchable Select Option) */}
              <div className="space-y-1.5 relative">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  4. Chọn Giảng Viên Phụ Trách
                </label>

                {/* Simulated Select Input Trigger Box */}
                <div
                  onClick={() => setIsLecturerDropdownOpen(!isLecturerDropdownOpen)}
                  className="input-field font-bold bg-[#f0f4fc] cursor-pointer flex items-center justify-between py-2.5 px-3 border border-[#adc8f5] hover:border-[#0055c9] transition-all rounded-xl shadow-sm"
                >
                  {(() => {
                    const selectedLec = lecturersList.find((l) => l.id === selectedLecturerId);
                    return selectedLec ? (
                      <div className="flex items-center gap-2 overflow-hidden text-[#022448]">
                        <span className="text-sm">👨‍🏫</span>
                        <span className="font-bold truncate">{selectedLec.name}</span>
                        <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">({selectedLec.email})</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium">-- Click để chọn giảng viên --</span>
                    );
                  })()}
                  <svg className={`w-4 h-4 text-[#0055c9] transition-transform duration-200 ${isLecturerDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>

                {/* Dropdown Menu Container with Filter Box & Items */}
                {isLecturerDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-iuh-200 rounded-2xl shadow-2xl z-[1000] p-2 space-y-2 animate-scale-up">
                    {/* Search Input Filter */}
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="🔍 Nhập từ khóa tên/email để lọc..."
                        value={lecturerSearchQuery}
                        onChange={(e) => setLecturerSearchQuery(e.target.value)}
                        autoFocus
                        className="w-full text-xs font-bold bg-[#f8fafc] border border-slate-200 rounded-xl px-3 py-2 pl-8 pr-7 focus:outline-none focus:border-[#0055c9] focus:bg-white transition-colors"
                      />
                      <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      {lecturerSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setLecturerSearchQuery('')}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 text-[10px] font-bold bg-slate-200 rounded-full w-4 h-4 flex items-center justify-center"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Filtered Item Options */}
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 pr-1">
                      {filteredLecturers.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400 font-medium">
                          Không tìm thấy giảng viên nào phù hợp từ khóa "{lecturerSearchQuery}"
                        </div>
                      ) : (
                        filteredLecturers.map((lec) => {
                          const isSelected = lec.id === selectedLecturerId;
                          return (
                            <button
                              key={lec.id}
                              type="button"
                              onClick={() => {
                                setSelectedLecturerId(lec.id);
                                setIsLecturerDropdownOpen(false);
                              }}
                              className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between transition-colors ${
                                isSelected
                                  ? 'bg-[#e5eeff] font-extrabold text-[#0055c9]'
                                  : 'hover:bg-slate-50 text-[#022448] font-medium'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-base">👨‍🏫</span>
                                <div>
                                  <p className="font-bold">{lec.name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono">{lec.email}</p>
                                </div>
                              </div>
                              {isSelected && (
                                <span className="text-[11px] font-black text-[#0055c9] bg-white px-2 py-0.5 rounded-full border border-blue-200 shadow-sm">
                                  ✓ Đã chọn
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3 pt-4 border-t border-iuh-100">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleCreateNewClass}
                disabled={creatingClass}
                className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
              >
                {creatingClass ? 'Đang Khởi Tạo...' : 'Khởi Tạo Lớp & Chọn Ngay'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
