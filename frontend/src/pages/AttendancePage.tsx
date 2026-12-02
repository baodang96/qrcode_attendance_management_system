import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto, SemesterDto } from '../services/classService';
import { sessionService, SessionResponse } from '../services/sessionService';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';

/**
 * Cấu trúc dữ liệu tổng hợp thông tin lớp học phần, danh sách buổi học và các chỉ số chuyên cần của sinh viên.
 * Tác giả: baodang96
 */
interface StudentClassAttendanceView {
  // Thông tin chi tiết của lớp học phần mà sinh viên tham gia
  classGroup: ClassGroupDto;
  // Danh sách các buổi học đã diễn ra của lớp học phần
  sessions: SessionResponse[];
  // Danh sách các bản ghi điểm danh của cá nhân sinh viên trong lớp học phần này
  records: AttendanceResponse[];
  // Tổng số buổi học thực tế đã diễn ra của lớp học phần
  totalSessions: number;
  // Số buổi học sinh viên có mặt hợp lệ (đúng giờ hoặc đi muộn đã được xác thực)
  verifiedCount: number;
  // Số buổi học sinh viên vắng mặt có phép
  excusedCount: number;
  // Số buổi học sinh viên vắng mặt không phép
  unexcusedCount: number;
  // Tỷ lệ chuyên cần thực tế của sinh viên tính theo phần trăm (%)
  attendanceRate: number;
  // Chỉ số an toàn chuyên cần (%) dựa trên tổng số buổi định mức và số buổi vắng không phép
  safetyBuffer: number;
}

/**
 * Component trang Lịch Sử Điểm Danh Cá Nhân dành cho sinh viên.
 * Cách hoạt động: Lấy thông tin người dùng đăng nhập từ AuthContext, tải danh sách lớp học phần,
 * học kỳ và lịch sử điểm danh cá nhân từ máy chủ, tính toán thống kê chuyên cần và ngưỡng cấm thi
 * cho từng lớp, đồng thời hỗ trợ lọc theo học kỳ, tìm kiếm môn học và xem nhật ký từng buổi học.
 * @author baodang96
 */
