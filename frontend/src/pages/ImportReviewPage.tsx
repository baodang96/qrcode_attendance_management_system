import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto } from '../services/classService';
import { ParsedStudent, SAMPLE_45_STUDENTS } from '../utils/fileUtils';
import CreateCourseModal from '../components/CreateCourseModal';

interface ValidatedStudent {
  student: ParsedStudent;
  isValid: boolean;
  reason?: string;
}

export default function ImportReviewPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Passed state from Dashboard or initial state (45 sample students)
  const initialStudents: ParsedStudent[] = location.state?.students || SAMPLE_45_STUDENTS;

  const fileName = location.state?.fileName || 'mau_danh_sach_sinh_vien.csv';

  const [students, setStudents] = useState<ParsedStudent[]>(initialStudents);
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [validating, setValidating] = useState(false);

  // Non-existent students state (chưa tồn tại trong hệ thống)
  const [nonExistentStudents, setNonExistentStudents] = useState<ParsedStudent[]>([]);
  const [addingToSystem, setAddingToSystem] = useState(false);

  // Modal State for Class Roster Validation Check
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationResults, setValidationResults] = useState<ValidatedStudent[]>([]);

  // Modal State for Admin Class Creation (Shared CreateCourseModal)
  const [showCreateModal, setShowCreateModal] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    classService
      .getClassGroups()
      .then((groups) => {
        setClassGroups(groups);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleFieldChange = (index: number, field: keyof ParsedStudent, value: string) => {
    setStudents((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleRemoveRow = (index: number) => {
    const studentToRemove = students[index];
    setStudents((prev) => prev.filter((_, i) => i !== index));
    // Nếu sinh viên bị xóa cũng nằm trong nonExistentStudents thì đồng thời xóa ra
    if (studentToRemove) {
      setNonExistentStudents((prev) =>
        prev.filter(
          (s) =>
            s.studentId !== studentToRemove.studentId ||
            s.email !== studentToRemove.email
        )
      );
    }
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
        phone: '',
        dob: '',
        classGroupName: selectedClassGroup?.name || 'DHKTPM17A',
      },
    ]);
  };

  const selectedClassGroup = classGroups.find((g) => String(g.id) === String(selectedClassId));

  const openCreateModalHandler = () => {
    setShowCreateModal(true);
  };

  const handleClassCreated = async (createdClassGroup: ClassGroupDto) => {
    const groups = await classService.getClassGroups();
    setClassGroups(groups);
    setSelectedClassId(String(createdClassGroup.id));
  };

  // Bước 1: Kiểm tra sinh viên trong file có tồn tại trong hệ thống (users) hay không
  const handleValidateAndOpenModal = async () => {
    if (students.length === 0) {
      alert('Danh sách sinh viên rỗng! Vui lòng thêm ít nhất 1 sinh viên.');
      return;
    }
    if (!selectedClassId || String(selectedClassId).trim() === '') {
      alert('Vui lòng chọn lớp học phần để thêm sinh viên.');
      return;
    }

    setValidating(true);
    try {
      const existCheck = await classService.checkStudentsExistence(students);
      if (existCheck.nonExistent && existCheck.nonExistent.length > 0) {
        setNonExistentStudents(existCheck.nonExistent);
        setValidating(false);
        // Cuộn lên phần cảnh báo sinh viên chưa tồn tại
        window.scrollTo({ top: 120, behavior: 'smooth' });
        return;
      }

      // Nếu không có sinh viên nào chưa tồn tại trong hệ thống, tiếp tục kiểm tra trùng lớp
      setNonExistentStudents([]);
      await proceedClassRosterValidation();
    } catch (err) {
      console.error('Lỗi kiểm tra danh sách sinh viên:', err);
      alert('Không thể kết nối đến máy chủ để kiểm tra tài khoản sinh viên. Vui lòng thử lại!');
    } finally {
      setValidating(false);
    }
  };

  // Bước 2: Kiểm tra trùng lặp với danh sách sinh viên hiện tại của lớp học phần
  const proceedClassRosterValidation = async () => {
    const existingRoster = await classService.getClassGroupStudents(selectedClassId).catch(() => []);
    const existingIds = new Set(existingRoster.map((s) => s.studentId?.toLowerCase().trim()));
    const existingEmails = new Set(existingRoster.map((s) => s.email?.toLowerCase().trim()));

    const seenImportIds = new Set<string>();
    const seenImportEmails = new Set<string>();

    const results: ValidatedStudent[] = students.map((s) => {
      const normId = s.studentId?.toLowerCase().trim();
      const normEmail = s.email?.toLowerCase().trim();

      if (!normId && !normEmail) {
        return { student: s, isValid: false, reason: 'Mã sinh viên và email không được để trống' };
      }
      if (normId && existingIds.has(normId)) {
        return { student: s, isValid: false, reason: `Mã SV "${s.studentId}" đã có trong danh sách lớp này` };
      }
      if (normEmail && existingEmails.has(normEmail)) {
        return { student: s, isValid: false, reason: `Email "${s.email}" đã có trong danh sách lớp này` };
      }
      if (normId && seenImportIds.has(normId)) {
        return { student: s, isValid: false, reason: `Mã SV "${s.studentId}" bị lặp lại trong file` };
      }
      if (normEmail && seenImportEmails.has(normEmail)) {
        return { student: s, isValid: false, reason: `Email "${s.email}" bị lặp lại trong file` };
      }

      if (normId) seenImportIds.add(normId);
      if (normEmail) seenImportEmails.add(normEmail);
      return { student: s, isValid: true, reason: 'Hợp lệ (Chưa có trong lớp)' };
    });

    setValidationResults(results);
    setShowValidationModal(true);
  };

  // Thêm tất cả sinh viên chưa tồn tại vào hệ thống với role STUDENT và mật khẩu mặc định 1111
  const handleAddAllNonExistentToSystem = async () => {
    if (nonExistentStudents.length === 0) return;
    setAddingToSystem(true);
    try {
      await classService.registerStudentsBatch(nonExistentStudents);
      alert(`Đã thêm thành công ${nonExistentStudents.length} sinh viên vào hệ thống với vai trò Sinh viên và mật khẩu mặc định là 1111!`);
      setNonExistentStudents([]);
    } catch (err: any) {
      console.error('Lỗi khi thêm sinh viên vào hệ thống:', err);
      alert(err.response?.data?.message || 'Không thể thêm sinh viên vào hệ thống. Vui lòng thử lại!');
    } finally {
      setAddingToSystem(false);
    }
  };

  // Loại bỏ các sinh viên chưa tồn tại khỏi danh sách file excel
  const handleRemoveAllNonExistentFromList = () => {
    const nonExistentKeys = new Set(
      nonExistentStudents
        .flatMap((s) => [s.studentId?.toLowerCase().trim(), s.email?.toLowerCase().trim()])
        .filter(Boolean)
    );

    setStudents((prev) =>
      prev.filter((s) => {
        const idMatch = s.studentId && nonExistentKeys.has(s.studentId.toLowerCase().trim());
        const emailMatch = s.email && nonExistentKeys.has(s.email.toLowerCase().trim());
        return !idMatch && !emailMatch;
      })
    );

    alert(`Đã loại bỏ ${nonExistentStudents.length} sinh viên chưa tồn tại khỏi danh sách file excel.`);
    setNonExistentStudents([]);
  };

  // Xóa một sinh viên cụ thể khỏi danh sách chưa tồn tại và danh sách chính
  const handleRemoveSingleNonExistent = (targetStudent: ParsedStudent) => {
    setNonExistentStudents((prev) =>
      prev.filter(
        (s) =>
          s.studentId !== targetStudent.studentId ||
          s.email !== targetStudent.email
      )
    );
    setStudents((prev) =>
      prev.filter(
        (s) =>
          s.studentId !== targetStudent.studentId ||
          s.email !== targetStudent.email
      )
    );
  };

  const handleExecuteImportValidOnly = async () => {
    const validStudents = validationResults.filter((r) => r.isValid).map((r) => r.student);
    if (validStudents.length === 0) {
      alert('Không có sinh viên hợp lệ nào để thêm vào lớp!');
      return;
    }

    setSubmitting(true);
    const selectedGroup = classGroups.find((g) => String(g.id) === String(selectedClassId));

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
    } catch (err: any) {
      console.error('Lỗi thêm sinh viên:', err);
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi lưu sinh viên vào lớp học phần!');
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
            <option value="" disabled className="text-slate-400 bg-white">
              -- Chọn lớp học phần --
            </option>
            {classGroups.map((g) => (
              <option key={String(g.id)} value={String(g.id)} className="bg-white text-[#022448]">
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

      {/* Warning & Action Section for Non-Existent Students in System */}
      {nonExistentStudents.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 shadow-xl space-y-4 animate-scale-up">
          {/* Header & Warning Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-amber-200">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black text-2xl shrink-0 shadow-md">
                ⚠️
              </div>
              <div>
                <h3 className="text-base font-black text-amber-950 flex items-center gap-2">
                  Phát Hiện {nonExistentStudents.length} Sinh Viên Chưa Tồn Tại Trong Hệ Thống!
                </h3>
                <p className="text-xs text-amber-800 mt-1 font-medium leading-relaxed">
                  Những sinh viên dưới đây chưa có tài khoản trong hệ thống trường. Bạn có thể <strong>"Thêm tất cả vào hệ thống"</strong> (mật khẩu mặc định: <span className="font-mono font-bold text-amber-950 bg-amber-200 px-1 rounded">1111</span>) hoặc <strong>"Xoá khỏi danh sách"</strong> để tiếp tục:
                </p>
              </div>
            </div>

            {/* 2 Main Action Buttons */}
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleAddAllNonExistentToSystem}
                disabled={addingToSystem}
                className="btn-primary text-xs py-2.5 px-4 font-bold flex items-center gap-2 shadow-md hover:scale-105 transition-all bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
              >
                {addingToSystem ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                )}
                Thêm tất cả vào hệ thống
              </button>

              <button
                type="button"
                onClick={handleRemoveAllNonExistentFromList}
                className="btn-secondary text-xs py-2.5 px-4 font-bold flex items-center gap-2 text-rose-600 border-rose-300 hover:bg-rose-50 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Xoá khỏi danh sách
              </button>
            </div>
          </div>

          {/* Table of Non-Existent Students */}
          <div className="overflow-x-auto bg-white rounded-2xl border border-amber-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-amber-100/70 text-amber-950 font-bold border-b border-amber-200">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">STT</th>
                  <th className="px-4 py-3 w-28">MSSV</th>
                  <th className="px-4 py-3">Họ & Tên Sinh Viên</th>
                  <th className="px-4 py-3">Email Sinh Viên</th>
                  <th className="px-4 py-3 w-20">Giới Tính</th>
                  <th className="px-4 py-3 w-28">Số Điện Thoại</th>
                  <th className="px-4 py-3 w-28">Ngày Sinh</th>
                  <th className="px-4 py-3 w-28">Lớp Danh Nghĩa</th>
                  <th className="px-4 py-3 text-center w-16">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 font-medium">
                {nonExistentStudents.map((st, idx) => (
                  <tr key={idx} className="hover:bg-amber-50/50 transition-colors">
                    <td className="px-4 py-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-bold font-mono text-[#0055c9]">{st.studentId}</td>
                    <td className="px-4 py-2.5 font-bold text-[#022448]">{st.name}</td>
                    <td className="px-4 py-2.5 text-slate-600 font-mono">{st.email}</td>
                    <td className="px-4 py-2.5">{st.gender || 'Nam'}</td>
                    <td className="px-4 py-2.5 font-mono">{st.phone || '-'}</td>
                    <td className="px-4 py-2.5 font-mono">{st.dob || '-'}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-700">{st.classGroupName || '-'}</td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveSingleNonExistent(st)}
                        className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Xóa sinh viên này khỏi danh sách"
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
          </div>
        </div>
      )}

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
                  <th className="px-4 py-3.5 w-12 text-center">STT</th>
                  <th className="px-4 py-3.5 w-28">MSSV</th>
                  <th className="px-4 py-3.5">Họ & Tên Sinh Viên</th>
                  <th className="px-4 py-3.5">Email Sinh Viên</th>
                  <th className="px-4 py-3.5 w-24">Giới Tính</th>
                  <th className="px-4 py-3.5 w-32">Số Điện Thoại</th>
                  <th className="px-4 py-3.5 w-32">Ngày Sinh</th>
                  <th className="px-4 py-3.5 w-32">Lớp Danh Nghĩa</th>
                  <th className="px-4 py-3.5 text-center w-16">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-iuh-100 text-xs font-medium">
                {students.map((st, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="px-4 py-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={st.studentId}
                        onChange={(e) => handleFieldChange(idx, 'studentId', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono font-bold text-[#022448] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={st.name}
                        onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-bold text-[#022448] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="email"
                        value={st.email}
                        onChange={(e) => handleFieldChange(idx, 'email', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono text-[#43474e] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        value={st.gender || 'Nam'}
                        onChange={(e) => handleFieldChange(idx, 'gender', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-bold text-[#022448] bg-white cursor-pointer text-xs"
                      >
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        placeholder="0901234567"
                        value={st.phone || ''}
                        onChange={(e) => handleFieldChange(idx, 'phone', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono text-[#43474e] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="date"
                        value={st.dob || ''}
                        onChange={(e) => handleFieldChange(idx, 'dob', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-medium text-[#43474e] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        placeholder="DHKTPM17A"
                        value={st.classGroupName || ''}
                        onChange={(e) => handleFieldChange(idx, 'classGroupName', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-medium text-[#022448] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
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

      {/* Modal: Create New Class (Shared Component) */}
      <CreateCourseModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleClassCreated}
        submitLabel="Khởi Tạo Lớp & Chọn Ngay"
      />
    </div>
  );
}
