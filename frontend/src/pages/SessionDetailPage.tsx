import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';
import { sessionService, SessionResponse } from '../services/sessionService';
import { exportSessionAttendanceToCSV } from '../utils/fileUtils';

export default function SessionDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [session, setSession] = useState<SessionResponse | null>(null);
  const [attendanceList, setAttendanceList] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;

    setLoading(true);
    Promise.all([
      sessionService.getSession(sessionId).catch(() => null),
      attendanceService.getSessionAttendance(sessionId),
    ])
      .then(([sessionData, attendanceData]) => {
        if (sessionData) {
          const checkedSession = sessionService.checkAndUpdateStatus(sessionData);
          setSession(checkedSession);
        }
        setAttendanceList(attendanceData);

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

  // 30-second periodic check for active session expiration
  useEffect(() => {
    if (!session || session.status !== 'ACTIVE') return;

    const checkExpiry30s = () => {
      if (sessionService.isExpired(session)) {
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
    const interval30s = setInterval(checkExpiry30s, 30000);
    return () => clearInterval(interval30s);
  }, [session?.id, session?.status, session?.qrExpiresAt]);

  const handleUpdateStudent = async (studentId: string, newStatus: string, currentNote?: string) => {
    if (!sessionId) return;
    setSavingStudentId(studentId);
    const noteToSave = currentNote !== undefined ? currentNote : (draftNotes[studentId] || '');

    try {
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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredAttendance = attendanceList.filter((item) => {
    const matchesSearch =
      item.studentName.toLowerCase().includes(studentSearch.toLowerCase()) ||
      item.studentId.toLowerCase().includes(studentSearch.toLowerCase()) ||
      item.studentEmail.toLowerCase().includes(studentSearch.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || item.verificationStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const verifiedCount = attendanceList.filter((s) => s.verificationStatus === 'VERIFIED').length;
  const lateCount = attendanceList.filter((s) => s.verificationStatus === 'LATE').length;
  const rejectedCount = attendanceList.filter((s) => s.verificationStatus === 'REJECTED').length;
  const duplicateCount = attendanceList.filter((s) => s.verificationStatus === 'DUPLICATE').length;
  const excusedCount = attendanceList.filter((s) => s.verificationStatus === 'EXCUSED').length;
  const totalStudents = attendanceList.length;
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

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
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
        <div className="overflow-x-auto">
          {filteredAttendance.length === 0 ? (
            <div className="text-center py-16 text-slate-500 font-medium">
              Không tìm thấy sinh viên nào phù hợp với bộ lọc/tìm kiếm.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                  <th className="px-6 py-3.5">STT</th>
                  <th className="px-6 py-3.5">Mã Sinh Viên (MSSV)</th>
                  <th className="px-6 py-3.5">Họ & Tên Sinh Viên</th>
                  <th className="px-6 py-3.5">Thời Gian Quét QR</th>
                  <th className="px-6 py-3.5">Trạng Thái Điểm Danh</th>
                  <th className="px-6 py-3.5">Ghi Chú Giảng Viên</th>
                  <th className="px-6 py-3.5 text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-iuh-100 text-xs font-medium">
                {filteredAttendance.map((item, idx) => {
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