export default function AttendancePage() {
  // Thông tin người dùng hiện đang đăng nhập lấy từ ngữ cảnh xác thực AuthContext
  const { user } = useAuth();
  // State lưu danh sách dữ liệu điểm danh tổng hợp của tất cả các lớp học phần mà sinh viên đăng ký
  const [classViews, setClassViews] = useState<StudentClassAttendanceView[]>([]);
  // State lưu mã định danh (ID) của lớp học phần đang được chọn để xem báo cáo chi tiết
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  // State lưu từ khóa tìm kiếm lớp học phần theo tên lớp, mã học phần hoặc tên môn học
  const [searchQuery, setSearchQuery] = useState('');
  // State kiểm soát trạng thái đang tải dữ liệu điểm danh từ API
  const [loading, setLoading] = useState(true);
  // State lưu danh sách tên các học kỳ mà sinh viên thực tế có lớp học phần tham gia
  const [semesters, setSemesters] = useState<string[]>([]);
  // State lưu danh sách đối tượng thông tin chi tiết của các học kỳ hợp lệ trên hệ thống
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  // State lưu tên học kỳ đang được người dùng chọn trên bộ lọc
  const [selectedSemester, setSelectedSemester] = useState<string>('');

  /**
   * Hook theo dõi sự thay đổi của thông tin người dùng `user`.
   * Cách hoạt động: Nếu người dùng có vai trò là sinh viên (`STUDENT`) thì gọi hàm `loadData()`
   * để tải dữ liệu điểm danh; ngược lại tắt trạng thái `loading`.
   * @author baodang96
   */
  useEffect(() => {
    if (user?.role === 'STUDENT') {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user]);

  /**
   * Hàm bất đồng bộ tải và tổng hợp toàn bộ dữ liệu điểm danh cá nhân của sinh viên.
   * Cách hoạt động:
   * 1. Bật trạng thái `loading` và gọi song song 3 API lấy danh sách lớp học phần, bản ghi điểm danh cá nhân và danh sách học kỳ.
   * 2. Lọc các học kỳ hợp lệ (đã bắt đầu tính đến ngày hiện tại), trích xuất các học kỳ mà sinh viên có lớp và sắp xếp theo thứ tự thời gian.
   * 3. Xác định học kỳ mặc định (ưu tiên học kỳ hiện tại) và lặp qua từng lớp học phần để lấy danh sách buổi học.
   * 4. Đối chiếu bản ghi điểm danh với từng buổi học để tính tổng số buổi, số buổi có mặt, vắng có phép, vắng không phép, tỷ lệ chuyên cần và chỉ số an toàn.
   * 5. Cập nhật danh sách `classViews`, chọn lớp hiển thị mặc định và tắt trạng thái `loading`.
   * @author baodang96
   */
  const loadData = async () => {
    setLoading(true);
    try {
      // Gọi đồng thời các API để lấy danh sách lớp đã đăng ký, toàn bộ lịch sử điểm danh của sinh viên và danh sách học kỳ
      const [enrolledClasses, allMyRecords, semsData] = await Promise.all([
        classService.getClassGroups(),
        attendanceService.getMyAttendance().catch(() => []),
        classService.getSemesters().catch(() => []),
      ]);

      // Chuỗi ngày hiện tại theo định dạng YYYY-MM-DD dùng để đối chiếu ngày bắt đầu học kỳ
      const today = new Date().toISOString().split('T')[0];
      // Danh sách các học kỳ hợp lệ đã bắt đầu tính đến thời điểm hiện tại
      const validSemsData = semsData.filter((s) => !s.startDate || s.startDate <= today);
      setSemestersList(validSemsData);

      // Mảng tên học kỳ trích xuất từ các lớp học phần mà sinh viên có dữ liệu tham gia
      const groupSemesters = enrolledClasses
        .map((cg) => cg.semester)
        .filter((s): s is string => !!s);
      // Danh sách các tên học kỳ duy nhất (đã loại bỏ giá trị trùng lặp)
      const extractedSemesters = Array.from(new Set(groupSemesters));

      // Sắp xếp danh sách học kỳ theo thứ tự thời gian bắt đầu tăng dần
      extractedSemesters.sort((a, b) => {
        // Thông tin chi tiết của học kỳ a dùng để lấy ngày bắt đầu so sánh
        const semA = validSemsData.find((s) => s.name === a);
        // Thông tin chi tiết của học kỳ b dùng để lấy ngày bắt đầu so sánh
        const semB = validSemsData.find((s) => s.name === b);
        if (semA?.startDate && semB?.startDate) {
          return semA.startDate.localeCompare(semB.startDate);
        }
        return a.localeCompare(b);
      });

      setSemesters(extractedSemesters);

      // Đối tượng học kỳ đang được đánh dấu là học kỳ hiện tại trên hệ thống
      const currentSem = validSemsData.find((s) => s.isCurrent);
      // Tên học kỳ mặc định được chọn (ưu tiên học kỳ hiện tại nếu sinh viên có học phần, nếu không lấy học kỳ mới nhất)
      const defaultSemester = (currentSem && extractedSemesters.includes(currentSem.name))
        ? currentSem.name
        : (extractedSemesters[extractedSemesters.length - 1] || extractedSemesters[0] || '');
      setSelectedSemester((prev) => (prev && extractedSemesters.includes(prev)) ? prev : defaultSemester);

      // Mảng tạm dùng để lưu trữ danh sách dữ liệu thống kê điểm danh của từng lớp học phần
      const views: StudentClassAttendanceView[] = [];

      // Duyệt qua từng lớp học phần (cg) mà sinh viên đã đăng ký để tải buổi học và tính chỉ số chuyên cần
      for (const cg of enrolledClasses) {
        // Mảng lưu danh sách các buổi học đã diễn ra của lớp học phần hiện tại
        let sessions: SessionResponse[] = [];
        try {
          sessions = await sessionService.getSessionsByClassGroup(cg.id);
        } catch (e) {
          console.error(e);
        }

        // Tập hợp chứa ID dạng chuỗi của các buổi học trong lớp dùng để lọc nhanh bản ghi điểm danh
        const sessionIds = new Set(sessions.map((s) => String(s.id)));
        // Danh sách các bản ghi điểm danh của sinh viên thuộc về các buổi học của lớp học phần này
        const classRecords = allMyRecords.filter((r) => sessionIds.has(String(r.sessionId)));

        // Tổng số buổi học đã diễn ra của lớp học phần
        const totalSessions = sessions.length;
        // Tổng số buổi sinh viên được xác nhận có mặt (bao gồm đúng giờ VERIFIED và đi muộn LATE)
        const verifiedCount = classRecords.filter((r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'LATE').length;
        // Tổng số buổi sinh viên vắng mặt có phép hợp lệ (EXCUSED)
        const excusedCount = classRecords.filter((r) => r.verificationStatus === 'EXCUSED').length;
        // Tổng số buổi sinh viên vắng mặt không phép (hiệu giữa tổng số buổi với tổng buổi có mặt và có phép, không âm)
        const unexcusedCount = Math.max(0, totalSessions - (verifiedCount + excusedCount));

        // Tỷ lệ chuyên cần (%) làm tròn đến 1 chữ số thập phân (mặc định là 100% nếu lớp chưa có buổi học nào)
        const attendanceRate = totalSessions > 0 ? Math.round((verifiedCount / totalSessions) * 1000) / 10 : 100;
        // Chỉ số an toàn chuyên cần (%) tính theo tỷ lệ số buổi không vi phạm trên tổng số buổi định mức của lớp học phần
        const safetyBuffer = Math.round(((Number(cg.totalSessions ?? 0) - Number(unexcusedCount)) / Number(cg.totalSessions ?? 0)) * 100);

        views.push({
          classGroup: cg,
          sessions: sessions.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
          records: classRecords,
          totalSessions,
          verifiedCount,
          excusedCount,
          unexcusedCount,
          attendanceRate,
          safetyBuffer,
        });
      }

      setClassViews(views);
      if (views.length > 0) {
        setSelectedClassId((prev) => {
          if (prev && views.some((v) => v.classGroup.id === prev)) return prev;
          // Học kỳ mục tiêu dùng để tìm lớp học phần hiển thị mặc định
          const targetSem = selectedSemester || defaultSemester;
          // Lớp học phần đầu tiên thuộc học kỳ mục tiêu
          const matchSemClass = views.find((v) => (v.classGroup.semester || '') === targetSem);
          return matchSemClass ? matchSemClass.classGroup.id : views[0].classGroup.id;
        });
      }
    } catch (err) {
      console.error('Lỗi khi tải lịch sử điểm danh:', err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Hàm xử lý sự kiện khi sinh viên thay đổi học kỳ trên thanh chọn học kỳ.
   * Cách hoạt động: Nhận tên học kỳ mới `newSem`, cập nhật state `selectedSemester`,
   * lọc danh sách các lớp học phần thuộc học kỳ đó và tự động chọn lớp đầu tiên trong danh sách
   * (hoặc đặt `selectedClassId` thành `null` nếu không có lớp nào khớp).
   * @author baodang96
   */
  const handleSemesterChange = (newSem: string) => {
    setSelectedSemester(newSem);
    // Danh sách các lớp học phần thuộc học kỳ mới được chọn (hoặc toàn bộ lớp nếu chọn 'Tất cả')
    const classesInNewSem = classViews.filter(
      (v) => !newSem || newSem === 'Tất cả' || (v.classGroup.semester || '') === newSem
    );
    if (classesInNewSem.length > 0) {
      setSelectedClassId(classesInNewSem[0].classGroup.id);
    } else {
      setSelectedClassId(null);
    }
  };

  // Danh sách các lớp học phần sau khi áp dụng đồng thời bộ lọc học kỳ và từ khóa tìm kiếm
  const filteredViews = classViews.filter((v) => {
    // Biến kiểm tra lớp học phần có thuộc học kỳ đang được chọn hay không
    const matchSemester =
      !selectedSemester ||
      selectedSemester === 'Tất cả' ||
      (v.classGroup.semester || '') === selectedSemester;
    // Biến kiểm tra tên lớp, mã học phần hoặc tên môn học có khớp với từ khóa tìm kiếm hay không
    const matchSearch =
      v.classGroup.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.classGroup.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.classGroup.courseName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchSemester && matchSearch;
  });

  // Đối tượng thông tin điểm danh của lớp học phần đang được chọn để hiển thị chi tiết ở khung bên phải
  const selectedView =
    filteredViews.find((v) => v.classGroup.id === selectedClassId) ||
    filteredViews[0] ||
    classViews.find((v) => v.classGroup.id === selectedClassId);

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải thông tin điểm danh cá nhân...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Title Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
          Sinh Viên · Báo Cáo Cá Nhân
        </div>
        <h1 className="page-title">Lịch Sử Điểm Danh Cá Nhân</h1>
        <p className="text-[#43474e] text-sm mt-1 font-medium">
          Chọn lớp học phần để xem chi tiết lịch sử điểm danh và các thông số chuyên cần thực tế.
        </p>
      </div>

      {/* Student Profile Summary Banner */}
      <div className="glass-card p-6 border border-iuh-100 relative overflow-hidden bg-white shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#0055c9] flex items-center justify-center text-white text-2xl font-black shadow-lg shadow-iuh-500/20">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-[#022448] font-display">{user?.name}</h2>
                <span className="px-2.5 py-0.5 rounded-md bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5] text-xs font-bold">
                  SINH VIÊN IUH
                </span>
              </div>
              <p className="text-xs text-[#43474e] mt-1 flex items-center gap-3 flex-wrap font-medium">
                <span>Email: <strong className="text-[#022448] font-mono">{user?.email}</strong></span>
                <span>•</span>
                <span>Khoa Công nghệ Thông tin</span>
                <span>•</span>
                <span>Bậc: Đại học Chính quy</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 gap-5 border-t md:border-t-0 md:border-l border-iuh-100 pt-4 md:pt-0 md:pl-6 text-xs">
            <div>
              <p className="text-[#64748b] font-bold">Học kỳ xét:</p>
              <p className="text-[#022448] font-black mt-0.5">{selectedSemester || 'Tất cả'}</p>
            </div>
            <div>
              <p className="text-[#64748b] font-bold">Số lớp hiển thị:</p>
              <p className="text-[#022448] font-bold mt-0.5">{filteredViews.length} Lớp học phần</p>
            </div>
          </div>
        </div>
      </div>

      {classViews.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl shadow-sm border border-iuh-200 text-center text-slate-400">
          Bạn chưa tham gia lớp học phần nào trên hệ thống.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* LEFT COLUMN: Semester Selector & Class Selector Sidebar with Search Bar */}
          <div className="space-y-4">
            {/* Semester Selector */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Chọn Học Kỳ
              </label>
              <div className="relative">
                <select
                  value={selectedSemester}
                  onChange={(e) => handleSemesterChange(e.target.value)}
                  className="w-full text-xs font-black text-[#022448] bg-[#f0f4fc] border border-iuh-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0055c9] cursor-pointer appearance-none pr-8"
                >
                  <option value="Tất cả">📅 Tất cả học kỳ</option>
                  {semesters.map((sem) => {
                    // Đối tượng thông tin chi tiết của học kỳ đang duyệt dùng để kiểm tra cờ học kỳ hiện tại
                    const semInfo = semestersList.find((s) => s.name === sem);
                    // Biến cờ xác định học kỳ này có phải là học kỳ hiện hành hay không
                    const isCurrent = semInfo?.isCurrent;
                    return (
                      <option key={sem} value={sem}>
                        📅 {sem} {isCurrent ? ' [Hiện tại]' : ''}
                      </option>
                    );
                  })}
                </select>
                <svg
                  className="w-4 h-4 text-[#0055c9] absolute right-2.5 top-3 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Class Search & List */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                Danh sách lớp học phần ({filteredViews.length})
              </h2>

              {/* Search Bar */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Tìm mã HP, tên môn..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs font-medium pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0055c9] bg-white shadow-sm"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Class Cards */}
            <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-2 space-y-2 max-h-[520px] overflow-y-auto">
              {filteredViews.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">Không tìm thấy lớp nào trong học kỳ này.</div>
              ) : (
                filteredViews.map((v) => {
                  // Biến cờ kiểm tra xem lớp học phần này có đang được người dùng chọn hay không
                  const isSelected = v.classGroup.id === selectedClassId;

                  return (
                    <button
                      key={v.classGroup.id}
                      onClick={() => setSelectedClassId(v.classGroup.id)}
                      className={`w-full text-left p-3.5 rounded-xl transition-all flex flex-col gap-1.5 border ${
                        isSelected
                          ? 'bg-[#0055c9] text-white border-[#0055c9] shadow-md'
                          : 'bg-white hover:bg-slate-50 text-[#022448] border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#0055c9]'
                        }`}>
                          {v.classGroup.courseCode}
                        </span>
                        <span className={`text-[10px] font-bold ${
                          v.safetyBuffer >= 85
                            ? isSelected ? 'text-emerald-300' : 'text-emerald-600'
                            : v.safetyBuffer >= 80
                            ? isSelected ? 'text-amber-300' : 'text-amber-600'
                            : isSelected ? 'text-rose-300' : 'text-rose-600'
                        }`}>
                          {v.safetyBuffer}%
                        </span>
                      </div>

                      <h3 className={`text-xs font-black leading-tight ${isSelected ? 'text-white' : 'text-[#022448]'}`}>
                        {v.classGroup.name}
                      </h3>

                      <p className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                        {v.classGroup.courseName}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Statistics & Session History Log for Selected Class */}
          <div className="lg:col-span-3 space-y-6">
            {selectedView && (
              <>
                {/* Header Title of Selected Class */}
                <div className="bg-[#022448] text-white p-6 rounded-2xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs text-blue-300 font-mono font-bold">Mã HP: {selectedView.classGroup.courseCode}</span>
                    <h2 className="text-xl font-black font-display mt-0.5">{selectedView.classGroup.name}</h2>
                    <p className="text-xs text-slate-300 mt-1">
                      Môn: <span className="font-bold text-white">{selectedView.classGroup.courseName}</span> · Giảng viên: <span className="font-bold text-white">{selectedView.classGroup.lecturerName}</span>
                    </p>
                  </div>

                  <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-xl border border-white/20 text-center">
                    <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Tỷ Lệ Chuyên Cần</span>
                    <p className="text-2xl font-black text-emerald-300 mt-0.5">
                      {selectedView.attendanceRate}%
                    </p>
                  </div>
                </div>

                {/* Real Data Stat Tiles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Tile 1: Total Sessions */}
                  <div className="glass-card p-5 flex flex-col justify-between">
                    <span className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">TỔNG BUỔI ĐÃ DIỄN RA</span>
                    <span className="text-3xl font-black text-[#022448] font-display my-2">{selectedView.totalSessions} <span className="text-xs font-normal text-slate-500">Buổi</span></span>
                    <span className="text-[11px] text-[#43474e] font-medium">Theo lịch học phần</span>
                  </div>

                  {/* Tile 2: Verified Count */}
                  <div className="glass-card p-5 flex flex-col justify-between">
                    <span className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">CÓ MẶT ĐÚNG GIỜ</span>
                    <span className="text-3xl font-black text-[#10b981] font-display my-2">{selectedView.verifiedCount} <span className="text-xs font-normal text-slate-500">Buổi</span></span>
                    <span className="text-[11px] text-[#065f46] font-bold">Xác thực hợp lệ</span>
                  </div>

                  {/* Tile 3: Excused Count */}
                  <div className="glass-card p-5 flex flex-col justify-between">
                    <span className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">VẮNG CÓ PHÉP</span>
                    <span className="text-3xl font-black text-[#0055c9] font-display my-2">{selectedView.excusedCount} <span className="text-xs font-normal text-slate-500">Buổi</span></span>
                    <span className="text-[11px] text-[#0055c9] font-bold">Đã nộp phép</span>
                  </div>

                  {/* Tile 4: Unexcused Count */}
                  <div className="glass-card p-5 flex flex-col justify-between">
                    <span className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">VẮNG KHÔNG PHÉP</span>
                    <span className="text-3xl font-black text-[#ba1a1a] font-display my-2">{selectedView.unexcusedCount} <span className="text-xs font-normal text-slate-500">Buổi</span></span>
                    <span className="text-[11px] text-[#ba1a1a] font-bold">
                      {selectedView.safetyBuffer >= 0 ? `An toàn (-${100 - selectedView.safetyBuffer}%)` : `Nguy cơ cấm thi`}
                    </span>
                  </div>
                </div>

                {/* Progress Bar & Exam Ban Threshold Indicator */}
                <div className="glass-card p-5 space-y-3">
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-[#022448]">Chỉ Số An Toàn Chuyên Cần Lớp {selectedView.classGroup.name}</span>
                    {selectedView.safetyBuffer >= 0 ? (
                      <span className="text-[#065f46] bg-[#d1fae5] px-3 py-1 rounded-full border border-[#a7f3d0]">
                         An Toàn (+{selectedView.safetyBuffer}% so với ngưỡng 80%)
                      </span>
                    ) : (
                      <span className="text-[#ba1a1a] bg-[#ffdad6] px-3 py-1 rounded-full border border-[#ffb4ab]">
                        🚨 Dưới Ngưỡng Cấm Thi ({selectedView.safetyBuffer}%)
                      </span>
                    )}
                  </div>

                  <div className="w-full h-3 bg-[#e5eeff] rounded-full p-0.5 border border-[#adc8f5] relative">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        selectedView.safetyBuffer >= 85
                          ? 'bg-[#10b981]'
                          : selectedView.safetyBuffer >= 80
                          ? 'bg-amber-500'
                          : 'bg-[#ba1a1a]'
                      }`}
                      style={{ width: `${Math.min(selectedView.safetyBuffer, 100)}%` }}
                    />
                    <div className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-[#ba1a1a]" title="Ngưỡng cấm thi 80%" />
                  </div>
                </div>

                {/* Attendance Log Table */}
                <div className="glass-card overflow-hidden">
                  <div className="px-6 py-4 border-b border-iuh-100 flex items-center justify-between bg-[#f8fafc]">
                    <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
                      <svg className="w-5 h-5 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Nhật Ký Điểm Danh Chi Tiết
                    </h2>
                    <span className="text-xs text-[#43474e] font-semibold">
                      Tổng số {selectedView.sessions.length} buổi học đã diễn ra
                    </span>
                  </div>

                  {selectedView.sessions.length === 0 ? (
                    <div className="p-8 text-center text-[#43474e] text-sm font-medium">
                      Chưa có buổi học nào được ghi nhận cho lớp này.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-iuh-100 bg-[#f0f4fc] font-bold text-[#022448] uppercase tracking-wider">
                            <th className="px-6 py-3.5">Buổi Học</th>
                            <th className="px-6 py-3.5">Thời Gian Diễn Ra</th>
                            <th className="px-6 py-3.5 text-center">Thời Gian Quét QR</th>
                            <th className="px-6 py-3.5 text-center">Trạng Thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-iuh-100 font-medium">
                          {selectedView.sessions.map((session, idx) => {
                            // Bản ghi điểm danh của sinh viên tương ứng với buổi học hiện tại (nếu đã từng điểm danh)
                            const record = selectedView.records.find((r) => String(r.sessionId) === String(session.id));
                            // Cờ kiểm tra sinh viên có mặt đúng giờ và đã được xác thực hợp lệ (VERIFIED)
                            const isAttended = record && record.verificationStatus === 'VERIFIED';
                            // Cờ kiểm tra sinh viên điểm danh muộn giờ (LATE)
                            const isLate = record && record.verificationStatus === 'LATE';
                            // Cờ kiểm tra sinh viên được ghi nhận vắng mặt có phép (EXCUSED)
                            const isExcused = record && record.verificationStatus === 'EXCUSED';
                            // Cờ kiểm tra bản ghi bị đánh dấu nghi vấn quét trùng (DUPLICATE)
                            const isDuplicate = record && record.verificationStatus === 'DUPLICATE';
                            // Cờ kiểm tra sinh viên vắng mặt không phép (chưa có bản ghi, trạng thái ABSENT hoặc bị từ chối REJECTED)
                            const isAbsent = !record || record.verificationStatus === 'ABSENT' || record.verificationStatus === 'REJECTED';

                            return (
                              <tr key={session.id} className="hover:bg-[#f0f4fc]/60 transition-colors">
                                <td className="px-6 py-4 font-black text-[#022448]">
                                  Buổi {selectedView.sessions.length - idx}
                                </td>
                                <td className="px-6 py-4 text-[#43474e]">
                                  {new Date(session.startedAt).toLocaleString('vi-VN', {
                                    weekday: 'short',
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="px-6 py-4 text-center font-mono text-[#022448]">
                                  {record?.scannedAt ? (
                                    new Date(record.scannedAt).toLocaleTimeString('vi-VN')
                                  ) : (
                                    <span className="text-slate-400 italic">Chưa quét</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  {isAttended && (
                                    <span className="px-3 py-1 rounded-lg font-bold bg-[#d1fae5] text-[#065f46] border border-[#a7f3d0]">
                                       CÓ MẶT ĐÚNG GIỜ
                                    </span>
                                  )}
                                  {isLate && (
                                    <span className="px-3 py-1 rounded-lg font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                      ⚠ ĐI HỌC MUỘN
                                    </span>
                                  )}
                                  {isExcused && (
                                    <span className="px-3 py-1 rounded-lg font-bold bg-blue-50 text-[#0055c9] border border-blue-200">
                                      VẮNG CÓ PHÉP
                                    </span>
                                  )}
                                  {isDuplicate && (
                                    <span className="px-3 py-1 rounded-lg font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                      NGHI VẤN QUÉT TRÙNG
                                    </span>
                                  )}
                                  {isAbsent && !isExcused && !isLate && (
                                    <span className="px-3 py-1 rounded-lg font-bold bg-[#ffdad6] text-[#ba1a1a] border border-[#ffb4ab]">
                                      ✕ VẮNG MẶT
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
