import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';
import { sessionService, SessionResponse } from '../services/sessionService';
import { exportSessionAttendanceToCSV } from '../utils/fileUtils';
import { aiAnalyticsService, SessionFraudReportDto } from '../services/aiAnalyticsService';

/**
 * Component trang Quản lý chi tiết điểm danh của một phiên học cụ thể.
 * Cách thức hoạt động:
 * - Lấy mã phiên điểm danh (`sessionId`) từ tham số URL và gọi đồng thời API lấy thông tin phiên cùng danh sách điểm danh sinh viên.
 * - Tự động kiểm tra định kỳ mỗi 30 giây để phát hiện và cập nhật trạng thái phiên sang hết hạn ('EXPIRED') nếu quá thời hạn hiệu lực mã QR.
 * - Tính toán các chỉ số thống kê chuyên cần (sĩ số, có mặt, đi muộn, vắng có phép, vắng không phép, nghi vấn, tỷ lệ chuyên cần) và hỗ trợ lọc/tìm kiếm sinh viên.
 * - Cho phép giảng viên thay đổi trạng thái điểm danh hoặc nhập ghi chú trực tiếp cho từng sinh viên, đồng thời hỗ trợ xuất file CSV và in danh sách.
 * @author baodang96
 */
export default function SessionDetailPage() {
  // Biến lấy mã định danh phiên điểm danh (sessionId) từ tham số đường dẫn URL
  const { sessionId } = useParams<{ sessionId: string }>();
  // Biến hàm điều hướng trang của React Router dùng để chuyển hướng quay về trang báo cáo
  const navigate = useNavigate();

  // State lưu trữ thông tin chi tiết của phiên điểm danh hiện tại
  const [session, setSession] = useState<SessionResponse | null>(null);
  // State lưu trữ danh sách kết quả điểm danh của toàn bộ sinh viên trong lớp học phần
  const [attendanceList, setAttendanceList] = useState<AttendanceResponse[]>([]);
  // State quản lý trạng thái đang tải dữ liệu chi tiết phiên điểm danh từ máy chủ
  const [loading, setLoading] = useState(true);
  // State lưu chuỗi từ khóa tìm kiếm sinh viên theo MSSV, họ tên hoặc email
  const [studentSearch, setStudentSearch] = useState('');
  // State lưu giá trị bộ lọc theo trạng thái điểm danh (mặc định là 'ALL' - hiển thị tất cả)
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  // State lưu bản nháp ghi chú của giảng viên cho từng sinh viên (ánh xạ theo mã sinh viên) trước khi lưu
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  // State lưu mã sinh viên đang được gửi yêu cầu cập nhật lên máy chủ để khóa nút thao tác và hiển thị vòng xoay tải
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  // State lưu nội dung thông báo nhanh (toast) hiển thị ở góc trên bên phải sau khi cập nhật thành công
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // State lưu kết quả phân tích gian lận AI cho phiên điểm danh
  const [fraudReport, setFraudReport] = useState<SessionFraudReportDto | null>(null);
  const [analyzingFraud, setAnalyzingFraud] = useState(false);

  const handleAnalyzeFraud = async () => {
    if (!sessionId) return;
    setAnalyzingFraud(true);
    try {
      const report = await aiAnalyticsService.analyzeSessionFraud(sessionId);
      setFraudReport(report);
      if (!report.aiServiceAvailable) {
        setToastMessage('AI Analytics Service tạm thời chưa kết nối.');
      } else {
        const byStudent = new Map(report.records.map((r) => [r.studentId, r]));
        setAttendanceList((prev) =>
          prev.map((item) => {
            const found = byStudent.get(item.studentId);
            if (!found) return item;
            return {
              ...item,
              fraudScore: found.fraudScore,
              fraudLevel: found.fraudLevel,
              fraudReasons: found.reasons,
            };
          })
        );
        setToastMessage(
          `Đã phân tích AI: ${report.highRiskCount} nguy cơ cao, ${report.suspiciousCount} nghi vấn.`
        );
      }
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err) {
      console.error('Lỗi phân tích gian lận AI:', err);
      setToastMessage('Không thể chạy phân tích gian lận AI.');
      setTimeout(() => setToastMessage(null), 3500);
    } finally {
      setAnalyzingFraud(false);
    }
  };

  /**
   * Hook useEffect tải dữ liệu thông tin phiên học và danh sách điểm danh sinh viên khi `sessionId` thay đổi.
   * Cách thức hoạt động: Kiểm tra nếu có `sessionId` thì bật trạng thái `loading`, gọi song song `sessionService.getSession`
   * và `attendanceService.getSessionAttendance` bằng `Promise.all`, chuẩn hóa trạng thái phiên học, lưu danh sách điểm danh,
   * khởi tạo bảng ghi chú nháp `draftNotes` cho từng sinh viên và tắt `loading` khi hoàn tất.
   * Tác giả: baodang96
   */
  useEffect(() => {
    if (!sessionId) return;

    setLoading(true);
    Promise.all([
      sessionService.getSession(sessionId).catch(() => null),
      attendanceService.getSessionAttendance(sessionId),
    ])
      .then(([sessionData, attendanceData]) => {
        if (sessionData) {
          // Biến lưu đối tượng phiên điểm danh sau khi đã kiểm tra và đồng bộ lại trạng thái hết hạn
          const checkedSession = sessionService.checkAndUpdateStatus(sessionData);
          setSession(checkedSession);
        }
        setAttendanceList(attendanceData);

        // Biến đối tượng ánh xạ từ mã sinh viên sang nội dung ghi chú hiện có để khởi tạo state draftNotes
        const notesMap: Record<string, string> = {};
        attendanceData.forEach((item) => {
          notesMap[item.studentId] = item.note || '';
        });
        setDraftNotes(notesMap);
      })
      .catch((err) => {
        console.error('Lỗi tải dữ liệu phiên điểm danh:', err);
      })
      .finally(() => setLoading(false));
  }, [sessionId]);

  /**
   * Hook useEffect thiết lập bộ kiểm tra định kỳ mỗi 30 giây đối với phiên điểm danh đang hoạt động ('ACTIVE').
   * Cách thức hoạt động: Nếu phiên hiện tại đang ở trạng thái 'ACTIVE', chạy hàm kiểm tra hết hạn ngay lập tức và lặp lại
   * mỗi 30 giây; khi phát hiện quá thời gian hiệu lực QR thì cập nhật trạng thái phiên sang 'EXPIRED' và đồng bộ lại với máy chủ,
   * đồng thời dọn dẹp bộ định thời (`clearInterval`) khi component unmount hoặc thông tin phiên thay đổi.
   * Tác giả: baodang96
   */
  useEffect(() => {
    if (!session || session.status !== 'ACTIVE') return;

    /**
     * Hàm kiểm tra thời hạn hiệu lực của phiên điểm danh hiện tại và cập nhật trạng thái nếu đã hết hạn.
     * Cách thức hoạt động: Gọi `sessionService.isExpired(session)` để kiểm tra; nếu phiên đã quá hạn thì cập nhật state `session`
     * sang trạng thái 'EXPIRED' kèm thời gian kết thúc, sau đó gọi lại API `getSession` để đồng bộ dữ liệu mới nhất từ máy chủ.
     * Tác giả: baodang96
     */
    const checkExpiry30s = () => {
      if (sessionService.isExpired(session)) {
        // Biến tạo bản sao đối tượng phiên điểm danh với trạng thái cập nhật thành 'EXPIRED' và thời điểm kết thúc bằng hạn QR
        const expiredSession = { ...session, status: 'EXPIRED' as const, endedAt: session.qrExpiresAt };
        setSession(expiredSession);
        if (sessionId) {
          sessionService.getSession(sessionId).then((latest) => {
            setSession(sessionService.checkAndUpdateStatus(latest));
          }).catch(() => {});
        }
      }
    };

    checkExpiry30s();
    // Biến lưu ID bộ định thời thực thi hàm kiểm tra hết hạn phiên điểm danh định kỳ mỗi 30 giây (30000ms)
    const interval30s = setInterval(checkExpiry30s, 30000);
    return () => clearInterval(interval30s);
  }, [session?.id, session?.status, session?.qrExpiresAt]);

  /**
   * Hàm xử lý cập nhật trạng thái điểm danh và ghi chú của giảng viên cho một sinh viên cụ thể.
   * Cách thức hoạt động:
   * - Nhận vào mã sinh viên (`studentId`), trạng thái điểm danh mới (`newStatus`) và ghi chú hiện tại tùy chọn (`currentNote`).
   * - Đánh dấu `savingStudentId`, lấy nội dung ghi chú cần lưu rồi gọi API `attendanceService.updateStudentAttendance`.
   * - Khi API thành công, cập nhật lại phần tử tương ứng trong `attendanceList`, tải lại thông tin thống kê phiên học và hiển thị thông báo toast.
   * - Nếu xảy ra lỗi thì ghi log và hiển thị hộp thoại cảnh báo, cuối cùng đặt lại `savingStudentId` về `null`.
   * Tác giả: baodang96
   */
  const handleUpdateStudent = async (studentId: string, newStatus: string, currentNote?: string) => {
    if (!sessionId) return;
    setSavingStudentId(studentId);
    // Biến xác định nội dung ghi chú sẽ lưu (ưu tiên tham số truyền trực tiếp, nếu không có thì lấy từ bản nháp draftNotes)
    const noteToSave = currentNote !== undefined ? currentNote : (draftNotes[studentId] || '');

    try {
      // Biến lưu dữ liệu bản ghi điểm danh của sinh viên trả về từ máy chủ sau khi cập nhật thành công
      const updated = await attendanceService.updateStudentAttendance(sessionId, studentId, newStatus, noteToSave);
      setAttendanceList((prev) =>
        prev.map((item) =>
          item.studentId === studentId
            ? { ...item, verificationStatus: updated.verificationStatus, note: updated.note }
            : item
        )
      );

      // Re-fetch session stats if available
      sessionService.getSession(sessionId).then(setSession).catch(() => {});

      showToast(`Đã cập nhật trạng thái điểm danh cho SV: ${studentId}`);
    } catch (err) {
      console.error('Lỗi khi cập nhật sinh viên:', err);
      alert('Không thể cập nhật trạng thái điểm danh!');
    } finally {
      setSavingStudentId(null);
    }
  };

  /**
   * Hàm hiển thị thông báo nhanh (toast notification) trên giao diện trong khoảng thời gian ngắn.
   * Cách thức hoạt động: Nhận chuỗi thông báo `msg`, gán vào state `toastMessage` để hiển thị lên màn hình
   * và đặt hẹn giờ `setTimeout` tự động xóa thông báo sau 3500ms (3.5 giây).
   * Tác giả: baodang96
   */
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Biến lưu danh sách điểm danh sinh viên sau khi đã lọc theo từ khóa tìm kiếm và trạng thái điểm danh
  const filteredAttendance = attendanceList.filter((item) => {
    // Biến kiểm tra họ tên, mã số sinh viên hoặc email có chứa từ khóa tìm kiếm (không phân biệt hoa thường) hay không
    const matchesSearch =
      item.studentName.toLowerCase().includes(studentSearch.toLowerCase()) ||
      item.studentId.toLowerCase().includes(studentSearch.toLowerCase()) ||
      item.studentEmail.toLowerCase().includes(studentSearch.toLowerCase());
    // Biến kiểm tra trạng thái xác thực điểm danh của sinh viên có khớp với bộ lọc trạng thái đang chọn hay không
    const matchesStatus = statusFilter === 'ALL' || item.verificationStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Biến đếm số lượng sinh viên đã điểm danh có mặt hợp lệ (trạng thái 'VERIFIED')
  const verifiedCount = attendanceList.filter((s) => s.verificationStatus === 'VERIFIED').length;
  // Biến đếm số lượng sinh viên đi học muộn (trạng thái 'LATE')
  const lateCount = attendanceList.filter((s) => s.verificationStatus === 'LATE').length;
  // Biến đếm số lượng sinh viên vắng mặt không phép (trạng thái 'REJECTED')
  const rejectedCount = attendanceList.filter((s) => s.verificationStatus === 'REJECTED').length;
  // Biến đếm số lượng sinh viên bị đánh dấu nghi vấn gian lận/trùng lặp (trạng thái 'DUPLICATE')
  const duplicateCount = attendanceList.filter((s) => s.verificationStatus === 'DUPLICATE').length;
  // Biến đếm số lượng sinh viên vắng mặt có phép (trạng thái 'EXCUSED')
  const excusedCount = attendanceList.filter((s) => s.verificationStatus === 'EXCUSED').length;
  // Biến lưu tổng sĩ số sinh viên đăng ký trong danh sách điểm danh của phiên học
  const totalStudents = attendanceList.length;
  // Biến tính tỷ lệ phần trăm sinh viên tham dự buổi học (gồm có mặt và đi muộn trên tổng sĩ số lớp)
  const attendanceRate = totalStudents > 0 ? Math.round(((verifiedCount + lateCount) / totalStudents) * 100) : 0;

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải dữ liệu chi tiết phiên điểm danh...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-[#022448] text-white px-5 py-3 rounded-2xl shadow-xl border border-[#adc8f5]/30 flex items-center gap-3 animate-fade-in">
          <div className="w-6 h-6 rounded-full bg-[#10b981] flex items-center justify-center text-white">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Header & Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/reports')}
            className="text-xs font-bold text-[#0055c9] hover:underline mb-2 flex items-center gap-1.5 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Quay lại Báo Cáo & Thống Kê
          </button>
          <h1 className="page-title">
            Quản Lý Chi Tiết Điểm Danh Phiên Học
          </h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            {session ? (
              <>Lớp: <strong className="text-[#022448]">{session.classGroupName}</strong> ({session.courseCode} - {session.courseName})</>
            ) : (
              <>Mã phiên: <span className="font-mono">{sessionId}</span></>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => exportSessionAttendanceToCSV(session?.classGroupName || 'Phiên', attendanceList)}
            className="btn-accent text-xs py-2.5 px-4 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Xuất File Danh Sách (.csv)
          </button>

          <button
            onClick={() => window.print()}
            className="btn-secondary text-xs py-2.5 px-4 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            In Danh Sách Điểm Danh
          </button>
        </div>
      </div>

      {/* Session Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Enrolled */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Tổng Sĩ Số Lớp</p>
            <p className="text-3xl font-black text-[#022448] font-display mt-1">{totalStudents} <span className="text-xs font-normal text-slate-500">SV</span></p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">Danh sách đăng ký chính thức</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
        </div>

        {/* Card 2: Verified Count */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#065f46] tracking-wider">Số SV Có Mặt</p>
            <p className="text-3xl font-black text-[#10b981] font-display mt-1">{verifiedCount} <span className="text-xs font-normal text-slate-500">SV ({attendanceRate}%)</span></p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">Đã hoàn tất quét QR / Xác nhận</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        {/* Card 3: Rejected Count */}
        <div className="glass-card p-5 flex items-center justify-between border border-[#ffdad6] bg-[#ffdad6]/20">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#ba1a1a] tracking-wider">Số SV Vắng Mặt</p>
            <p className="text-3xl font-black text-[#ba1a1a] font-display mt-1">{rejectedCount} <span className="text-xs font-normal text-[#ba1a1a]">SV</span></p>
            <p className="text-[11px] text-[#b45309] font-bold mt-1">Chưa có bản ghi điểm danh</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#ffdad6] border border-[#ba1a1a]/30 flex items-center justify-center text-[#ba1a1a]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        {/* Card 4: Session Info */}
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Thời Gian Bắt Đầu</p>
            <p className="text-lg font-black text-[#022448] font-display mt-1">
              {session?.startedAt ? new Date(session.startedAt).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Chưa cập nhật'}
            </p>
            <p className="text-[11px] text-[#0055c9] font-bold mt-1">
              Giảng viên: {session?.lecturerName || 'ThS. Nguyễn Văn Toàn'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="glass-card overflow-hidden">
        {/* Table Header Controls */}
        <div className="px-6 py-4 bg-[#f8fafc] border-b border-iuh-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <input
              type="text"
              placeholder="Tìm theo MSSV, họ tên, email sinh viên..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="w-full text-xs font-medium pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] focus:ring-2 focus:ring-[#0055c9]/20 bg-white"
            />
            <svg className="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleAnalyzeFraud}
              disabled={analyzingFraud}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {analyzingFraud ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              )}
              Phân tích Gian lận AI
            </button>
            <span className="text-xs font-extrabold text-[#0055c9] uppercase tracking-wider">Lọc Theo Trạng Thái:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 bg-white text-[#022448] focus:outline-none focus:border-[#0055c9]"
            >
              <option value="ALL">Tất cả ({attendanceList.length} SV)</option>
              <option value="VERIFIED">Có mặt ({verifiedCount} SV)</option>
              <option value="LATE">Đi học muộn ({lateCount} SV)</option>
              <option value="EXCUSED">Vắng có phép ({excusedCount} SV)</option>
              <option value="REJECTED">Vắng mặt ({rejectedCount} SV)</option>
              <option value="DUPLICATE">Nghi vấn ({duplicateCount} SV)</option>
            </select>
          </div>
        </div>

        {/* Attendance Table */}
        <div className="overflow-x-auto overflow-y-auto max-h-[540px] print:max-h-none print:overflow-visible">
          {filteredAttendance.length === 0 ? (
            <div className="text-center py-16 text-slate-500 font-medium">
              Không tìm thấy sinh viên nào phù hợp với bộ lọc/tìm kiếm.
            </div>
          ) : (
            <table className="w-full text-left border-separate border-spacing-0">
              <thead>
                <tr className="text-xs font-bold text-[#022448] uppercase tracking-wider">
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">STT</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">Mã Sinh Viên (MSSV)</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">Họ & Tên Sinh Viên</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">Thời Gian Quét QR</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">Trạng Thái Điểm Danh</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">AI Chống Gian Lận</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5">Ghi Chú Giảng Viên</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-6 py-3.5 text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="text-xs font-medium [&_td]:border-b [&_td]:border-iuh-100">
                {filteredAttendance.map((item, idx) => {
                  // Biến cờ kiểm tra xem sinh viên ở dòng hiện tại có đang trong quá trình lưu cập nhật lên máy chủ hay không
                  const isSaving = savingStudentId === item.studentId;
                  return (
                    <tr key={item.studentId} className="hover:bg-[#f8fafc] transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-6 py-4 font-extrabold text-[#022448] font-mono">{item.studentId}</td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-[#022448] text-sm">{item.studentName}</div>
                        <div className="text-[11px] text-slate-400">{item.studentEmail}</div>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-600">
                        {item.scannedAt ? (
                          <span className="text-[#065f46] font-bold font-mono">
                            {new Date(item.scannedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Chưa quét QR</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <select
                          value={item.verificationStatus}
                          onChange={(e) => handleUpdateStudent(item.studentId, e.target.value)}
                          disabled={isSaving}
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl border focus:outline-none transition-all cursor-pointer ${
                            item.verificationStatus === 'VERIFIED'
                              ? 'bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]'
                              : item.verificationStatus === 'LATE'
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : item.verificationStatus === 'EXCUSED'
                                  ? 'bg-blue-50 text-[#0055c9] border-blue-200'
                                  : item.verificationStatus === 'REJECTED'
                                    ? 'bg-[#ffdad6] text-[#ba1a1a] border-[#ffb4ab]'
                                    : 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]'
                          }`}
                        >
                          <option value="VERIFIED">CÓ MẶT (VERIFIED)</option>
                          <option value="LATE">ĐI HỌC MUỘN (LATE)</option>
                          <option value="EXCUSED">VẮNG CÓ PHÉP (EXCUSED)</option>
                          <option value="REJECTED">VẮNG KHÔNG PHÉP (REJECTED)</option>
                          <option value="DUPLICATE">NGHI VẤN (DUPLICATE)</option>
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        {item.fraudLevel ? (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                                item.fraudLevel === 'HIGH_RISK'
                                  ? 'bg-[#ffdad6] text-[#ba1a1a]'
                                  : item.fraudLevel === 'SUSPICIOUS'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-[#d1fae5] text-[#065f46]'
                              }`}
                            >
                              {item.fraudLevel === 'HIGH_RISK'
                                ? `Nguy cơ cao (${Math.round((item.fraudScore || 0) * 100)}%)`
                                : item.fraudLevel === 'SUSPICIOUS'
                                  ? `Nghi vấn (${Math.round((item.fraudScore || 0) * 100)}%)`
                                  : `Bình thường (${Math.round((item.fraudScore || 0) * 100)}%)`}
                            </span>
                            {item.fraudReasons && item.fraudReasons.length > 0 && item.fraudLevel !== 'NORMAL' && (
                              <div className="text-[10px] text-slate-600 max-w-[220px] leading-snug">
                                {item.fraudReasons[0]}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            {fraudReport ? 'Chưa quét' : 'Chưa phân tích'}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          placeholder="Nhập ghi chú (VD: Vắng có phép, Xin nghỉ...)"
                          value={draftNotes[item.studentId] ?? (item.note || '')}
                          onChange={(e) => setDraftNotes({ ...draftNotes, [item.studentId]: e.target.value })}
                          onBlur={() => {
                            if ((draftNotes[item.studentId] ?? '') !== (item.note || '')) {
                              handleUpdateStudent(item.studentId, item.verificationStatus, draftNotes[item.studentId]);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleUpdateStudent(item.studentId, item.verificationStatus, draftNotes[item.studentId]);
                            }
                          }}
                          disabled={isSaving}
                          className="w-full text-xs px-3.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] focus:ring-1 focus:ring-[#0055c9] bg-white font-medium text-[#022448]"
                        />
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          onClick={() => handleUpdateStudent(item.studentId, item.verificationStatus, draftNotes[item.studentId])}
                          disabled={isSaving}
                          className="px-3.5 py-1.5 rounded-xl bg-[#0055c9] text-white font-bold text-xs hover:bg-[#022448] transition-colors shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          {isSaving ? (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          Lưu
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Table Footer */}
        <div className="px-6 py-4 bg-[#f8fafc] border-t border-iuh-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
          <div>
            Đang hiển thị <strong className="text-[#022448]">{filteredAttendance.length}</strong> / <strong className="text-[#022448]">{attendanceList.length}</strong> sinh viên trong lớp học phần
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-[#065f46] font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" /> Có mặt: {verifiedCount}
            </span>
            <span className="flex items-center gap-1.5 text-[#ba1a1a] font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ba1a1a]" /> Vắng mặt: {rejectedCount}
            </span>
            <span className="flex items-center gap-1.5 text-[#92400e] font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /> Nghi vấn: {duplicateCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
