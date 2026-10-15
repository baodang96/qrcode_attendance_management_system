import { useEffect, useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { sessionService, SessionResponse, ClassGroup } from '../services/sessionService';
import { classService, SemesterDto } from '../services/classService';
import { QRCodeSVG } from 'qrcode.react';
import { NotificationModal } from '../components/NotificationModal';

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [classGroups, setClassGroups] = useState<ClassGroup[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [duration, setDuration] = useState(10);
  const [creating, setCreating] = useState(false);
  const [qrModal, setQrModal] = useState<SessionResponse | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(15);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  // Geofencing GPS States
  const [enableGeofencing, setEnableGeofencing] = useState(true);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isDefaultIuhCoords, setIsDefaultIuhCoords] = useState(false);
  const [maxRadius, setMaxRadius] = useState(100);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setLocationNotice('Trình duyệt không hỗ trợ Geolocation. Tạm dùng tọa độ IUH Gò Vấp.');
      setGpsCoords({ lat: 10.822159, lng: 106.687497 });
      setIsDefaultIuhCoords(true);
      return;
    }
    setGettingLocation(true);
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setIsDefaultIuhCoords(false);
        setLocationNotice('Đã lấy tọa độ thực tế thành công.');
        setGettingLocation(false);
      },
      (err) => {
        setLocationNotice('Không lấy được GPS (' + err.message + '). Dùng tọa độ mặc định IUH Gò Vấp.');
        setGpsCoords({ lat: 10.822159, lng: 106.687497 });
        setIsDefaultIuhCoords(true);
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Tự động định vị khi mở modal tạo phiên
  useEffect(() => {
    if (showCreate && enableGeofencing && !gpsCoords) {
      handleGetLocation();
    }
  }, [showCreate, enableGeofencing]);

  // Notification Modal Popup State
  const [modalNotification, setModalNotification] = useState<{
    isOpen: boolean;
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
    subMessage?: string;
  }>({
    isOpen: false,
    type: 'warning',
    title: '',
    message: '',
  });

  useEffect(() => {
    Promise.all([
      sessionService.getSessions(),
      sessionService.getClassGroups(),
      classService.getSemesters().catch(() => []),
    ]).then(([s, g, semList]) => {
      const checked = s.map(session => sessionService.checkAndUpdateStatus(session));
      const sorted = [...checked].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
      setSessions(sorted);
      setClassGroups(g);

      setSemestersList(semList);
      const semNamesFromApi = semList.map((item: SemesterDto) => item.name);
      const semNamesFromGroups = g.map(item => item.semester).filter((sem): sem is string => !!sem);
      const combinedSemesters = Array.from(new Set([...semNamesFromApi, ...semNamesFromGroups]));
      setSemesters(combinedSemesters);

      const currentSem = semList.find((item: SemesterDto) => item.isCurrent);
      if (currentSem) {
        setSelectedSemester(currentSem.name);
      } else if (combinedSemesters.length > 0) {
        setSelectedSemester(combinedSemesters[0]);
      }

      if (g.length > 0) setSelectedGroupId(g[0].id);
    }).finally(() => setLoading(false));
  }, []);

  const filteredClassGroupsForModal = useMemo(() => {
    if (selectedSemester === 'Tất cả') return classGroups;
    return classGroups.filter(g => !g.semester || g.semester === selectedSemester);
  }, [classGroups, selectedSemester]);

  useEffect(() => {
    if (filteredClassGroupsForModal.length > 0) {
      const exists = filteredClassGroupsForModal.some(g => g.id === selectedGroupId);
      if (!exists) {
        setSelectedGroupId(filteredClassGroupsForModal[0].id);
      }
    } else {
      setSelectedGroupId('');
    }
  }, [filteredClassGroupsForModal]);

  // 30-second periodic check for active sessions expiration
  useEffect(() => {
    const checkActiveSessionsExpiry = () => {
      setSessions(prevSessions => {
        let hasChanges = false;
        const updatedSessions = prevSessions.map(session => {
          if (session.status === 'ACTIVE' && sessionService.isExpired(session)) {
            hasChanges = true;
            // Optionally notify backend to close session
            sessionService.closeSession(session.id).catch(() => {});
            return { ...session, status: 'EXPIRED' as const, endedAt: session.qrExpiresAt };
          }
          return session;
        });
        return hasChanges ? updatedSessions : prevSessions;
      });

      if (qrModal && qrModal.status === 'ACTIVE' && sessionService.isExpired(qrModal)) {
        setQrModal(prev => prev ? { ...prev, status: 'EXPIRED', endedAt: prev.qrExpiresAt } : null);
      }
    };

    // Immediate check on mount
    checkActiveSessionsExpiry();

    const interval30s = setInterval(checkActiveSessionsExpiry, 30000);
    return () => clearInterval(interval30s);
  }, [qrModal?.id]);

  useEffect(() => {
    if (!qrModal || qrModal.status !== 'ACTIVE') return;
    const interval = setInterval(() => {
      setSecondsRemaining(prev => (prev <= 1 ? 15 : prev - 1));
    }, 1000);

    // Poll session attendance count every 3 seconds for live real-time progress update
    const pollInterval = setInterval(() => {
      sessionService.getSession(qrModal.id).then(updated => {
        const formatted = sessionService.checkAndUpdateStatus(updated);
        setQrModal(formatted);
        setSessions(prev => prev.map(s => s.id === formatted.id ? formatted : s));
      }).catch(() => {});
    }, 3000);

    return () => {
      clearInterval(interval);
      clearInterval(pollInterval);
    };
  }, [qrModal?.id, qrModal?.status]);

  const handleCreate = async () => {
    if (!selectedGroupId || filteredClassGroupsForModal.length === 0) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Chưa Chọn Lớp Học Phần',
        message: 'Học kỳ đã chọn hiện chưa có lớp học phần nào để mở phiên điểm danh!',
        subMessage: `Học kỳ "${selectedSemester}" chưa được phân công lớp học phần nào. Vui lòng chọn học kỳ khác hoặc liên hệ Quản trị viên để tạo/phân công lớp học phần.`,
      });
      return;
    }
    setCreating(true);
    try {
      const session = await sessionService.createSession(
        selectedGroupId,
        duration,
        enableGeofencing && gpsCoords ? gpsCoords.lat : undefined,
        enableGeofencing && gpsCoords ? gpsCoords.lng : undefined,
        enableGeofencing ? maxRadius : undefined
      );
      setSessions(prev => [session, ...prev]);
      setShowCreate(false);
      setQrModal(session);
      setSecondsRemaining(15);
    } catch (err: any) {
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Không Thể Tạo Phiên Điểm Danh',
        message: err.response?.data?.message || 'Có lỗi xảy ra khi tạo phiên điểm danh mới.',
        subMessage: 'Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau ít phút.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCloseSession = async (id: string) => {
    try {
      const updated = await sessionService.closeSession(id);
      setSessions(prev => prev.map(s => s.id === id ? updated : s));
      if (qrModal?.id === id) {
        setQrModal(updated);
      }
      setModalNotification({
        isOpen: true,
        type: 'info',
        title: 'Đã Đóng Phiên Điểm Danh',
        message: 'Phiên điểm danh đã được khóa thành công.',
        subMessage: 'Sinh viên sẽ không thể quét mã QR này để điểm danh nữa.',
      });
    } catch (err: any) {
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Lỗi Đóng Phiên',
        message: err.response?.data?.message || 'Không thể đóng phiên điểm danh.',
      });
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      modalRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const getPinCode = (token: string) => {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = (hash * 31 + token.charCodeAt(i)) % 1000000;
    }
    const pinStr = hash.toString().padStart(6, '0');
    return `${pinStr.slice(0, 3)} ${pinStr.slice(3, 6)}`;
  };

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải danh sách phiên điểm danh...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Top Title & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055c9]" />
            Giảng Viên · Chiếu QR Trực Tiếp
          </div>
          <h1 className="page-title">Quản Lý Phiên Điểm Danh</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">Tạo và phát chiếu mã QR động chống gian lận lên màn hình lớp học</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="btn-primary flex items-center gap-2 self-start md:self-auto"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Mở Phiên Điểm Danh Mới
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in">
          <div className="glass-card p-6 sm:p-8 max-w-lg w-full shadow-2xl animate-slide-up bg-white">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-iuh-100">
              <h2 className="text-xl font-black text-[#022448] flex items-center gap-2">
                <svg className="w-6 h-6 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                Tạo Phiên Điểm Danh Mới
              </h2>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-[#022448]">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Chọn Học Kỳ
                </label>
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="input-field cursor-pointer font-bold bg-[#f0f4fc]"
                >
                  <option value="Tất cả">📅 Tất cả học kỳ</option>
                  {semesters.map((sem) => {
                    const isCurrent = semestersList.find((s) => s.name === sem)?.isCurrent;
                    return (
                      <option key={sem} value={sem} className="bg-white text-[#022448] py-2">
                        📅 {sem} {isCurrent ? ' (Học kỳ hiện tại)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  Chọn Lớp Học Phần ({filteredClassGroupsForModal.length} Lớp)
                </label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className={`input-field cursor-pointer font-bold ${
                    filteredClassGroupsForModal.length === 0 ? 'border-amber-300 bg-amber-50 text-amber-900' : ''
                  }`}
                >
                  {filteredClassGroupsForModal.length === 0 ? (
                    <option value="" disabled>⚠️ Chưa có lớp học phần thuộc học kỳ này</option>
                  ) : (
                    filteredClassGroupsForModal.map(g => (
                      <option key={g.id} value={g.id} className="bg-white text-[#022448] py-2">
                        {g.courseCode} - {g.name} {g.semester ? `(${g.semester})` : ''}
                      </option>
                    ))
                  )}
                </select>

                {filteredClassGroupsForModal.length === 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-bold flex items-center gap-2 animate-fade-in mt-2">
                    <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <span>Học kỳ <strong>"{selectedSemester}"</strong> chưa có lớp nào. Vui lòng chọn học kỳ khác hoặc thêm lớp mới!</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2">
                  Thời Gian Hiệu Lực Mã (Phút)
                </label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  min={1}
                  max={120}
                  className="input-field font-bold"
                />
              </div>

              {/* Geofencing GPS Configuration Block */}
              <div className="p-4 bg-[#f0f9ff] border border-[#bae6fd] rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#022448] uppercase tracking-wider flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enableGeofencing}
                      onChange={(e) => {
                        setEnableGeofencing(e.target.checked);
                        if (e.target.checked && !gpsCoords) handleGetLocation();
                      }}
                      className="w-4 h-4 text-[#0055c9] rounded border-slate-300 focus:ring-[#0055c9] cursor-pointer"
                    />
                    <span className="flex items-center gap-1.5 text-sm font-black text-[#022448]">
                      <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Geofencing GPS Chống Gian Lận
                    </span>
                  </label>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${enableGeofencing ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                    {enableGeofencing ? 'Đang Bật' : 'Đang Tắt'}
                  </span>
                </div>

                {enableGeofencing && (
                  <div className="space-y-3 pt-2 border-t border-[#bae6fd]/60 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <span className="text-[#43474e] font-semibold block text-[11px]">Tọa độ phòng học:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#022448]">
                            {gpsCoords ? `${gpsCoords.lat}, ${gpsCoords.lng}` : 'Đang lấy vị trí...'}
                          </span>
                          {isDefaultIuhCoords && (
                            <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded border border-amber-300">
                              Mẫu IUH
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleGetLocation}
                        disabled={gettingLocation}
                        className="px-3 py-1.5 bg-white border border-[#bae6fd] hover:bg-sky-50 text-[#0055c9] rounded-xl font-bold text-[11px] flex items-center gap-1 shadow-sm transition-all"
                      >
                        <svg className={`w-3.5 h-3.5 ${gettingLocation ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {gettingLocation ? 'Đang định vị...' : 'Lấy lại vị trí'}
                      </button>
                    </div>

                    {locationNotice && (
                      <p className="text-[11px] text-sky-800 font-medium italic">
                        ℹ️ {locationNotice}
                      </p>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#022448]">
                          Bán kính cho phép điểm danh:
                        </label>
                        <span className="font-bold text-[#0055c9] text-xs font-mono">{maxRadius} mét</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={30}
                          max={1000}
                          step={10}
                          value={maxRadius}
                          onChange={(e) => setMaxRadius(Number(e.target.value))}
                          className="flex-1 accent-[#0055c9] cursor-pointer"
                        />
                        <div className="flex gap-1">
                          {[50, 100, 200, 500].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setMaxRadius(r)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                maxRadius === r
                                  ? 'bg-[#0055c9] text-white border-[#0055c9]'
                                  : 'bg-white text-[#43474e] border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {r}m
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-[10px] text-[#43474e] mt-1">
                        Sinh viên ở khoảng cách &gt; {maxRadius}m từ vị trí này sẽ bị hệ thống từ chối điểm danh.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 bg-[#e5eeff] border border-[#adc8f5] rounded-xl text-xs text-[#0055c9] space-y-1 font-medium">
                <p className="font-bold flex items-center gap-1.5 text-[#022448]">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Cấu hình bảo mật tự động:
                </p>
                <p>• Mã QR tự xoay vòng token ngẫu nhiên mỗi 15 giây</p>
                <p>• {enableGeofencing ? `Bắt buộc định vị GPS bán kính ${maxRadius}m quanh phòng học` : 'Không bắt buộc định vị GPS (Toàn quốc)'}</p>
                <p>• Khóa ràng buộc 1 thiết bị di động / 1 tài khoản MSSV</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowCreate(false)} className="btn-secondary flex-1">Hủy Bỏ</button>
                <button onClick={handleCreate} disabled={creating} className="btn-primary flex-1">
                  {creating ? 'Đang Tạo...' : 'Bắt Đầu Chiếu QR'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* QR Projection Modal */}
      {qrModal && createPortal(
        <div className="fixed inset-0 bg-[#022448]/90 backdrop-blur-md flex items-center justify-center z-[9999] p-4 overflow-y-auto animate-fade-in">
          <div
            ref={modalRef}
            className="w-full max-w-4xl bg-white border border-iuh-200 rounded-3xl p-6 sm:p-8 shadow-2xl relative flex flex-col justify-between my-auto text-[#022448]"
          >
            {/* Header info */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-iuh-100">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-3 py-1 rounded-full bg-[#d1fae5] text-[#065f46] border border-[#10b981]/30 text-xs font-extrabold flex items-center gap-1.5 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                    ĐANG MỞ ĐIỂM DANH (LIVE)
                  </span>
                  <span className="text-xs font-semibold text-[#43474e] bg-[#f0f4fc] px-2.5 py-1 rounded-full">
                    Hôm nay: {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
                  </span>
                </div>
                <h2 className="text-2xl font-black text-[#022448] font-display">{qrModal.classGroupName}</h2>
                <p className="text-xs text-[#43474e] mt-1 flex items-center gap-3 flex-wrap font-medium">
                  <span className="font-bold text-[#0055c9]">Mã HP: {qrModal.courseCode}</span>
                  <span>•</span>
                  <span>Phòng: <strong className="text-[#022448]">H1.02 (Nhà H)</strong></span>
                  <span>•</span>
                  <span>Tiết: <strong className="text-[#022448]">1 - 3 (07:00 - 09:30)</strong></span>
                </p>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={toggleFullscreen}
                  className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5"
                  title="Chiếu toàn màn hình"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0-4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                  {isFullscreen ? 'Thoát Chiếu' : 'Chiếu F11'}
                </button>
                <button
                  onClick={() => setQrModal(null)}
                  className="p-2 rounded-xl bg-[#f0f4fc] hover:bg-slate-200 text-[#022448]"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 my-6 items-center">
              {/* Left Column: QR Code */}
              <div className="md:col-span-6 flex flex-col items-center justify-center p-6 bg-[#f0f4fc] rounded-2xl border border-iuh-200">
                <div className="flex items-center justify-between w-full mb-4 px-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0055c9] flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    QR Động Chống Gian Lận (GPS/OTP)
                  </span>
                  <span className="text-xs font-bold text-[#43474e] flex items-center gap-1">
                    Đổi mã sau: <strong className="text-[#b45309] font-mono text-sm">{secondsRemaining}s</strong>
                  </span>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-xl border-4 border-[#0055c9] relative">
                  <QRCodeSVG value={`${window.location.origin}/scan?token=${qrModal.qrToken}#t=${secondsRemaining}`} size={230} level="H" />
                  <div className="absolute -top-3 -right-3 bg-[#0055c9] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                    IUH SECURE
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 font-mono mt-4 font-bold">TOKEN #{qrModal.qrToken.slice(0, 10).toUpperCase()}</p>
              </div>

              {/* Right Column: PIN Backup */}
              <div className="md:col-span-6 space-y-5">
                <div className="bg-[#f0f4fc] p-5 rounded-2xl border border-iuh-200">
                  <div className="text-xs font-bold text-[#022448] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    Mã PIN Dự Phòng (Nếu Camera Mờ / Xa)
                  </div>
                  <div className="text-3xl font-black tracking-widest text-[#0055c9] font-mono my-2 bg-white px-4 py-2.5 rounded-xl border border-iuh-200 text-center shadow-sm">
                    {getPinCode(qrModal.qrToken)}
                  </div>
                  <p className="text-[11px] text-[#43474e] text-center font-medium">Sinh viên nhập trực tiếp 6 số PIN trên app khi gặp sự cố camera</p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[#f0f4fc] p-3 rounded-xl border border-iuh-200 text-center">
                    <p className="text-[10px] text-[#64748b] font-bold uppercase">Bán Kính GPS</p>
                    <p className="text-xs font-bold text-[#022448] mt-1">
                      {qrModal.geofencingEnabled ? `${qrModal.maxRadiusMeters || 100}m (Bật)` : 'Tắt (Toàn quốc)'}
                    </p>
                  </div>
                  <div className="bg-[#f0f4fc] p-3 rounded-xl border border-iuh-200 text-center">
                    <p className="text-[10px] text-[#64748b] font-bold uppercase">Chống Screen Shot</p>
                    <p className="text-xs font-bold text-[#065f46] mt-1">Đang Bật (Active)</p>
                  </div>
                  <div className="bg-[#f0f4fc] p-3 rounded-xl border border-iuh-200 text-center">
                    <p className="text-[10px] text-[#64748b] font-bold uppercase">Ràng Buộc Thiết Bị</p>
                    <p className="text-xs font-bold text-[#0055c9] mt-1">1 Máy / 1 MSSV</p>
                  </div>
                </div>

                <div className="bg-[#f0f4fc] p-4 rounded-xl border border-iuh-200">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold text-[#022448]">Tiến độ điểm danh hiện tại</span>
                    <span className="font-black text-[#065f46]">
                      {qrModal.attendanceCount} / {qrModal.enrolledCount} SV ({qrModal.enrolledCount > 0 ? Math.round((qrModal.attendanceCount / qrModal.enrolledCount) * 100) : 0}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#10b981] rounded-full transition-all duration-500"
                      style={{ width: `${qrModal.enrolledCount > 0 ? Math.min((qrModal.attendanceCount / qrModal.enrolledCount) * 100, 100) : 0}%` }}
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setSecondsRemaining(15)}
                    className="btn-secondary text-xs flex-1 py-3 flex items-center justify-center gap-1.5"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Tạo Mã Mới Ngay
                  </button>
                  {qrModal.status === 'ACTIVE' && (
                    <button
                      onClick={() => handleCloseSession(qrModal.id)}
                      className="btn-danger text-xs flex-1 py-3 flex items-center justify-center gap-1.5"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      Khóa Điểm Danh
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Sessions List Table */}
      {sessions.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#e5eeff] flex items-center justify-center text-[#0055c9] mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <h3 className="text-lg font-black text-[#022448]">Chưa có phiên điểm danh nào</h3>
          <p className="text-[#43474e] text-sm mt-1 mb-6 font-medium">Bấm vào nút "Mở Phiên Điểm Danh Mới" ở trên để tạo mã QR cho lớp học</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary">Tạo Phiên Đầu Tiên</button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2 text-xs font-bold text-[#43474e] uppercase tracking-wider">
            <span>Danh sách phiên gần đây ({sessions.length})</span>
            <span>Trạng thái hoạt động</span>
          </div>

          {sessions.map((session) => (
            <div key={session.id} className="glass-card p-5 hover:border-[#adc8f5] transition-all duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-black text-[#022448] text-base">{session.classGroupName}</h3>
                    <span className={session.status === 'ACTIVE' ? 'badge-active' : 'badge-closed'}>
                      {session.status === 'ACTIVE' ? 'Đang mở (LIVE)' : 'Đã kết thúc'}
                    </span>
                    {session.geofencingEnabled ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <svg className="w-3 h-3 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        GPS ({session.maxRadiusMeters || 100}m)
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#43474e] flex items-center gap-3 font-medium">
                    <span>Mã HP: <strong className="text-[#022448]">{session.courseCode}</strong></span>
                    <span>•</span>
                    <span>Bắt đầu: {new Date(session.startedAt).toLocaleString('vi-VN')}</span>
                  </p>
                  <div className="mt-2 flex items-center gap-4 text-xs text-[#43474e] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      Đã điểm danh: <strong className="text-[#065f46] font-bold">{session.attendanceCount} / {session.enrolledCount} SV</strong>
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 self-start sm:self-center">
                  <button
                    onClick={() => {
                      setQrModal(session);
                      setSecondsRemaining(15);
                    }}
                    className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    {session.status === 'ACTIVE' ? 'Chiếu Màn Hình QR' : 'Xem Lại QR'}
                  </button>

                  {session.status === 'ACTIVE' && (
                    <button
                      onClick={() => handleCloseSession(session.id)}
                      className="btn-danger text-xs py-2 px-3"
                    >
                      Đóng
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reusable Notification Modal */}
      <NotificationModal
        isOpen={modalNotification.isOpen}
        onClose={() => setModalNotification(prev => ({ ...prev, isOpen: false }))}
        type={modalNotification.type}
        title={modalNotification.title}
        message={modalNotification.message}
        subMessage={modalNotification.subMessage}
      />
    </div>
  );
}
