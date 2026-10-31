import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto, StudentDto } from '../services/classService';

export default function ClassStudentsPage() {
  const { user } = useAuth();
  const { classGroupId } = useParams<{ classGroupId: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const [classGroup, setClassGroup] = useState<ClassGroupDto | null>(null);
  const [students, setStudents] = useState<StudentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(location.state?.message || null);

  // Filter States for Student Roster
  const [genderFilter, setGenderFilter] = useState(location.state?.genderFilter || 'ALL');
  const [rateFilter, setRateFilter] = useState(location.state?.rateFilter || 'ALL');
  const [examBanFilter, setExamBanFilter] = useState(location.state?.examBanFilter || 'ALL');

  useEffect(() => {
    if (toastMsg) {
      setTimeout(() => setToastMsg(null), 4000);
    }
  }, [toastMsg]);

  useEffect(() => {
    if (!classGroupId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      classService.getClassGroups().then((groups) => groups.find((g) => g.id === classGroupId) || null),
      classService.getClassGroupStudents(classGroupId).catch(() => []),
    ])
      .then(([groupData, studentData]) => {
        if (groupData) setClassGroup(groupData);

        let baseList: StudentDto[] = studentData || [];

        // If new students were added from file import preview, append/merge them to the existing roster!
        if (location.state?.addedStudents && Array.isArray(location.state.addedStudents)) {
          const added: StudentDto[] = location.state.addedStudents.map((s: any, idx: number) => ({
            id: s.id || `added-${Date.now()}-${idx}`,
            studentId: s.studentCode || s.studentId,
            studentCode: s.studentCode || s.studentId,
            name: s.name,
            email: s.email,
            gender: s.gender || 'Nam',
            enrolledAt: new Date().toISOString(),
          }));

          const existingIds = new Set(baseList.map((st) => ((st as any).studentCode || st.studentId || '').toLowerCase()));
          const existingEmails = new Set(baseList.map((st) => (st.email || '').toLowerCase()));

          const newUniqueStudents = added.filter(
            (s) => !existingIds.has((s.studentId || '').toLowerCase()) && !existingEmails.has((s.email || '').toLowerCase())
          );

          baseList = [...baseList, ...newUniqueStudents];
        }

        setStudents(baseList);
      })
      .finally(() => setLoading(false));
  }, [classGroupId, location.state]);

  const exportRosterToCSV = () => {
    const headers = ['STT', 'Mã Sinh Viên', 'Họ và Tên', 'Email', 'Giới Tính', 'Tỉ Lệ Điểm Danh', 'Trạng Thái Dự Thi'];
    const rows = filteredStudents.map((st, idx) => {
      const attended = st.attendedCount ?? 0;
      const total = st.totalSessions ?? 0;
      return [
        idx + 1,
        st.studentId,
        st.name,
        st.email,
        st.gender || 'Nam',
        `${attended}/${total}`,
        st.examBanned ? 'CẤM THI' : 'ĐỦ ĐIỀU KIỆN THI',
      ];
    });

    const csvContent =
      '\uFEFF' +
      [
        `BÁO CÁO DANH SÁCH SINH VIÊN LỚP: ${classGroup?.name || 'IUH'}`,
        `Môn học: ${classGroup?.courseCode || ''} - ${classGroup?.courseName || ''}`,
        `Giảng viên: ${classGroup?.lecturerName || ''}`,
        '',
        headers.join(','),
        ...rows.map((r) => r.join(',')),
      ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Danh_Sach_Lop_${classGroup?.name || 'IUH'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Multi-Criteria Filtering for Enrolled Students (Search + Gender + Safety Rate + Exam Ban)
  const filteredStudents = students.filter((st) => {
    const matchesSearch =
      !search ||
      st.name.toLowerCase().includes(search.toLowerCase()) ||
      st.studentId.toLowerCase().includes(search.toLowerCase()) ||
      st.email.toLowerCase().includes(search.toLowerCase());

    const matchesGender = genderFilter === 'ALL' || (st.gender || 'Nam') === genderFilter;

    const courseTotal = classGroup?.totalSessions || 15;
    const sessionsHeld = st.totalSessions ?? 0;
    const attended = st.attendedCount ?? 0;
    const missedCount = Math.max(0, sessionsHeld - attended);
    const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));

    const matchesRate =
      rateFilter === 'ALL' ||
      (rateFilter === 'GE85' && safetyRate >= 85) ||
      (rateFilter === 'LT85' && safetyRate < 85) ||
      (rateFilter === 'LT80' && safetyRate < 80) ||
      (rateFilter === 'GE80' && safetyRate >= 80);

    const matchesExamBan =
      examBanFilter === 'ALL' ||
      (examBanFilter === 'ELIGIBLE' && !st.examBanned) ||
      (examBanFilter === 'BANNED' && st.examBanned);

    return matchesSearch && matchesGender && matchesRate && matchesExamBan;
  });

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải danh sách sinh viên lớp...
        </div>
      </div>
    );
  }

  const courseTotalSessions = classGroup?.totalSessions || 15;
  const warningStudentCount = students.filter((st) => {
    if (st.examBanned) return true;
    const missed = Math.max(0, (st.totalSessions ?? 0) - (st.attendedCount ?? 0));
    const rate = Math.max(0, Math.round(((courseTotalSessions - missed) * 100) / courseTotalSessions));
    return rate < 85;
  }).length;

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 bg-[#022448] text-white px-5 py-3 rounded-2xl shadow-xl border border-[#adc8f5]/30 flex items-center gap-3 animate-fade-in">
          <div className="w-6 h-6 rounded-full bg-[#10b981] flex items-center justify-center text-white">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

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
            Quay Lại Bàn Làm Việc
          </button>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            DANH SÁCH LỚP HỌC PHẦN CHÍNH THỨC · IUH
          </div>
          <h1 className="page-title">Danh Sách Sinh Viên Lớp: {classGroup?.name || 'Đã Cập Nhật'}</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Môn học: <strong className="text-[#022448]">{classGroup?.courseName || 'Lập Trình Web'}</strong> ({classGroup?.courseCode || 'DHKTPM16'}) · Giảng viên: <strong>{classGroup?.lecturerName || 'IUH'}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => navigate(`/classes/${classGroupId}/scores`)}
            className="px-4 py-2.5 rounded-xl bg-[#0055c9] text-white text-xs font-bold shadow hover:bg-blue-700 transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Điểm Chuyên Cần
          </button>

          <button
            onClick={exportRosterToCSV}
            className="btn-accent text-xs py-2.5 px-4 flex items-center gap-2 font-bold"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Tải File Danh Sách (.csv)
          </button>

          {user?.role === 'ADMIN' && (
            <button
              onClick={() => navigate('/')}
              disabled={classGroup?.isActive === false}
              className={`btn-primary text-xs py-2.5 px-4 flex items-center gap-2 font-bold ${
                classGroup?.isActive === false ? 'opacity-50 cursor-not-allowed bg-slate-400 hover:bg-slate-400' : ''
              }`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nhập Thêm Sinh Viên (Admin)
            </button>
          )}
        </div>
      </div>

      {/* Read-Only Expiration Banner */}
      {classGroup?.isActive === false && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-center gap-3 text-amber-900 shadow-sm animate-fade-in">
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">Lớp học phần đã kết thúc học kỳ (Chỉ xem)</h3>
            <p className="text-xs text-amber-700 mt-0.5">
              Học kỳ của lớp học phần này đã hết hạn. Giảng viên và Quản trị viên chỉ được phép tra cứu, xem dữ liệu danh sách và lịch sử học tập mà không thể chỉnh sửa hay thêm sinh viên.
            </p>
          </div>
          <span className="px-2.5 py-1 bg-amber-200/80 text-amber-900 text-[11px] font-black rounded-lg border border-amber-300 shrink-0">
            CHẾ ĐỘ CHỈ XEM
          </span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Tổng Sĩ Số Lớp</p>
            <p className="text-3xl font-black text-[#022448] font-display mt-1">{students.length} <span className="text-xs font-normal text-slate-500">SV</span></p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">Đã sẵn sàng tạo phiên điểm danh QR</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Trạng Thái Đăng Ký</p>
            <p className="text-xl font-black text-[#10b981] font-display mt-1">ĐÃ KHÓA SỔ HỌC TẬP</p>
            <p className="text-[11px] text-slate-500 font-medium mt-1">Đồng bộ tự động dữ liệu IUH</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        {/* Card 3: Exam Ban Warning */}
        <div className="glass-card p-5 border border-[#ffdad6] bg-[#ffdad6]/30 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#ba1a1a] tracking-wider">Nguy Cơ Cấm Thi (&lt; 85%)</p>
            <p className="text-3xl font-black text-[#ba1a1a] font-display mt-1">
              {warningStudentCount} <span className="text-xs font-normal text-[#ba1a1a]">SV</span>
            </p>
            <p className="text-[11px] text-[#b45309] font-bold mt-1">Vắng ≥ 15% môn học hoặc cấm thi</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#ffdad6] border border-[#ba1a1a]/40 flex items-center justify-center text-[#ba1a1a] animate-pulse">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Mã Lớp Học Phần</p>
            <p className="text-xl font-black text-[#0055c9] font-mono mt-1">{classGroup?.name || 'DHKTPM16A'}</p>
            <p className="text-[11px] text-[#0055c9] font-bold mt-1">Học kỳ HK2 (2025-2026)</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
        </div>
      </div>

      {/* Main Student List Table Card */}
      <div className="glass-card overflow-hidden">
        {/* Controls Bar with Search & 3 Filters */}
        <div className="px-6 py-4 bg-[#f8fafc] border-b border-iuh-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 flex-wrap">
            {/* Search input */}
            <div className="relative w-full sm:w-60">
              <input
                type="text"
                placeholder="Tìm MSSV, tên, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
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
              <option value="GE85">≥ 85% (An toàn)</option>
              <option value="LT85">&lt; 85% (Nguy cơ cấm thi)</option>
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

            {/* Clear Filters button */}
            {(search || genderFilter !== 'ALL' || rateFilter !== 'ALL' || examBanFilter !== 'ALL') && (
              <button
                onClick={() => {
                  setSearch('');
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
            Hiển thị <strong className="text-[#022448]">{filteredStudents.length}</strong> / {students.length} sinh viên
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {filteredStudents.length === 0 ? (
            students.length === 0 ? (
              <div className="text-center py-16 px-4 animate-fade-in">
                <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-blue-50 text-[#0055c9] flex items-center justify-center">
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-[#022448]">Lớp học phần này chưa có sinh viên</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Chưa có sinh viên nào được thêm vào danh sách lớp. Bạn có thể sử dụng tính năng nhập file Excel để nạp danh sách sinh viên.
                </p>
                {user?.role === 'ADMIN' && classGroup?.isActive !== false && (
                  <button
                    onClick={() => navigate('/import-review')}
                    className="mt-4 px-4 py-2 rounded-xl bg-[#0055c9] text-white text-xs font-bold hover:bg-blue-700 transition shadow inline-flex items-center gap-1.5"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Nhập Danh Sách Bằng File Excel
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center py-16 text-slate-500 font-medium">
                Không tìm thấy sinh viên nào phù hợp với tìm kiếm hoặc bộ lọc đã chọn.
              </div>
            )
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                  <th className="px-5 py-3.5">STT</th>
                  <th className="px-5 py-3.5">Mã Sinh Viên (MSSV)</th>
                  <th className="px-5 py-3.5">Họ & Tên Sinh Viên</th>
                  <th className="px-4 py-3.5 text-center">Lớp Danh Nghĩa</th>
                  <th className="px-5 py-3.5">Email Sinh Viên</th>
                  <th className="px-5 py-3.5">Giới Tính</th>
                  <th className="px-5 py-3.5">Tỉ Lệ An Toàn</th>
                  <th className="px-5 py-3.5">Trạng Thái Dự Thi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-iuh-100 text-xs font-medium">
                {filteredStudents.map((st, idx) => {
                  const courseTotal = classGroup?.totalSessions || 15;
                  const sessionsHeld = st.totalSessions ?? 0;
                  const attended = st.attendedCount ?? 0;
                  const missedCount = Math.max(0, sessionsHeld - attended);
                  const isFutureOrNoSession = sessionsHeld === 0;
                  const safetyRate = isFutureOrNoSession
                    ? 100
                    : Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));
                  const isEligibleBan = !isFutureOrNoSession && safetyRate < 80;
                  const isWarning = !isFutureOrNoSession && safetyRate < 85;
                  const isSafe = isFutureOrNoSession || safetyRate >= 85;
                  const mssvDisplay = (st as any).studentCode || st.studentId;

                  return (
                    <tr key={st.id || idx} className="hover:bg-[#f8fafc] transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-5 py-4 font-extrabold text-[#022448] font-mono">{mssvDisplay}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#0055c9] text-white flex items-center justify-center font-black text-xs shadow-sm">
                            {st.name ? st.name.charAt(0).toUpperCase() : 'S'}
                          </div>
                          <span className="font-bold text-[#022448] text-sm">{st.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        {st.classGroupName ? (
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5]">
                            🏫 {st.classGroupName}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Chưa gán</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-[#43474e] font-mono">{st.email}</td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${st.gender === 'Nữ' ? 'bg-pink-50 text-pink-700 border border-pink-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                          {st.gender || 'Nam'}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {isFutureOrNoSession ? (
                          <div className="flex flex-col gap-1">
                            <span className="px-2.5 py-1 rounded-md font-bold text-[11px] bg-slate-100 text-slate-600 border border-slate-200 inline-block w-fit">
                              Chưa diễn ra
                            </span>
                            <span className="text-[10px] font-medium text-slate-400">
                              0/{courseTotal} buổi học
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-md font-extrabold text-[11px] ${
                                  isEligibleBan
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200 animate-pulse'
                                    : isWarning
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                {safetyRate}% {isSafe ? '(An toàn)' : isEligibleBan ? '(Cấm thi)' : '(Nguy cơ)'}
                              </span>
                            </div>
                            <span className="text-[10px] font-medium text-slate-500">
                              Vắng: <strong className={missedCount > 0 ? 'text-rose-600' : 'text-slate-700'}>{missedCount}</strong>/{courseTotal} buổi ({attended}/{sessionsHeld} đã học)
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {st.examBanned ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffdad6] text-[#ba1a1a] border border-[#ba1a1a]/30 font-black text-[11px] animate-pulse">
                            <span className="w-2 h-2 rounded-full bg-[#ba1a1a]" /> ĐÃ BỊ CẤM THI
                          </span>
                        ) : isFutureOrNoSession ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-bold text-[11px]">
                            <span className="w-2 h-2 rounded-full bg-slate-400" /> Chưa diễn ra
                          </span>
                        ) : isEligibleBan ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">
                            <span className="w-2 h-2 rounded-full bg-rose-600" /> ĐỦ ĐIỀU KIỆN CẤM THI
                          </span>
                        ) : isWarning ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                            <span className="w-2 h-2 rounded-full bg-amber-500" /> NGUY CƠ CẤM THI
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d1fae5] text-[#065f46] border border-[#a7f3d0] font-black text-[11px]">
                            <span className="w-2 h-2 rounded-full bg-[#10b981]" /> ĐỦ ĐIỀU KIỆN THI
                          </span>
                        )}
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
  );
}
