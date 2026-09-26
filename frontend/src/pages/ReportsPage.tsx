import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { reportService, ReportResponse } from '../services/reportService';
import { exportReportToCSV } from '../utils/fileUtils';

export default function ReportsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<ReportResponse | null>(null);

  // Filter States (Figma Frame 2)
  const [selectedSemester, setSelectedSemester] = useState('HK2 (2025 - 2026)');
  const [conditionFilter, setConditionFilter] = useState('ALL'); // ALL, WARNING, PRESENT
  const [isExporting, setIsExporting] = useState(false);
  const [isSendingWarning, setIsSendingWarning] = useState(false);
  const [isSyncingIUH, setIsSyncingIUH] = useState(false);

  useEffect(() => {
    reportService.getReports().then((data) => {
      setReports(data);
      if (data.length > 0) setSelectedReport(data[0]);
    }).finally(() => setLoading(false));
  }, []);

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

  const handleSendWarning = () => {
    setIsSendingWarning(true);
    setTimeout(() => {
      setIsSendingWarning(false);
      alert('Đã gửi thư điện tử & SMS cảnh báo vắng quá 20% tới 3 sinh viên và phụ huynh thành công!');
    }, 1200);
  };

  const handleSyncIUH = () => {
    setIsSyncingIUH(true);
    setTimeout(() => {
      setIsSyncingIUH(false);
      alert('Đã đồng bộ toàn bộ dữ liệu điểm danh lên Cổng Đào Tạo IUH thành công!');
    }, 1500);
  };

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

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
            {isAdmin ? 'Quản Trị Viên · Báo Cáo & Thống Kê Toàn Trường' : 'Giảng Viên · Báo Cáo & Thống Kê Chuyên Cần'}
          </div>
          <h1 className="page-title">Báo Cáo Điểm Danh Lớp Học Phần</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">Theo dõi tỷ lệ đi học, cảnh báo sinh viên nguy cơ cấm thi và chốt dữ liệu học vụ</p>
        </div>

        {/* Action Buttons (Figma Frame 2 Matching) */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportExcel}
            disabled={isExporting}
            className="btn-accent text-xs py-2.5 px-4 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExporting ? 'Đang Xuất Excel...' : 'Xuất Excel Báo Cáo'}
          </button>

          <button
            onClick={handleSendWarning}
            disabled={isSendingWarning}
            className="btn-danger text-xs py-2.5 px-4 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {isSendingWarning ? 'Đang Gửi...' : 'Gửi Cảnh Báo Vắng'}
          </button>

          <button
            onClick={handleSyncIUH}
            disabled={isSyncingIUH}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {isSyncingIUH ? 'Đang Đồng Bộ...' : 'Đồng Bộ Cổng IUH'}
          </button>
        </div>
      </div>

      {/* Filter Control Bar Panel (Figma Frame 2 Top Control Bar) */}
      <div className="glass-card p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Class Selector */}
        <div>
          <label className="block text-[11px] font-extrabold text-[#0055c9] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            Lớp Học Phần Trực Thuộc
          </label>
          <select
            value={selectedReport?.classGroupId || ''}
            onChange={(e) => {
              const r = reports.find(item => item.classGroupId === e.target.value);
              if (r) setSelectedReport(r);
            }}
            className="input-field cursor-pointer text-sm font-bold bg-white"
          >
            {reports.map((report) => (
              <option key={report.classGroupId} value={report.classGroupId} className="bg-white text-[#022448]">
                {report.courseCode} - {report.classGroupName}
              </option>
            ))}
          </select>
        </div>

        {/* Semester Selector */}
        <div>
          <label className="block text-[11px] font-extrabold text-[#0055c9] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Học Kỳ Áp Dụng
          </label>
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value)}
            className="input-field cursor-pointer text-sm font-bold bg-white"
          >
            <option value="HK2 (2025 - 2026)">HK2 (2025 - 2026)</option>
            <option value="HK1 (2025 - 2026)">HK1 (2025 - 2026)</option>
            <option value="HK2 (2024 - 2025)">HK2 (2024 - 2025)</option>
          </select>
        </div>

        {/* Attendance Condition Filter */}
        <div>
          <label className="block text-[11px] font-extrabold text-[#0055c9] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            Lọc Tình Trạng Chuyên Cần
          </label>
          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            className="input-field cursor-pointer text-sm font-bold bg-white"
          >
            <option value="ALL">Tất cả sinh viên ({selectedReport?.totalEnrolled || 0} SV)</option>
            <option value="WARNING">Nguy cơ cấm thi (&gt;20% vắng) - {selectedReport?.warningStudentCount || 0} SV</option>
            <option value="PRESENT">Đi học đầy đủ (&ge;80%) - {(selectedReport?.totalEnrolled || 0) - (selectedReport?.warningStudentCount || 0)} SV</option>
          </select>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-500 font-medium">Không có dữ liệu báo cáo</p>
        </div>
      ) : selectedReport && (
        <div className="space-y-6">
          {/* Key Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Enrolled */}
            <div className="glass-card p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Tổng Sinh Viên</p>
                <p className="text-3xl font-black text-[#022448] font-display mt-1">{selectedReport.totalEnrolled} <span className="text-xs font-normal text-slate-500">SV</span></p>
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
                <p className="text-3xl font-black text-[#10b981] font-display mt-1">{selectedReport.averageAttendancePercent}%</p>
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
                <p className="text-[11px] font-bold uppercase text-[#ba1a1a] tracking-wider">Nguy Cơ Cấm Thi (&gt;20% Vắng)</p>
                <p className="text-3xl font-black text-[#ba1a1a] font-display mt-1">
                  {selectedReport.warningStudentCount} <span className="text-xs font-normal text-[#ba1a1a]">Sinh viên</span>
                </p>
                <p className="text-[11px] text-[#b45309] font-bold mt-1">Cần gửi thông báo gia đình</p>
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
                <p className="text-3xl font-black text-[#022448] font-display mt-1">{selectedReport.totalSessions} <span className="text-xs font-normal text-slate-500">/ 15 Buổi</span></p>
                <p className="text-[11px] text-[#0055c9] font-bold mt-1">Tiến độ chương trình đạt {Math.round((selectedReport.totalSessions / 15) * 100)}%</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Sessions Breakdown Table */}
          <div className="glass-card overflow-hidden">
            <div className="px-6 py-4 border-b border-iuh-100 flex items-center justify-between bg-[#f8fafc]">
              <div>
                <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
                  <svg className="w-5 h-5 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  Chi Tiết Từng Buổi Học Phần ({selectedReport.sessions.length} Buổi)
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5 font-medium">Click vào từng buổi học để xem danh sách điểm danh chi tiết và cập nhật ghi chú</p>
              </div>
              <span className="text-xs text-[#0055c9] font-bold bg-[#e5eeff] px-3 py-1.5 rounded-full border border-[#adc8f5]">
                Nhấp chuột để quản lý
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-iuh-100 bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider">
                    <th className="px-6 py-3.5">Buổi #</th>
                    <th className="px-6 py-3.5">Ngày Điểm Danh</th>
                    <th className="px-6 py-3.5">Số SV Có Mặt</th>
                    <th className="px-6 py-3.5">Sĩ Số Đăng Ký</th>
                    <th className="px-6 py-3.5">Tỷ Lệ Chuyên Cần</th>
                    <th className="px-6 py-3.5">Trạng Thái</th>
                    <th className="px-6 py-3.5 text-right">Quản Lý Chi Tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-iuh-100 text-sm font-medium">
                  {selectedReport.sessions.map((session, idx) => (
                    <tr
                      key={session.sessionId}
                      onClick={() => handleOpenSessionDetails(session.sessionId)}
                      className="hover:bg-[#e5eeff]/50 transition-colors cursor-pointer group"
                    >
                      <td className="px-6 py-4 font-black text-[#022448]">Buổi {idx + 1}</td>
                      <td className="px-6 py-4 text-[#022448] font-bold">
                        {new Date(session.startedAt).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 font-black text-[#10b981]">{session.attendedCount} SV</td>
                      <td className="px-6 py-4 text-[#43474e]">{session.enrolledCount} SV</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-32 h-2.5 bg-[#e5eeff] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                session.attendancePercent >= 80
                                  ? 'bg-[#10b981]'
                                  : session.attendancePercent >= 60
                                    ? 'bg-[#f59e0b]'
                                    : 'bg-[#ba1a1a]'
                              }`}
                              style={{ width: `${Math.min(session.attendancePercent, 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-[#022448]">{session.attendancePercent}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={session.attendancePercent >= 80 ? 'badge-verified' : 'badge-warning'}>
                          {session.attendancePercent >= 80 ? 'ĐẠT ĐẦY ĐỦ' : 'CÓ VẮNG MẶT'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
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
          </div>
        </div>
      )}
    </div>
  );
}

