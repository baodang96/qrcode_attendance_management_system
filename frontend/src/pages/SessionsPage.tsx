import { useEffect, useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { sessionService, SessionResponse, ClassGroup } from '../services/sessionService';
import { classService, SemesterDto, CurrentLessonStatusDto } from '../services/classService';
import { QRCodeSVG } from 'qrcode.react';
import { NotificationModal } from '../components/NotificationModal';

export default function SessionsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const isAdmin = user?.role === 'ADMIN';
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [classGroups, setClassGroups] = useState<ClassGroup[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');
  const [filterSemester, setFilterSemester] = useState<string>('ALL');
  const [filterClassGroupId, setFilterClassGroupId] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [duration, setDuration] = useState(10);
  const [creating, setCreating] = useState(false);
  const [lessonStatus, setLessonStatus] = useState<CurrentLessonStatusDto | null>(null);
  const [loadingLessonStatus, setLoadingLessonStatus] = useState(false);
  const [qrModal, setQrModal] = useState<SessionResponse | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(15);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPinCode, setShowPinCode] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  // Geofencing GPS States
  const [enableGeofencing, setEnableGeofencing] = useState(true);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isDefaultIuhCoords, setIsDefaultIuhCoords] = useState(false);
  const [maxRadius, setMaxRadius] = useState(100);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Reopen Session Modal States
  const [reopenModalSession, setReopenModalSession] = useState<SessionResponse | null>(null);
  const [reopenDuration, setReopenDuration] = useState<number>(15);
  const [reopenEnableGeofencing, setReopenEnableGeofencing] = useState(true);
  const [reopenMaxRadius, setReopenMaxRadius] = useState<number>(100);
  const [reopenGpsCoords, setReopenGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [reopenGettingLocation, setReopenGettingLocation] = useState(false);
  const [reopenLocationNotice, setReopenLocationNotice] = useState<string | null>(null);
  const [reopening, setReopening] = useState(false);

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

  // Kiểm tra trạng thái buổi học hiện tại của lớp được chọn trong Modal Tạo QR
  useEffect(() => {
    if (!showCreate || !selectedGroupId) {
      setLessonStatus(null);
      return;
    }
    let cancelled = false;
    setLoadingLessonStatus(true);
    classService
      .getCurrentLessonStatus(selectedGroupId)
      .then((res) => {
        if (!cancelled) setLessonStatus(res);
      })
      .catch(() => {
        if (!cancelled) setLessonStatus(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingLessonStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showCreate, selectedGroupId]);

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
      const semNamesFromGroups = g.map(item => item.semester).filter((sem): sem is string => !!sem);
      let combinedSemesters: string[];
      if (isAdmin) {
        const semNamesFromApi = semList.map((item: SemesterDto) => item.name);
        combinedSemesters = Array.from(new Set([...semNamesFromApi, ...semNamesFromGroups]));
      } else {
        // Giảng viên: chỉ load học kì mà bản thân có dữ liệu học phần
        combinedSemesters = Array.from(new Set(semNamesFromGroups));
      }

      // Sort semesters chronologically by start date
      combinedSemesters.sort((a, b) => {
        const semA = semList.find(s => s.name === a);
        const semB = semList.find(s => s.name === b);
        if (semA?.startDate && semB?.startDate) {
          return semA.startDate.localeCompare(semB.startDate);
        }
        return a.localeCompare(b);
      });

      setSemesters(combinedSemesters);

      const currentSem = semList.find((item: SemesterDto) => item.isCurrent);
      if (currentSem && combinedSemesters.includes(currentSem.name)) {
        setSelectedSemester(currentSem.name);
        setFilterSemester(currentSem.name);
      } else if (combinedSemesters.length > 0) {
        const latest = combinedSemesters[combinedSemesters.length - 1];
        setSelectedSemester(latest);
        setFilterSemester(latest);
      }

      if (g.length > 0) setSelectedGroupId(g[0].id);

      const navState = location.state as { autoOpenSessionId?: string; autoReopenSessionId?: string } | null;
      if (navState?.autoOpenSessionId) {
        const target = sorted.find(item => String(item.id) === String(navState.autoOpenSessionId));
        if (target) {
          setQrModal(target);
          setSecondsRemaining(15);
          setShowPinCode(false);
        }
        window.history.replaceState({}, document.title);
      } else if (navState?.autoReopenSessionId) {
        const target = sorted.find(item => String(item.id) === String(navState.autoReopenSessionId));
        if (target) {
          openReopenModal(target);
        }
        window.history.replaceState({}, document.title);
      }
    }).finally(() => setLoading(false));
  }, []);

  const filteredClassGroupsForModal = useMemo(() => {
    if (selectedSemester === 'Tất cả') return classGroups;
    return classGroups.filter(g => !g.semester || g.semester === selectedSemester);
  }, [classGroups, selectedSemester]);

  const filterableClassGroups = useMemo(() => {
    if (filterSemester === 'ALL') return classGroups;
    return classGroups.filter(g => g.semester === filterSemester);
  }, [classGroups, filterSemester]);

  const filteredSessions = useMemo(() => {
    const classSemesterMap = new Map<string, string>();
    classGroups.forEach((g) => {
      classSemesterMap.set(String(g.id), g.semester || '');
    });

    return sessions.filter((s) => {
      if (filterSemester !== 'ALL') {
        const sem = classSemesterMap.get(String(s.classGroupId)) || '';
        if (sem !== filterSemester) return false;
      }
      if (filterClassGroupId !== 'ALL') {
        if (String(s.classGroupId) !== String(filterClassGroupId)) return false;
      }
      return true;
    });
  }, [sessions, classGroups, filterSemester, filterClassGroupId]);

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
          if ((session.status === 'ACTIVE' || session.status === 'REOPENED') && sessionService.isExpired(session)) {
            hasChanges = true;
            const newStatus = session.status === 'REOPENED' ? ('CLOSED' as const) : ('EXPIRED' as const);
            return { ...session, status: newStatus, endedAt: session.qrExpiresAt };
          }
          return session;
        });
        return hasChanges ? updatedSessions : prevSessions;
      });

      if (qrModal && (qrModal.status === 'ACTIVE' || qrModal.status === 'REOPENED') && sessionService.isExpired(qrModal)) {
        const newStatus = qrModal.status === 'REOPENED' ? 'CLOSED' : 'EXPIRED';
        setQrModal(prev => prev ? { ...prev, status: newStatus, endedAt: prev.qrExpiresAt } : null);
      }
    };

    // Immediate check on mount
    checkActiveSessionsExpiry();

    // Chỉ chạy mỗi 1 giây khi đang chiếu modal QR, ngược lại kiểm tra mỗi 15 giây để tối ưu hiệu năng
    const intervalMs = qrModal ? 1000 : 15000;
    const intervalTimer = setInterval(checkActiveSessionsExpiry, intervalMs);
    return () => clearInterval(intervalTimer);
  }, [qrModal?.id]);

  useEffect(() => {
    if (!qrModal || (qrModal.status !== 'ACTIVE' && qrModal.status !== 'REOPENED')) return;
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
      setShowPinCode(false);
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

  const handleReopenGetLocation = () => {
    if (!navigator.geolocation) {
      setReopenLocationNotice('Trình duyệt không hỗ trợ Geolocation. Tạm dùng tọa độ IUH Gò Vấp.');
      setReopenGpsCoords({ lat: 10.822159, lng: 106.687497 });
      return;
    }
    setReopenGettingLocation(true);
    setReopenLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReopenGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setReopenLocationNotice('Đã lấy tọa độ thực tế thành công.');
        setReopenGettingLocation(false);
      },
      (err) => {
        setReopenLocationNotice('Không lấy được GPS (' + err.message + '). Dùng tọa độ mặc định.');
        setReopenGpsCoords({ lat: 10.822159, lng: 106.687497 });
        setReopenGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const openReopenModal = (session: SessionResponse) => {
    setReopenModalSession(session);
    setReopenDuration(15);
    const hasGeofencing = session.geofencingEnabled ?? (session.maxRadiusMeters != null && session.maxRadiusMeters > 0);
    setReopenEnableGeofencing(hasGeofencing);
    setReopenMaxRadius(session.maxRadiusMeters || 100);
    if (session.latitude && session.longitude) {
      setReopenGpsCoords({ lat: session.latitude, lng: session.longitude });
      setReopenLocationNotice('Sử dụng tọa độ phòng học từ phiên trước.');
    } else if (gpsCoords) {
      setReopenGpsCoords(gpsCoords);
      setReopenLocationNotice('Sử dụng tọa độ hiện tại của thiết bị.');
    } else {
      setReopenGpsCoords({ lat: 10.822159, lng: 106.687497 });
      setReopenLocationNotice('Tọa độ mặc định IUH Gò Vấp.');
    }
  };

  const handleConfirmReopen = async () => {
    if (!reopenModalSession) return;
    setReopening(true);
    try {
      const lat = reopenEnableGeofencing && reopenGpsCoords ? reopenGpsCoords.lat : undefined;
      const lng = reopenEnableGeofencing && reopenGpsCoords ? reopenGpsCoords.lng : undefined;
      const radius = reopenEnableGeofencing ? reopenMaxRadius : undefined;
      const updated = await sessionService.reopenSession(
        reopenModalSession.id,
        reopenDuration,
        lat,
        lng,
        radius
      );
      setSessions(prev => prev.map(s => s.id === reopenModalSession.id ? updated : s));
      setQrModal(updated);
      setSecondsRemaining(15);
      setShowPinCode(false);
      setReopenModalSession(null);
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Đã Mở Lại Phiên Điểm Danh',
        message: `Phiên điểm danh đã được mở lại trong ${reopenDuration} phút${reopenEnableGeofencing ? ` (Bán kính GPS: ${reopenMaxRadius}m)` : ''}.`,
        subMessage: 'Sinh viên quét mã QR trong lần mở lại này sẽ được ghi nhận là Đi Học Muộn (Late) và trừ điểm chuyên cần theo cấu hình.',
      });
    } catch (err: any) {
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Không Thể Mở Lại Phiên',
        message: err.response?.data?.message || err.message || 'Phiên đã quá thời gian buổi học hoặc quá 1 giờ kể từ lúc tạo mã.',
        subMessage: 'Mỗi buổi chỉ được gia hạn 1 lần trong thời gian buổi học và tối đa 1 giờ kể từ lúc tạo mã ban đầu.',
      });
      // Refresh list to sync CLOSED status if backend rejected
      sessionService.getSessions().then(s => setSessions(s));
    } finally {
      setReopening(false);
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
                        📅 {sem} {isCurrent ? ' [Hiện tại]' : ''}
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

                {/* Trạng thái buổi học hiện tại của lớp */}
                {selectedGroupId && (
                  <div className="mt-3">
                    {loadingLessonStatus ? (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-semibold animate-pulse">
                        Đang kiểm tra khung giờ buổi học của lớp...
                      </div>
                    ) : lessonStatus ? (
                      <div
                        className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                          lessonStatus.canCreateQr
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : lessonStatus.hasSession
                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                            : 'bg-rose-50 border-rose-300 text-rose-900'
                        }`}
                      >
                        <div className="font-extrabold flex items-center justify-between gap-2">
                          <span>
                            {lessonStatus.canCreateQr
                              ? '🟢 Đang trong giờ học — Hợp lệ tạo mã QR'
                              : lessonStatus.hasSession
                              ? '🟡 Buổi học này đã tạo mã QR (1 mã/buổi)'
                              : '🔴 Chưa tới hoặc đã qua giờ học'}
                          </span>
                          <span className="text-[10px] font-mono opacity-80">{lessonStatus.serverTime}</span>
                        </div>
                        <p className="font-medium leading-relaxed">{lessonStatus.message}</p>
                        {lessonStatus.currentLesson && (
                          <p className="text-[11px] font-bold">
                            Buổi {lessonStatus.currentLesson.lessonOrder} • Ngày {lessonStatus.currentLesson.lessonDate} • Tiết{' '}
                            {lessonStatus.currentLesson.startPeriod}–{lessonStatus.currentLesson.endPeriod} (
                            {lessonStatus.currentLesson.startTime}–{lessonStatus.currentLesson.endTime})
                          </p>
                        )}
                      </div>
                    ) : null}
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
                <button
                  onClick={handleCreate}
                  disabled={creating || loadingLessonStatus || (lessonStatus != null && !lessonStatus.canCreateQr)}
                  className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {creating ? 'Đang Tạo...' : 'Bắt Đầu Chiếu QR'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Reopen Session Modal */}
      {reopenModalSession && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white border border-iuh-200 rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl relative my-auto">
            <div className="flex items-center justify-between pb-4 border-b border-iuh-100 mb-5">
              <div>
                <h3 className="text-lg font-black text-[#022448]">Mở Lại Mã QR Điểm Danh</h3>
                <p className="text-xs text-[#43474e] mt-0.5 font-medium">
                  {reopenModalSession.classGroupName} • Mã HP: {reopenModalSession.courseCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReopenModalSession(null)}
                className="p-2 rounded-xl bg-[#f0f4fc] hover:bg-slate-200 text-[#022448] transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              {/* Warning Policy Banner */}
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-900 space-y-1.5">
                <div className="font-extrabold flex items-center gap-1.5 text-amber-800">
                  <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>Quy định khi mở lại phiên:</span>
                </div>
                <p>• Mỗi buổi chỉ được gia hạn <strong>1 lần duy nhất</strong> trong <strong>thời gian của buổi học</strong> và tối đa <strong>1 giờ</strong> kể từ lúc tạo mã ban đầu.</p>
                <p>• Sinh viên quét mã QR gia hạn sẽ được ghi nhận là <strong>ĐI TRỄ (Late)</strong> và tự động trừ điểm chuyên cần theo quy chế môn.</p>
                <p>• Khi hết thời gian hiệu lực gia hạn, phiên sẽ tự động chuyển sang <strong>ĐÃ ĐÓNG (CLOSED)</strong>.</p>
              </div>

              {/* 1. Duration Selection */}
              <div>
                <label className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2">
                  Thời Gian Hiệu Lực Mã (Phút)
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="number"
                    value={reopenDuration}
                    onChange={(e) => setReopenDuration(Math.max(1, Math.min(120, Number(e.target.value))))}
                    min={1}
                    max={120}
                    className="input-field font-bold flex-1"
                  />
                  <div className="flex gap-1.5">
                    {[5, 10, 15, 30].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setReopenDuration(mins)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          reopenDuration === mins
                            ? 'bg-[#0055c9] text-white border-[#0055c9]'
                            : 'bg-[#f0f4fc] text-[#43474e] border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mins}p
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 2. Geofencing GPS Configuration */}
              <div className="p-4 bg-[#f0f9ff] border border-[#bae6fd] rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#022448] uppercase tracking-wider flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={reopenEnableGeofencing}
                      onChange={(e) => {
                        setReopenEnableGeofencing(e.target.checked);
                        if (e.target.checked && !reopenGpsCoords) handleReopenGetLocation();
                      }}
                      className="w-4 h-4 text-[#0055c9] rounded border-slate-300 focus:ring-[#0055c9] cursor-pointer"
                    />
                    <span className="flex items-center gap-1.5 text-sm font-black text-[#022448]">
                      <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Bán Kính Quét & Geofencing GPS
                    </span>
                  </label>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${reopenEnableGeofencing ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                    {reopenEnableGeofencing ? 'Đang Bật' : 'Đang Tắt'}
                  </span>
                </div>

                {reopenEnableGeofencing && (
                  <div className="space-y-3 pt-2 border-t border-[#bae6fd]/60 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <span className="text-[#43474e] font-semibold block text-[11px]">Tọa độ phòng học:</span>
                        <span className="font-mono font-bold text-[#022448]">
                          {reopenGpsCoords ? `${reopenGpsCoords.lat}, ${reopenGpsCoords.lng}` : 'Đang lấy vị trí...'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleReopenGetLocation}
                        disabled={reopenGettingLocation}
                        className="px-3 py-1.5 bg-white border border-[#bae6fd] hover:bg-sky-50 text-[#0055c9] rounded-xl font-bold text-[11px] flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                      >
                        <svg className={`w-3.5 h-3.5 ${reopenGettingLocation ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {reopenGettingLocation ? 'Đang định vị...' : 'Lấy lại vị trí'}
                      </button>
                    </div>

                    {reopenLocationNotice && (
                      <p className="text-[11px] text-sky-800 font-medium italic">
                        ℹ️ {reopenLocationNotice}
                      </p>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#022448]">
                          Bán kính cho phép quét mã:
                        </label>
                        <span className="font-bold text-[#0055c9] text-xs font-mono">{reopenMaxRadius} mét</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={30}
                          max={1000}
                          step={10}
                          value={reopenMaxRadius}
                          onChange={(e) => setReopenMaxRadius(Number(e.target.value))}
                          className="flex-1 accent-[#0055c9] cursor-pointer"
                        />
                        <div className="flex gap-1">
                          {[50, 100, 200, 500].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setReopenMaxRadius(r)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                                reopenMaxRadius === r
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
                        Sinh viên ở khoảng cách &gt; {reopenMaxRadius}m từ vị trí này sẽ bị hệ thống từ chối điểm danh.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReopenModalSession(null)}
                  className="btn-secondary flex-1 cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReopen}
                  disabled={reopening}
                  className="btn-primary flex-1 bg-amber-500 hover:bg-amber-600 border-amber-500 cursor-pointer"
                >
                  {reopening ? 'Đang Mở Lại...' : 'Xác Nhận Mở Lại QR'}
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
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 ${
                    qrModal.status === 'ACTIVE'
                      ? 'bg-[#d1fae5] text-[#065f46] border border-[#10b981]/30 animate-pulse'
                      : qrModal.status === 'REOPENED'
                      ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                      : qrModal.status === 'EXPIRED'
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-slate-100 text-slate-700 border border-slate-300'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${
                      qrModal.status === 'ACTIVE'
                        ? 'bg-[#10b981]'
                        : qrModal.status === 'REOPENED'
                        ? 'bg-amber-500'
                        : qrModal.status === 'EXPIRED'
                        ? 'bg-rose-500'
                        : 'bg-slate-400'
                    }`} />
                    {qrModal.status === 'ACTIVE'
                      ? 'ĐANG MỞ ĐIỂM DANH (LIVE)'
                      : qrModal.status === 'REOPENED'
                      ? 'ĐANG MỞ LẠI ĐIỂM DANH (ĐI TRỄ)'
                      : qrModal.status === 'EXPIRED'
                      ? 'MÃ QR HẾT HẠN'
                      : 'PHIÊN ĐÃ ĐÓNG (CLOSED)'}
                  </span>
                  {(qrModal.status === 'ACTIVE' || qrModal.status === 'REOPENED') && qrModal.qrExpiresAt && (
                    <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                      <svg className="w-3.5 h-3.5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Hiệu lực còn:{' '}
                      <strong className="font-mono text-sm text-[#0055c9]">
                        {(() => {
                          const diff = Math.max(0, Math.floor((new Date(qrModal.qrExpiresAt).getTime() - Date.now()) / 1000));
                          const m = Math.floor(diff / 60);
                          const s = diff % 60;
                          return `${m}:${s < 10 ? '0' : ''}${s}`;
                        })()}
                      </strong>
                    </span>
                  )}
                  <span className="text-xs font-semibold text-[#43474e] bg-[#f0f4fc] px-2.5 py-1 rounded-full">
                    Hôm nay: {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
                  </span>
                </div>
                <h2 className="text-2xl font-black text-[#022448] font-display">{qrModal.classGroupName}</h2>
                <p className="text-xs text-[#43474e] mt-1 flex items-center gap-3 flex-wrap font-medium">
                  <span className="font-bold text-[#0055c9]">Mã HP: {qrModal.courseCode}</span>
                  {qrModal.lessonOrder != null && (
                    <>
                      <span>•</span>
                      <span>
                        <strong className="text-[#0055c9]">Buổi {qrModal.lessonOrder}</strong>
                        {qrModal.startPeriod != null && qrModal.endPeriod != null && (
                          <> · Tiết <strong className="text-[#022448]">{qrModal.startPeriod} – {qrModal.endPeriod}</strong></>
                        )}
                        {qrModal.lessonStartTime && qrModal.lessonEndTime && (
                          <> ({qrModal.lessonStartTime} – {qrModal.lessonEndTime})</>
                        )}
                      </span>
                    </>
                  )}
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
                  onClick={() => {
                    setQrModal(null);
                    setShowPinCode(false);
                  }}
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
                  {(qrModal.status === 'ACTIVE' || qrModal.status === 'REOPENED') && (
                    <span className="text-xs font-bold text-[#43474e] flex items-center gap-1">
                      Đổi mã sau: <strong className="text-[#b45309] font-mono text-sm">{secondsRemaining}s</strong>
                    </span>
                  )}
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-xl border-4 border-[#0055c9] relative flex flex-col items-center justify-center min-h-[270px] w-[270px]">
                  {qrModal.status === 'CLOSED' ? (
                    <div className="flex flex-col items-center text-center p-2 animate-fade-in">
                      <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mb-2.5 border border-slate-200">
                        <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <h4 className="text-sm font-black text-[#022448] mb-1">Phiên Đã Đóng (CLOSED)</h4>
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                        Mã QR đã hết thời gian hiệu lực và phiên đã tự động khóa hoàn toàn.
                      </p>
                    </div>
                  ) : qrModal.status === 'EXPIRED' ? (
                    <div className="flex flex-col items-center text-center p-2 animate-fade-in">
                      <div className="w-14 h-14 rounded-full bg-rose-50 flex items-center justify-center text-rose-500 mb-2.5 border border-rose-200">
                        <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <h4 className="text-sm font-black text-rose-700 mb-1">Mã QR Đã Hết Hạn</h4>
                      <p className="text-[11px] text-slate-500 font-medium mb-3 leading-relaxed">
                        Giảng viên có thể gia hạn 1 lần cho sinh viên đi trễ trong thời gian buổi học (tối đa 1 giờ kể từ lúc tạo mã).
                      </p>
                      {qrModal.canReopen && (
                        <button
                          onClick={() => {
                            const cur = qrModal;
                            setQrModal(null);
                            openReopenModal(cur);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition-all"
                        >
                          Mở Lại Mã QR
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <QRCodeSVG value={`${window.location.origin}/scan?token=${qrModal.qrToken}#t=${secondsRemaining}`} size={230} level="H" />
                      <div className="absolute -top-3 -right-3 bg-[#0055c9] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                        IUH SECURE
                      </div>
                    </>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 font-mono mt-4 font-bold">TOKEN #{qrModal.qrToken.slice(0, 10).toUpperCase()}</p>
              </div>

              {/* Right Column: PIN Backup */}
              <div className="md:col-span-6 space-y-5">
                <div className="bg-[#f0f4fc] p-5 rounded-2xl border border-iuh-200">
                  <div className="flex items-center justify-between text-xs font-bold text-[#022448] uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      Mã PIN Dự Phòng
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPinCode(!showPinCode)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#0055c9] bg-white hover:bg-blue-50 border border-[#adc8f5] rounded-lg shadow-sm transition-all cursor-pointer"
                      title={showPinCode ? 'Ẩn mã PIN' : 'Hiện mã PIN'}
                    >
                      {showPinCode ? (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                          </svg>
                          <span>Ẩn PIN</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          <span>Hiện PIN</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="text-3xl font-black tracking-widest text-[#0055c9] font-mono my-2 bg-white px-4 py-2.5 rounded-xl border border-iuh-200 text-center shadow-sm select-none">
                    {showPinCode ? getPinCode(qrModal.qrToken) : '*** ***'}
                  </div>
                  <p className="text-[11px] text-[#43474e] text-center font-medium">
                    {showPinCode
                      ? 'Sinh viên nhập trực tiếp 6 số PIN trên app khi gặp sự cố camera'
                      : 'Mã PIN đang được ẩn để đảm bảo tính bảo mật. Giảng viên bấm "Hiện PIN" khi cần cung cấp cho sinh viên'}
                  </p>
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
                  {(qrModal.status === 'ACTIVE' || qrModal.status === 'REOPENED') && (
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

      {/* Filter Bar: Học kỳ & Lớp học phần */}
      <div className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-xs font-extrabold text-[#022448] whitespace-nowrap">
              Học kỳ:
            </label>
            <select
              value={filterSemester}
              onChange={(e) => {
                setFilterSemester(e.target.value);
                setFilterClassGroupId('ALL');
              }}
              className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer min-w-[180px]"
            >
              <option value="ALL">📅 Tất cả học kỳ</option>
              {[...semesters].reverse().map((sem) => {
                const isCurrent = semestersList.find((s) => s.name === sem)?.isCurrent;
                return (
                  <option key={sem} value={sem}>
                    📅 {sem} {isCurrent ? '[Hiện tại]' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-extrabold text-[#022448] whitespace-nowrap">
              Lớp học phần:
            </label>
            <select
              value={filterClassGroupId}
              onChange={(e) => setFilterClassGroupId(e.target.value)}
              className="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#0055c9] shadow-sm cursor-pointer min-w-[220px] max-w-[320px]"
            >
              <option value="ALL">Tất cả lớp ({filterableClassGroups.length})</option>
              {filterableClassGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.courseCode} - {g.name} ({g.courseName})
                </option>
              ))}
            </select>
          </div>

          {(filterClassGroupId !== 'ALL' || filterSemester === 'ALL') && (
            <button
              type="button"
              onClick={() => {
                const current = semestersList.find((s) => s.isCurrent);
                if (current && semesters.includes(current.name)) {
                  setFilterSemester(current.name);
                } else {
                  setFilterSemester('ALL');
                }
                setFilterClassGroupId('ALL');
              }}
              className="text-xs font-bold text-[#0055c9] bg-[#e5eeff] hover:bg-[#d5e3ff] px-3 py-2 rounded-xl border border-[#adc8f5] transition-colors cursor-pointer"
            >
              Mặc định (HK hiện tại)
            </button>
          )}
        </div>

        <div className="text-xs font-bold text-[#0055c9] bg-[#e5eeff] px-3.5 py-2 rounded-xl border border-[#adc8f5] whitespace-nowrap self-start md:self-auto">
          Hiển thị: <strong>{filteredSessions.length}</strong> / {sessions.length} phiên
        </div>
      </div>

      {/* Sessions List Table */}
      {filteredSessions.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#e5eeff] flex items-center justify-center text-[#0055c9] mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <h3 className="text-lg font-black text-[#022448]">
            {sessions.length === 0 ? 'Chưa có phiên điểm danh nào' : 'Không có phiên điểm danh phù hợp bộ lọc'}
          </h3>
          <p className="text-[#43474e] text-sm mt-1 mb-6 font-medium">
            {sessions.length === 0
              ? 'Bấm vào nút "Mở Phiên Điểm Danh Mới" ở trên để tạo mã QR cho lớp học'
              : 'Thử chọn học kỳ hoặc lớp học phần khác để xem lịch sử phiên điểm danh.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterSemester('ALL');
                  setFilterClassGroupId('ALL');
                }}
                className="btn-secondary"
              >
                Xem Tất Cả Phiên
              </button>
            )}
            <button onClick={() => setShowCreate(true)} className="btn-primary">Tạo Phiên Mới</button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2 text-xs font-bold text-[#43474e] uppercase tracking-wider">
            <span>Danh sách phiên ({filteredSessions.length})</span>
            <span>Trạng thái hoạt động</span>
          </div>

          {filteredSessions.map((session) => (
            <div key={session.id} className="glass-card p-5 hover:border-[#adc8f5] transition-all duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1 flex-wrap">
                    <h3 className="font-black text-[#022448] text-base">{session.classGroupName}</h3>
                    {session.lessonOrder != null && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5]">
                        Buổi {session.lessonOrder}
                        {session.startPeriod != null && session.endPeriod != null
                          ? ` • Tiết ${session.startPeriod}–${session.endPeriod}`
                          : ''}
                      </span>
                    )}
                    <span className={
                      session.status === 'ACTIVE'
                        ? 'badge-active'
                        : session.status === 'REOPENED'
                        ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300'
                        : session.status === 'EXPIRED'
                        ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300'
                        : 'badge-closed'
                    }>
                      {session.status === 'ACTIVE'
                        ? 'Đang mở (LIVE)'
                        : session.status === 'REOPENED'
                        ? 'Mở lại (Muộn)'
                        : session.status === 'EXPIRED'
                        ? 'Hết hạn QR'
                        : 'Đã đóng'}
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
                      setShowPinCode(false);
                    }}
                    className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    {(session.status === 'ACTIVE' || session.status === 'REOPENED') ? 'Chiếu Màn Hình QR' : 'Xem Lại QR'}
                  </button>

                  {session.status === 'EXPIRED' && session.canReopen && (
                    <button
                      onClick={() => openReopenModal(session)}
                      className="px-3 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                      title="Gia hạn 1 lần cho sinh viên đi trễ trong thời gian buổi học (tối đa 1 giờ từ lúc tạo mã)."
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Mở lại QR
                    </button>
                  )}

                  {(session.status === 'ACTIVE' || session.status === 'REOPENED') && (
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
