import { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { reportService, ReportResponse } from '../services/reportService';
import { classService, SemesterDto } from '../services/classService';
import { scoreService, ScoreConfig, StudentScoreSummary } from '../services/scoreService';
import { exportReportToCSV, exportScoreReportToExcel } from '../utils/fileUtils';
import AiRiskAnalyticsTab from '../components/AiRiskAnalyticsTab';

/**
 * Component trang Báo Cáo Điểm Danh Lớp Học Phần (ReportsPage).
 * Cách thức hoạt động:
 * - Khi khởi tạo, đồng thời gọi API lấy danh sách báo cáo điểm danh (`reportService.getReports`)
 *   và danh sách học kỳ (`classService.getSemesters`), chuẩn hóa thứ tự các buổi học theo thời gian,
 *   tổng hợp danh sách học kỳ theo phân quyền (ADMIN hoặc Giảng viên) và chọn mặc định học kỳ hiện tại.
 * - Cung cấp bộ lọc theo học kỳ và ô tìm kiếm nhanh theo mã học phần, tên môn học hoặc tên lớp học phần.
 * - Hiển thị tổng quan các chỉ số chuyên cần (sĩ số, tỷ lệ chuyên cần trung bình, số sinh viên nguy cơ cấm thi,
 *   số buổi đã giảng dạy) cùng bảng chi tiết từng buổi học đã đóng (CLOSED).
 * - Hỗ trợ xuất dữ liệu báo cáo của lớp đang chọn ra file Excel/CSV và gửi cảnh báo vắng học,
 *   cũng như điều hướng sang trang chi tiết điểm danh của từng phiên học.
 *
 * @author baodang96
 */
export default function ReportsPage() {
  // Lấy thông tin người dùng đang đăng nhập từ AuthContext để kiểm tra vai trò phân quyền
  const { user } = useAuth();
  // Hàm điều hướng của React Router dùng để chuyển sang trang chi tiết phiên điểm danh
  const navigate = useNavigate();
  // State lưu danh sách toàn bộ báo cáo điểm danh của các lớp học phần đã được chuẩn hóa
  const [reports, setReports] = useState<ReportResponse[]>([]);
  // State lưu danh sách tên các học kỳ đã được tổng hợp và sắp xếp theo trình tự thời gian
  const [semesters, setSemesters] = useState<string[]>([]);
  // State lưu danh sách đối tượng học kỳ gốc từ API để tra cứu ngày bắt đầu và cờ học kỳ hiện tại
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  // State lưu tên học kỳ đang được chọn trên thanh bộ lọc (mặc định là 'Tất cả')
  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');
  // State lưu từ khóa tìm kiếm lớp học phần theo mã học phần, tên môn hoặc tên nhóm lớp
  const [searchQuery, setSearchQuery] = useState<string>('');
  // State lưu đối tượng báo cáo của lớp học phần đang được chọn để hiển thị thống kê chi tiết bên phải
  const [selectedReport, setSelectedReport] = useState<ReportResponse | null>(null);
  // State cờ đánh dấu trạng thái đang tải dữ liệu báo cáo và học kỳ từ máy chủ
  const [loading, setLoading] = useState(true);

  // State cờ đánh dấu trạng thái đang xử lý xuất báo cáo điểm danh ra file Excel/CSV
  const [isExporting, setIsExporting] = useState(false);
  // State cờ đánh dấu trạng thái đang xử lý xuất bảng điểm chuyên cần ra file Excel (.xlsx)
  const [isExportingScores, setIsExportingScores] = useState(false);
  // State cờ đánh dấu trạng thái đang gửi email/SMS cảnh báo sinh viên vắng quá quy định
  const [isSendingWarning, setIsSendingWarning] = useState(false);

  // State tab chi tiết lớp học phần: 'ATTENDANCE' | 'SCORES' | 'AI_ANALYTICS'
  const [detailTab, setDetailTab] = useState<'ATTENDANCE' | 'SCORES' | 'AI_ANALYTICS'>('ATTENDANCE');
  // State cấu hình điểm chuyên cần của lớp đang chọn
  const [scoreConfig, setScoreConfig] = useState<ScoreConfig | null>(null);
  // State bảng điểm chuyên cần sinh viên (chỉ xem) của lớp đang chọn
  const [studentScores, setStudentScores] = useState<StudentScoreSummary[]>([]);
  // State trạng thái đang tải dữ liệu bảng điểm chuyên cần
  const [loadingScores, setLoadingScores] = useState(false);
  // State thông báo lỗi khi tải bảng điểm chuyên cần
  const [scoreError, setScoreError] = useState<string | null>(null);
  // State từ khóa tìm kiếm sinh viên trong tab Thống kê điểm chuyên cần
  const [scoreSearchTerm, setScoreSearchTerm] = useState('');
  // Refs và state đồng bộ thanh cuộn ngang phía trên & phía dưới bảng điểm chuyên cần
  const topScoreScrollRef = useRef<HTMLDivElement>(null);
  const tableScoreScrollRef = useRef<HTMLDivElement>(null);
  const [scoreTableScrollWidth, setScoreTableScrollWidth] = useState(0);
  const [hasScoreHorizontalOverflow, setHasScoreHorizontalOverflow] = useState(false);

  /**
   * Hook useEffect chạy một lần khi component được gắn (mount) để tải dữ liệu ban đầu.
   * Cách thức hoạt động:
   * - Gọi song song API lấy báo cáo điểm danh và danh sách học kỳ qua `Promise.all`.
   * - Sắp xếp danh sách buổi học (`sessions`) trong từng báo cáo theo thời gian `startedAt` tăng dần.
   * - Nếu người dùng là ADMIN thì gộp học kỳ từ cả API và báo cáo; nếu là Giảng viên thì chỉ lấy các học kỳ có báo cáo giảng dạy.
   * - Sắp xếp các học kỳ theo ngày bắt đầu (`startDate`), tự động chọn học kỳ hiện tại (`isCurrent`) hoặc học kỳ gần nhất,
   *   chọn báo cáo đầu tiên làm mặc định và tắt trạng thái `loading` khi hoàn tất.
   * Tác giả: baodang96
   */
  useEffect(() => {
    Promise.all([
      reportService.getReports(),
      classService.getSemesters().catch(() => []),
    ])
      .then(([reportData, semData]) => {
        // Biến cục bộ lưu danh sách báo cáo sau khi chuẩn hóa và sắp xếp các buổi học theo thời gian tăng dần
        const normalizedReports = (reportData || []).map((r) => ({
          ...r,
          sessions: [...(r.sessions || [])].sort(
            (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
          ),
        }));
        setReports(normalizedReports);

        setSemestersList(semData);
        // Biến cục bộ trích xuất danh sách tên học kỳ hợp lệ (khác rỗng) từ dữ liệu báo cáo
        const semNamesFromReports = reportData
          .map((r) => r.semester)
          .filter((s): s is string => !!s);
        // Biến cục bộ lưu danh sách tên học kỳ duy nhất sau khi gộp theo vai trò người dùng
        let combinedSemesters: string[];
        if (user?.role === 'ADMIN') {
          // Biến cục bộ lấy danh sách tên toàn bộ các học kỳ trả về từ API dành cho Quản trị viên
          const semNamesFromApi = semData.map((s) => s.name);
          combinedSemesters = Array.from(
            new Set([...semNamesFromApi, ...semNamesFromReports])
          );
        } else {
          // Giảng viên: chỉ load học kì mà bản thân có dữ liệu học phần/báo cáo
          combinedSemesters = Array.from(new Set(semNamesFromReports));
        }

        // Sort semesters chronologically by start date
        combinedSemesters.sort((a, b) => {
          // Biến cục bộ tra cứu thông tin chi tiết của học kỳ a để lấy ngày bắt đầu
          const semA = semData.find(s => s.name === a);
          // Biến cục bộ tra cứu thông tin chi tiết của học kỳ b để lấy ngày bắt đầu
          const semB = semData.find(s => s.name === b);
          if (semA?.startDate && semB?.startDate) {
            return semA.startDate.localeCompare(semB.startDate);
          }
          return a.localeCompare(b);
        });

        setSemesters(combinedSemesters);

        // Biến cục bộ tìm học kỳ được đánh dấu là học kỳ hiện tại trong hệ thống
        const currentSem = semData.find((s) => s.isCurrent);
        if (currentSem && combinedSemesters.includes(currentSem.name)) {
          setSelectedSemester(currentSem.name);
        } else if (combinedSemesters.length > 0) {
          setSelectedSemester(combinedSemesters[combinedSemesters.length - 1]);
        }

        if (reportData.length > 0) {
          setSelectedReport(reportData[0]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  /**
   * Biến ghi nhớ (useMemo) lưu danh sách báo cáo lớp học phần sau khi áp dụng bộ lọc học kỳ và từ khóa tìm kiếm.
   * Cách thức hoạt động:
   * - Tính toán lại mỗi khi `reports`, `selectedSemester` hoặc `searchQuery` thay đổi.
   * - Kiểm tra từng báo cáo xem có thuộc học kỳ đang chọn (hoặc chọn 'Tất cả') và có chứa từ khóa tìm kiếm
   *   trong mã học phần (`courseCode`), tên môn học (`courseName`) hoặc tên lớp (`classGroupName`) hay không.
   * - Trả về mảng các `ReportResponse` thỏa mãn đồng thời cả hai điều kiện.
   * Tác giả: baodang96
   */
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      // Biến cục bộ kiểm tra báo cáo có khớp với học kỳ đang được chọn trên bộ lọc hay không
      const matchesSemester =
        selectedSemester === 'Tất cả' ||
        !r.semester ||
        r.semester === selectedSemester;
      // Biến cục bộ chuẩn hóa chuỗi từ khóa tìm kiếm về chữ thường và loại bỏ khoảng trắng hai đầu
      const q = searchQuery.toLowerCase().trim();
      // Biến cục bộ kiểm tra mã học phần, tên môn học hoặc tên lớp học phần có chứa từ khóa tìm kiếm hay không
      const matchesSearch =
        !q ||
        r.courseCode.toLowerCase().includes(q) ||
        r.courseName.toLowerCase().includes(q) ||
        r.classGroupName.toLowerCase().includes(q);

      return matchesSemester && matchesSearch;
    });
  }, [reports, selectedSemester, searchQuery]);

  /**
   * Hook useEffect đồng bộ lại lớp học phần đang được chọn (`selectedReport`) khi danh sách đã lọc (`filteredReports`) thay đổi.
   * Cách thức hoạt động:
   * - Nếu danh sách lọc có phần tử và lớp đang chọn không còn nằm trong danh sách lọc thì tự động chọn phần tử đầu tiên.
   * - Nếu danh sách lọc rỗng thì đặt `selectedReport` về `null`.
   * Tác giả: baodang96
   */
  useEffect(() => {
    if (filteredReports.length > 0) {
      // Biến cục bộ kiểm tra xem báo cáo đang chọn hiện tại có còn tồn tại trong danh sách sau khi lọc hay không
      const exists = filteredReports.some(
        (r) => r.classGroupId === selectedReport?.classGroupId
      );
      if (!exists) {
        setSelectedReport(filteredReports[0]);
      }
    } else {
      setSelectedReport(null);
    }
  }, [filteredReports]);

  // Tải bảng điểm chuyên cần (chỉ xem) khi đổi lớp học phần được chọn
  useEffect(() => {
    const classGroupId = selectedReport?.classGroupId;
    setScoreSearchTerm('');
    setScoreError(null);

    if (!classGroupId) {
      setScoreConfig(null);
      setStudentScores([]);
      setLoadingScores(false);
      return;
    }

    let cancelled = false;
    setLoadingScores(true);

    (async () => {
      try {
        const cfg = await scoreService.getScoreConfig(classGroupId);
        if (cancelled) return;
        setScoreConfig(cfg);

        if (cfg.enabled) {
          const scoreData = await scoreService.getClassScores(classGroupId);
          if (cancelled) return;
          const sortedScores = (scoreData || []).map((s) => ({
            ...s,
            sessionScores: [...(s.sessionScores || [])].sort((a, b) => {
              if (a.sessionNumber != null && b.sessionNumber != null) {
                return a.sessionNumber - b.sessionNumber;
              }
              if (a.sessionStartedAt && b.sessionStartedAt) {
                return (
                  new Date(a.sessionStartedAt).getTime() -
                  new Date(b.sessionStartedAt).getTime()
                );
              }
              return 0;
            }),
          }));
          setStudentScores(sortedScores);
        } else {
          setStudentScores([]);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Lỗi tải điểm chuyên cần:', err);
          setScoreConfig(null);
          setStudentScores([]);
          setScoreError('Không thể tải dữ liệu bảng điểm chuyên cần của lớp này.');
        }
      } finally {
        if (!cancelled) {
          setLoadingScores(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedReport?.classGroupId]);

  const filteredStudentScores = useMemo(() => {
    const q = scoreSearchTerm.toLowerCase().trim();
    if (!q) return studentScores;
    return studentScores.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.studentEmail.toLowerCase().includes(q)
    );
  }, [studentScores, scoreSearchTerm]);

  // Đo chiều rộng bảng điểm chuyên cần để đồng bộ thanh cuộn ngang phía trên và phía dưới
  useEffect(() => {
    if (detailTab !== 'SCORES' || !scoreConfig?.enabled || loadingScores) {
      setHasScoreHorizontalOverflow(false);
      setScoreTableScrollWidth(0);
      return;
    }

    const updateScrollMetrics = () => {
      const container = tableScoreScrollRef.current;
      if (!container) return;
      const scrollWidth = container.scrollWidth;
      const clientWidth = container.clientWidth;
      setScoreTableScrollWidth(scrollWidth);
      setHasScoreHorizontalOverflow(scrollWidth > clientWidth + 1);
    };

    const rafId = requestAnimationFrame(updateScrollMetrics);
    const container = tableScoreScrollRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollMetrics);
      observer.observe(container);
      const tableEl = container.querySelector('table');
      if (tableEl) observer.observe(tableEl);
    }

    window.addEventListener('resize', updateScrollMetrics);
    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', updateScrollMetrics);
    };
  }, [detailTab, scoreConfig?.enabled, loadingScores, filteredStudentScores]);

  const handleTopScoreScroll = () => {
    const topEl = topScoreScrollRef.current;
    const tableEl = tableScoreScrollRef.current;
    if (topEl && tableEl && tableEl.scrollLeft !== topEl.scrollLeft) {
      tableEl.scrollLeft = topEl.scrollLeft;
    }
  };

  const handleBottomScoreScroll = () => {
    const topEl = topScoreScrollRef.current;
    const tableEl = tableScoreScrollRef.current;
    if (topEl && tableEl && topEl.scrollLeft !== tableEl.scrollLeft) {
      topEl.scrollLeft = tableEl.scrollLeft;
    }
  };

  /**
   * Hàm xử lý sự kiện xuất dữ liệu báo cáo điểm danh của lớp học phần đang chọn ra file CSV/Excel.
   * Cách thức hoạt động:
   * - Kiểm tra nếu chưa có `selectedReport` thì hiển thị hộp thoại cảnh báo và kết thúc.
   * - Bật trạng thái `isExporting`, gọi hàm tiện ích `exportReportToCSV(selectedReport)` để tạo và tải file về máy,
   *   ghi log nếu phát sinh lỗi và đặt hẹn giờ tắt trạng thái `isExporting` sau 800ms.
   * Tác giả: baodang96
   */
  const handleExportExcel = () => {
    if (!selectedReport) {
      alert('Không có dữ liệu báo cáo để xuất!');
      return;
    }
    setIsExporting(true);
    try {
      exportReportToCSV(selectedReport);
    } catch (e) {
      console.error('Lỗi xuất báo cáo:', e);
    } finally {
      setTimeout(() => setIsExporting(false), 800);
    }
  };

  const handleExportScoreExcel = () => {
    if (!selectedReport) {
      alert('Không có lớp học phần được chọn để xuất điểm chuyên cần!');
      return;
    }
    if (!scoreConfig?.enabled) {
      alert('Lớp học phần này hiện đang tắt tính năng tính điểm chuyên cần.');
      return;
    }
    if (studentScores.length === 0) {
      alert('Chưa có dữ liệu điểm chuyên cần sinh viên để xuất!');
      return;
    }
    setIsExportingScores(true);
    try {
      const fallbackLecturer = user?.role === 'LECTURER' ? user.name : undefined;
      exportScoreReportToExcel(selectedReport, studentScores, fallbackLecturer);
    } catch (e) {
      console.error('Lỗi xuất Excel điểm chuyên cần:', e);
      alert('Không thể xuất tệp Excel điểm chuyên cần!');
    } finally {
      setTimeout(() => setIsExportingScores(false), 600);
    }
  };

  /**
   * Hàm xử lý sự kiện gửi thông báo cảnh báo vắng học (email & SMS) tới sinh viên và phụ huynh.
   * Cách thức hoạt động:
   * - Bật cờ `isSendingWarning` sang `true` để vô hiệu hóa nút bấm và hiển thị trạng thái đang gửi.
   * - Sau khoảng thời gian xử lý 1200ms, đặt lại `isSendingWarning` về `false` và hiển thị thông báo gửi thành công.
   * Tác giả: baodang96
   */
  const handleSendWarning = () => {
    setIsSendingWarning(true);
    setTimeout(() => {
      setIsSendingWarning(false);
      alert(
        'Đã gửi thư điện tử & SMS cảnh báo vắng quá 20% tới sinh viên và phụ huynh thành công!'
      );
    }, 1200);
  };

  /**
   * Hàm xử lý điều hướng mở trang xem chi tiết danh sách điểm danh của một buổi học cụ thể.
   * Cách thức hoạt động:
   * - Nhận vào mã định danh phiên học `sessionId` (kiểu `string`).
   * - Sử dụng `navigate` để chuyển hướng trình duyệt tới đường dẫn `/sessions/${sessionId}/attendance`.
   * Tác giả: baodang96
   */
  const handleOpenSessionDetails = (sessionId: string) => {
    navigate(`/sessions/${sessionId}/attendance`);
  };

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tổng hợp báo cáo điểm danh...
        </div>
      </div>
    );
  }

  // Biến cục bộ xác định người dùng hiện tại có quyền Quản trị viên (ADMIN) hay không để hiển thị nhãn tiêu đề tương ứng
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
            {isAdmin
              ? 'Quản Trị Viên · Báo Cáo & Thống Kê Toàn Trường'
              : 'Giảng Viên · Báo Cáo & Thống Kê Chuyên Cần'}
          </div>
          <h1 className="page-title">Báo Cáo Điểm Danh Lớp Học Phần</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Theo dõi tỷ lệ đi học, cảnh báo sinh viên nguy cơ cấm thi và chốt dữ liệu học vụ
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportExcel}
            disabled={isExporting || !selectedReport}
            className="btn-accent text-xs py-2.5 px-4 flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExporting ? 'Đang Xuất Excel...' : 'Xuất Excel Báo Cáo Điểm Danh'}
          </button>

          <button
            onClick={handleExportScoreExcel}
            disabled={isExportingScores || loadingScores || !selectedReport || !scoreConfig?.enabled}
            title={
              !scoreConfig?.enabled
                ? 'Lớp học phần này chưa bật tính điểm chuyên cần'
                : 'Xuất file Excel (.xlsx) thống kê điểm chuyên cần của lớp đang chọn'
            }
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExportingScores ? 'Đang Xuất Điểm...' : 'Xuất Excel Điểm Chuyên Cần'}
          </button>

          {/* <button
            onClick={handleSendWarning}
            disabled={isSendingWarning}
            className="btn-danger text-xs py-2.5 px-4 flex items-center gap-2 shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {isSendingWarning ? 'Đang Gửi...' : 'Gửi Cảnh Báo Vắng'}
          </button> */}
        </div>
      </div>

      {/* Main Content: Left Filter Sidebar + Right Report Details */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* COLUMN 1: LEFT FILTER SIDEBAR */}
        <div className="space-y-4">
          {/* Semester Selector Card */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block flex items-center gap-1.5">
              <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Chọn Học Kỳ
            </label>
            <div className="relative">
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="w-full text-xs font-black text-[#022448] bg-[#f0f4fc] border border-iuh-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0055c9] cursor-pointer appearance-none pr-8"
              >
                <option value="Tất cả">📅 Tất cả học kỳ</option>
                {semesters.map((sem) => {
                  // Biến cục bộ kiểm tra xem học kỳ đang duyệt có phải là học kỳ hiện tại hay không
                  const isCurrent = semestersList.find((s) => s.name === sem)?.isCurrent;
                  return (
                    <option key={sem} value={sem}>
                      📅 {sem} {isCurrent ? ' [Hiện tại]' : ''}
                    </option>
                  );
                })}
              </select>
              <svg className="w-4 h-4 text-[#0055c9] absolute right-2.5 top-3 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>

          {/* Search Input for Class List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Lớp Học Phần ({filteredReports.length})
              </h2>
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Tìm mã HP, tên môn..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs font-medium pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0055c9] bg-white shadow-sm"
              />
              <svg className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Class Selection List */}
          <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-2 space-y-2 max-h-[560px] overflow-y-auto">
            {filteredReports.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 font-medium">
                Không tìm thấy lớp học phần nào phù hợp.
              </div>
            ) : (
              filteredReports.map((r) => {
                // Biến cục bộ kiểm tra xem lớp học phần hiện tại có đang được người dùng chọn hay không
                const isSelected = r.classGroupId === selectedReport?.classGroupId;

                return (
                  <button
                    key={r.classGroupId}
                    onClick={() => setSelectedReport(r)}
                    className={`w-full text-left p-3 rounded-xl border transition-all relative overflow-hidden flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-[#e5eeff] border-[#adc8f5] shadow-sm'
                        : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#0055c9]" />
                    )}
                    <div className="flex items-center justify-between gap-1">
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                        isSelected ? 'bg-[#0055c9] text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {r.courseCode}
                      </span>
                      {r.semester && (
                        <span className="text-[10px] font-bold text-slate-400">
                          {r.semester}
                        </span>
                      )}
                    </div>

                    <div className={`text-xs font-bold line-clamp-1 ${
                      isSelected ? 'text-[#0055c9]' : 'text-[#022448]'
                    }`}>
                      {r.classGroupName}
                    </div>

                    <div className="text-[11px] text-slate-500 font-medium line-clamp-1">
                      {r.courseName}
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 mt-0.5 text-[10px] font-semibold">
                      <span className="text-slate-500">{r.totalEnrolled} SV</span>
                      {r.warningStudentCount > 0 ? (
                        <span className="text-[#ba1a1a] bg-[#ffdad6] px-1.5 py-0.5 rounded font-bold">
                          {r.warningStudentCount} nguy cơ
                        </span>
                      ) : (
                        <span className="text-[#10b981] font-bold">
                          {r.averageAttendancePercent}% đi học
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* COLUMN 2: SELECTED CLASS REPORT & STATS */}
        <div className="lg:col-span-3 space-y-6">
          {!selectedReport ? (
            <div className="glass-card p-12 text-center">
              <svg className="w-12 h-12 text-slate-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-slate-500 font-medium">Chưa chọn lớp học phần hoặc không có dữ liệu báo cáo</p>
            </div>
          ) : (
            <>
              {/* Header Banner of Selected Class */}
              <div className="glass-card p-5 border-l-4 border-l-[#0055c9] flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0055c9] uppercase tracking-wider mb-1">
                    <span>Mã HP: {selectedReport.courseCode}</span>
                    {selectedReport.semester && <span>· Học Kỳ: {selectedReport.semester}</span>}
                  </div>
                  <h2 className="text-xl font-black text-[#022448]">
                    Lớp: {selectedReport.classGroupName}
                  </h2>
                  <p className="text-sm font-semibold text-slate-600 mt-0.5">
                    Môn học: {selectedReport.courseName}
                    {selectedReport.lecturerName ? ` · Giảng viên: ${selectedReport.lecturerName}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-[#f0f4fc] px-4 py-2.5 rounded-xl border border-iuh-200">
                  <div className="text-right">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">Tỷ Lệ Chuyên Cần TBC</div>
                    <div className="text-lg font-black text-[#10b981]">{selectedReport.averageAttendancePercent}%</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#10b981]/10 flex items-center justify-center text-[#10b981]">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Key Stat Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Card 1: Total Enrolled */}
                <div className="glass-card p-5 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Tổng Sinh Viên</p>
                    <p className="text-3xl font-black text-[#022448] font-display mt-1">
                      {selectedReport.totalEnrolled} <span className="text-xs font-normal text-slate-500">SV</span>
                    </p>
                    <p className="text-[11px] text-[#065f46] font-bold mt-1">Sĩ số lớp đầy đủ</p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                </div>

                {/* Card 2: Average Attendance Rate */}
                <div className="glass-card p-5 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Tỷ Lệ Chuyên Cần TBC</p>
                    <p className="text-3xl font-black text-[#10b981] font-display mt-1">
                      {selectedReport.averageAttendancePercent}%
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-1">Trung bình toàn bộ các buổi</p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981]">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                </div>

                {/* Card 3: Exam Ban Warning */}
                <div className="glass-card p-5 border border-[#ffdad6] bg-[#ffdad6]/30 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#ba1a1a] tracking-wider">Nguy Cơ Cấm Thi (Vắng ≥ 15%)</p>
                    <p className="text-3xl font-black text-[#ba1a1a] font-display mt-1">
                      {selectedReport.warningStudentCount} <span className="text-xs font-normal text-[#ba1a1a]">Sinh viên</span>
                    </p>
                    <p className="text-[11px] text-[#b45309] font-bold mt-1">Vắng ≥ 15% môn học hoặc cấm thi</p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-[#ffdad6] border border-[#ba1a1a]/40 flex items-center justify-center text-[#ba1a1a] animate-pulse">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                </div>

                {/* Card 4: Conducted Sessions */}
                <div className="glass-card p-5 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Số Buổi Đã Giảng Dạy</p>
                    <p className="text-3xl font-black text-[#022448] font-display mt-1">
                      {selectedReport.totalSessions} <span className="text-xs font-normal text-slate-500">/ {selectedReport.courseTotalSessions || 15} Buổi</span>
                    </p>
                    <p className="text-[11px] text-[#0055c9] font-bold mt-1">
                      Tiến độ chương trình đạt {Math.min(100, Math.round((selectedReport.totalSessions / (selectedReport.courseTotalSessions || 15)) * 100))}%
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Detail Section with 2 Tabs: Thống kê điểm danh & Thống kê điểm chuyên cần */}
              <div className="glass-card overflow-hidden">
                {/* Tab Bar */}
                <div className="px-6 pt-4 pb-3 border-b border-iuh-100 bg-[#f8fafc] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailTab('ATTENDANCE')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      detailTab === 'ATTENDANCE'
                        ? 'bg-[#0055c9] text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    Thống kê điểm danh
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailTab('SCORES')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      detailTab === 'SCORES'
                        ? 'bg-[#0055c9] text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Thống kê điểm chuyên cần
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailTab('AI_ANALYTICS')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      detailTab === 'AI_ANALYTICS'
                        ? 'bg-[#0055c9] text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                    Dự báo & Đánh giá AI
                  </button>
                </div>

                {/* TAB 1: THỐNG KÊ ĐIỂM DANH */}
                {detailTab === 'ATTENDANCE' && (
                  <>
                    <div className="px-6 py-4 border-b border-iuh-100 flex items-center justify-between bg-[#f8fafc]">
                      <div>
                        <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
                          <svg className="w-5 h-5 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                          Chi Tiết Từng Buổi Học Đã Diễn Ra ({selectedReport.sessions.length} Buổi)
                        </h2>
                        <p className="text-xs text-[#64748b] mt-0.5 font-medium">
                          Báo cáo chỉ tổng hợp các phiên điểm danh đã đóng (CLOSED) để chốt số liệu chính xác
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto overflow-y-auto max-h-[540px]">
                      <table className="w-full text-left border-separate border-spacing-0">
                        <thead>
                          <tr className="text-xs font-bold text-[#022448] uppercase tracking-wider">
                            <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Buổi #</th>
                            <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Ngày Điểm Danh</th>
                            <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Số SV Có Mặt</th>
                            <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3.5">Sĩ số lớp</th>
                            <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5">Tỷ Lệ Chuyên Cần</th>
                            <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3.5 text-right">Quản Lý Chi Tiết</th>
                          </tr>
                        </thead>
                        <tbody className="text-sm font-medium [&_td]:border-b [&_td]:border-iuh-100">
                          {selectedReport.sessions.map((session, idx) => (
                            <tr
                              key={session.sessionId}
                              onClick={() => handleOpenSessionDetails(session.sessionId)}
                              className="hover:bg-[#e5eeff]/50 transition-colors cursor-pointer group"
                            >
                              <td className="px-5 py-4 font-black text-[#022448]">Buổi {idx + 1}</td>
                              <td className="px-5 py-4 text-[#022448] font-bold">
                                {new Date(session.startedAt).toLocaleDateString('vi-VN', {
                                  weekday: 'short',
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </td>
                              <td className="px-5 py-4 font-black text-[#10b981]">
                                {session.attendedCount} Sinh viên
                              </td>
                              <td className="px-4 py-4 text-[#43474e]">
                                {session.enrolledCount} Sinh viên
                              </td>
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <span className="text-xs font-bold text-[#022448]">
                                    {session.attendancePercent}%
                                  </span>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-right">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenSessionDetails(session.sessionId);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-white border border-[#adc8f5] text-[#0055c9] font-bold text-xs shadow-sm hover:bg-[#0055c9] hover:text-white transition-all inline-flex items-center gap-1.5"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                  </svg>
                                  Chi Tiết Phiên
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {/* TAB 2: THỐNG KÊ ĐIỂM CHUYÊN CẦN (CHỈ XEM) */}
                {detailTab === 'SCORES' && (
                  <div className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-black text-[#022448]">
                          Bảng Điểm Chuyên Cần Sinh Viên
                        </h2>
                        <p className="text-xs text-[#64748b] mt-0.5 font-medium">
                          Chế độ chỉ xem — Để chỉnh sửa điểm vui lòng thao tác tại trang Quản lý điểm của lớp học phần
                        </p>
                      </div>
                      {scoreConfig?.enabled && (
                        <div className="relative w-full sm:w-72">
                          <input
                            type="text"
                            placeholder="Tìm sinh viên..."
                            value={scoreSearchTerm}
                            onChange={(e) => setScoreSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0055c9]"
                          />
                          <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                          </svg>
                        </div>
                      )}
                    </div>

                    {loadingScores ? (
                      <div className="py-12 flex justify-center items-center">
                        <div className="flex items-center gap-3 text-[#0055c9] font-bold text-xs animate-pulse">
                          <div className="w-4 h-4 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
                          Đang tải bảng điểm chuyên cần sinh viên...
                        </div>
                      </div>
                    ) : scoreError ? (
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center text-xs font-bold text-rose-700">
                        {scoreError}
                      </div>
                    ) : !scoreConfig?.enabled ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-2">
                        <h3 className="text-sm font-bold text-amber-900">
                          Tính năng tính điểm chuyên cần hiện đang TẮT cho lớp này
                        </h3>
                        <p className="text-xs text-amber-700 max-w-md mx-auto">
                          Lớp học phần này chưa bật cấu hình chấm điểm chuyên cần.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                        {/* Thanh cuộn ngang phía trên bảng (chỉ hiển thị khi chiều ngang vượt khung) */}
                        {hasScoreHorizontalOverflow && (
                          <div
                            ref={topScoreScrollRef}
                            onScroll={handleTopScoreScroll}
                            className="overflow-x-auto overflow-y-hidden border-b border-slate-200 bg-slate-50/80"
                            aria-label="Thanh cuộn ngang phía trên bảng điểm"
                          >
                            <div style={{ width: `${scoreTableScrollWidth}px`, height: '12px' }} />
                          </div>
                        )}

                        {/* Khung bảng cố định chiều cao hiển thị ~10 sinh viên, cuộn dọc & cuộn ngang phía dưới */}
                        <div
                          ref={tableScoreScrollRef}
                          onScroll={handleBottomScoreScroll}
                          className="overflow-x-auto overflow-y-auto max-h-[540px]"
                        >
                          <table className="w-full text-left text-xs border-separate border-spacing-0">
                            <thead className="text-[#022448] font-bold">
                              <tr className="h-[44px]">
                                <th className="sticky top-0 left-0 z-30 w-9 min-w-[36px] px-2 py-2 text-center bg-[#f0f4fc] border-b border-slate-200">
                                  #
                                </th>
                                <th className="sticky top-0 left-9 z-30 min-w-[160px] max-w-[185px] px-2.5 py-2 bg-[#f0f4fc] border-b border-r border-slate-200">
                                  Sinh Viên
                                </th>
                                {studentScores[0]?.sessionScores.map((ss, idx) => (
                                  <th
                                    key={ss.sessionId}
                                    className="sticky top-0 z-20 min-w-[52px] px-1.5 py-2 text-center whitespace-nowrap bg-[#f0f4fc] border-b border-slate-200 text-[11px]"
                                  >
                                    <div>Buổi {ss.sessionNumber || idx + 1}</div>
                                    {ss.sessionStartedAt && (
                                      <div className="text-[9px] text-slate-400 font-normal leading-tight mt-0.5">
                                        {new Date(ss.sessionStartedAt).toLocaleDateString('vi-VN', {
                                          day: '2-digit',
                                          month: '2-digit',
                                        })}
                                      </div>
                                    )}
                                  </th>
                                ))}
                                <th className="sticky top-0 right-0 z-30 min-w-[66px] px-2.5 py-2 text-center whitespace-nowrap font-black bg-blue-100 text-[#0055c9] border-b border-l border-blue-200">
                                  Điểm CC
                                </th>
                              </tr>
                            </thead>
                            <tbody className="font-medium">
                              {filteredStudentScores.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={(studentScores[0]?.sessionScores.length || 0) + 3}
                                    className="p-6 text-center text-slate-400"
                                  >
                                    Không tìm thấy dữ liệu sinh viên nào.
                                  </td>
                                </tr>
                              ) : (
                                filteredStudentScores.map((studentSummary, idx) => (
                                  <tr
                                    key={studentSummary.studentId}
                                    className="h-[48px] group hover:bg-blue-50/40 transition-colors"
                                  >
                                    <td className="sticky left-0 z-10 w-9 min-w-[36px] px-2 py-1.5 text-center text-slate-400 font-mono text-[11px] bg-white group-hover:bg-blue-50/60 border-b border-slate-100">
                                      {idx + 1}
                                    </td>
                                    <td className="sticky left-9 z-10 min-w-[160px] max-w-[185px] px-2.5 py-1.5 bg-white group-hover:bg-blue-50/60 border-b border-r border-slate-100">
                                      <p
                                        className="font-bold text-[#022448] text-[11px] leading-tight truncate"
                                        title={studentSummary.studentName}
                                      >
                                        {studentSummary.studentName}
                                      </p>
                                      <p
                                        className="text-[10px] text-slate-400 leading-tight truncate mt-0.5"
                                        title={studentSummary.studentEmail}
                                      >
                                        {studentSummary.studentEmail}
                                      </p>
                                    </td>

                                    {studentSummary.sessionScores.map((ss) => (
                                      <td
                                        key={ss.sessionId}
                                        className="px-1.5 py-1.5 text-center border-b border-slate-100"
                                      >
                                        <span
                                          className={`inline-block min-w-[30px] px-1.5 py-0.5 rounded-md text-[11px] font-black border select-none ${
                                            ss.isManuallyAdjusted
                                              ? 'bg-purple-50 text-purple-700 border-purple-300'
                                              : ss.score === 0
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                              : ss.score > 0
                                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                                              : ss.score >= -0.5
                                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                                              : 'bg-rose-50 text-rose-700 border-rose-200'
                                          }`}
                                          title={`Lý do: ${ss.reason || 'N/A'}${ss.isManuallyAdjusted ? ' (Đã sửa thủ công)' : ''}`}
                                        >
                                          {ss.score > 0 ? `+${ss.score}` : ss.score} {ss.isManuallyAdjusted && '✏️'}
                                        </span>
                                      </td>
                                    ))}

                                    <td className="sticky right-0 z-10 px-2.5 py-1.5 text-center bg-blue-50 font-black text-xs text-[#0055c9] border-b border-l border-blue-100">
                                      {studentSummary.totalScore ?? studentSummary.averageScore}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: DỰ BÁO & ĐÁNH GIÁ AI */}
                {detailTab === 'AI_ANALYTICS' && selectedReport && (
                  <AiRiskAnalyticsTab courseId={selectedReport.classGroupId} />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
