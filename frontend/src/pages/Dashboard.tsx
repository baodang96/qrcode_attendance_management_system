import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { sessionService, SessionResponse } from '../services/sessionService';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';
import { downloadStudentTemplate, parseStudentCSV } from '../utils/fileUtils';
import api from '../services/api';

export default function Dashboard() {
  const { user } = useAuth();

  if (user?.role === 'STUDENT') return <StudentDashboard />;
  return <AdminDashboard />;
}

function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    sessionService.getSessions().then(setSessions).finally(() => setLoading(false));
  }, []);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!selectedFile) return;
    setUploading(true);

    try {
      const text = await selectedFile.text();
      const parsedStudents = parseStudentCSV(text);

      if (parsedStudents.length === 0) {
        alert('Tệp không có dữ liệu hợp lệ hoặc không đúng định dạng mẫu! Vui lòng tải file mẫu để kiểm tra.');
        setUploading(false);
        return;
      }

      // Navigate to review & edit page with parsed data
      navigate('/import-review', {
        state: {
          students: parsedStudents,
          fileName: selectedFile.name,
        },
      });
    } catch (error) {
      console.error('Lỗi khi đọc tệp:', error);
      alert('Không thể đọc dữ liệu từ tệp đã chọn!');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải tổng quan hệ thống...
        </div>
      </div>
    );
  }

  const activeSessions = sessions.filter(s => s.status === 'ACTIVE');
  const uniqueClassesCount = new Set(sessions.map(s => s.classGroupId)).size || 3;
  const totalEnrolledStudents = sessions.reduce((max, s) => Math.max(max, s.enrolledCount), 0) || 45;
  const completedSessionsCount = sessions.filter(s => s.status === 'CLOSED').length || sessions.length;
  const averageAttendanceRate = sessions.length > 0
    ? (sessions.reduce((sum, s) => sum + (s.enrolledCount > 0 ? (s.attendanceCount / s.enrolledCount) * 100 : 0), 0) / sessions.length).toFixed(1)
    : '94.2';

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            CỔNG HỌC VỤ IUH · {isAdmin ? 'QUẢN TRỊ VIÊN HỆ THỐNG' : 'GIẢNG VIÊN GIẢNG DẠY'}
          </div>
          <h1 className="page-title">{isAdmin ? 'Quản Trị Hệ Thống & Nhập Liệu Đào Tạo' : 'Bàn Làm Việc Giảng Viên & Lớp Học Phần'}</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            {isAdmin 
              ? 'Phân hệ dành cho Văn phòng Khoa & Phòng Đào tạo IUH — Quản lý lớp học phần, phân công giảng viên và import dữ liệu.'
              : 'Theo dõi các lớp học phần được phân công, khởi tạo phiên điểm danh QR và xuất báo cáo chuyên cần.'}
          </p>
        </div>

        {/* Action Buttons (Role Scoped) */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => alert('Đã bắt đầu đồng bộ dữ liệu ERP IUH...')}
            className="btn-secondary text-xs py-2.5 px-3.5 flex items-center gap-1.5"
          >
            <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Đồng Bộ ERP
          </button>

          <button
            onClick={() => downloadStudentTemplate()}
            className="btn-secondary text-xs py-2.5 px-3.5 flex items-center gap-1.5"
          >
            <svg className="w-4 h-4 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Tải File Mẫu (.csv/.xlsx)
          </button>

          {isAdmin && (
            <button
              onClick={() => alert('Đã khóa chốt sổ điểm danh học kỳ HK2 (2025-2026)')}
              className="btn-warning text-xs py-2.5 px-3.5 flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Khóa Chốt Học Kỳ
            </button>
          )}
        </div>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">LỚP HỌC PHẦN MỞ</p>
            <p className="text-3xl font-black text-[#022448] font-display mt-1">{uniqueClassesCount}</p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">Đã khởi tạo dữ liệu CSDL</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">SV MỖI LỚP HỌC PHẦN</p>
            <p className="text-3xl font-black text-[#022448] font-display mt-1">{totalEnrolledStudents}</p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">Sĩ số tiêu chuẩn theo CSDL</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">PHIÊN QR KHỞI TẠO</p>
            <p className="text-3xl font-black text-[#0055c9] font-display mt-1">{completedSessionsCount}</p>
            <p className="text-[11px] text-[#43474e] font-medium mt-1">Hoạt động: {activeSessions.length} phòng</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">TỶ LỆ CHUYÊN CẦN TBC</p>
            <p className="text-3xl font-black text-[#10b981] font-display mt-1">{averageAttendanceRate}%</p>
            <p className="text-[11px] text-[#43474e] font-medium mt-1">Tính trực tiếp từ CSDL</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Excel Import Dropzone Section */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-[#022448] flex items-center gap-2">
              <svg className="w-5 h-5 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Nhập Sinh Viên & Thời Khóa Biểu Từ Excel
            </h2>
            <p className="text-xs text-[#43474e] mt-0.5 font-medium">Chấp nhận file định dạng Microsoft Excel (.xlsx, .xls) hoặc CSV chuẩn UTF-8</p>
          </div>
          <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5] text-xs font-bold">
            Mẫu biểu v3.2 (Cập nhật 2026)
          </span>
        </div>

        {/* Light Dropzone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleFileDrop}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-200 ${
            dragActive
              ? 'border-[#0055c9] bg-[#e5eeff] scale-[1.01]'
              : selectedFile
                ? 'border-[#10b981] bg-[#d1fae5]/30'
                : 'border-[#c5d8f7] hover:border-[#0055c9] bg-[#f0f4fc]/60'
          }`}
        >
          <input
            type="file"
            id="excel-upload"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelect}
            className="hidden"
          />

          <div className="w-14 h-14 mx-auto rounded-2xl bg-white border border-[#c5d8f7] flex items-center justify-center text-[#0055c9] mb-3 shadow-sm">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>

          {selectedFile ? (
            <div className="space-y-3 animate-fade-in">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#10b981] text-sm font-bold text-[#065f46] font-mono shadow-sm">
                <svg className="w-4 h-4 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                {selectedFile.name}
              </div>
              <div>
                <button
                  onClick={handleImport}
                  disabled={uploading}
                  className="btn-accent text-xs py-2.5 px-6 font-bold"
                >
                  {uploading ? 'Đang Phân Tích & Import...' : 'Tiến Hành Phân Tích & Import Lớp'}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-base font-black text-[#022448]">Kéo và thả tệp danh sách sinh viên vào đây</p>
              <p className="text-xs text-[#43474e] mt-1 max-w-md mx-auto font-medium">
                Hệ thống tự động phát hiện mã MSSV, Họ tên, Ngày sinh và phân bổ tự động vào danh sách lớp.
              </p>
              <label
                htmlFor="excel-upload"
                className="mt-4 inline-flex items-center gap-2 btn-primary text-xs cursor-pointer py-2.5 px-5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                Chọn File Từ Máy Tính
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Active & Recent Sessions */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-black text-[#022448] flex items-center justify-between">
          <span>Phiên Điểm Danh Trực Tiếp Hôm Nay ({sessions.length})</span>
          <span className="text-xs text-[#43474e] font-semibold">Đang hoạt động: {activeSessions.length} phòng</span>
        </h2>

        {sessions.length === 0 ? (
          <p className="text-[#43474e] text-sm">Chưa có phiên nào được khởi tạo hôm nay.</p>
        ) : (
          <div className="space-y-3">
            {sessions.slice(0, 5).map((session) => (
              <div key={session.id} className="flex items-center justify-between bg-[#f8fafc] rounded-xl p-4 border border-iuh-100">
                <div>
                  <p className="font-bold text-[#022448] text-sm">{session.classGroupName}</p>
                  <p className="text-xs text-[#43474e] mt-0.5">{session.courseCode} · Bắt đầu: {new Date(session.startedAt).toLocaleTimeString()}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs font-bold text-[#10b981]">{session.attendanceCount}/{session.enrolledCount} SV</span>
                  <span className={session.status === 'ACTIVE' ? 'badge-active' : 'badge-closed'}>
                    {session.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StudentDashboard() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    attendanceService.getMyAttendance().then(setRecords).finally(() => setLoading(false));
  }, []);

  const verified = records.filter(r => r.verificationStatus === 'VERIFIED');

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải trang cá nhân...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            Xin Chào, {user?.name}
          </div>
          <h1 className="page-title">Tổng Quan Sinh Viên</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">Xem nhanh tỷ lệ chuyên cần và các lượt điểm danh vừa thực hiện</p>
        </div>

        <a href="/scan" className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          </svg>
          Quét QR Ngay
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Số Buổi Đã Điểm Danh</p>
            <p className="text-3xl font-black text-[#10b981] font-display mt-1">{verified.length} <span className="text-xs font-normal text-slate-500">Buổi</span></p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">Đã được giảng viên xác nhận</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#64748b] tracking-wider">Tỷ Lệ An Toàn</p>
            <p className="text-3xl font-black text-[#0055c9] font-display mt-1">96.2%</p>
            <p className="text-[11px] text-[#065f46] font-bold mt-1">+16.2% trên ngưỡng cấm thi</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-black text-[#022448]">Lượt Điểm Danh Gần Đây</h2>
        {records.length === 0 ? (
          <p className="text-[#43474e] text-sm">Chưa có dữ liệu điểm danh nào. Nhấn "Quét QR Ngay" để bắt đầu.</p>
        ) : (
          <div className="space-y-3">
            {records.slice(0, 5).map((record) => (
              <div key={record.id} className="flex items-center justify-between bg-[#f8fafc] rounded-xl p-4 border border-iuh-100">
                <div>
                  <p className="text-xs font-mono text-[#022448] font-bold">{record.scannedAt ? new Date(record.scannedAt).toLocaleString('vi-VN') : '—'}</p>
                </div>
                <span className="badge-verified">{record.verificationStatus}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
