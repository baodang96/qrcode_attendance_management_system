import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { CourseLessonDto } from '../services/classService';
import { sessionService } from '../services/sessionService';

interface LecturerLessonActionModalProps {
  lesson: CourseLessonDto | null;
  onClose: () => void;
  onSelectCourse?: (courseId: string) => void;
  onSessionCreated?: () => void;
}

export default function LecturerLessonActionModal({
  lesson,
  onClose,
  onSelectCourse,
  onSessionCreated,
}: LecturerLessonActionModalProps) {
  const navigate = useNavigate();
  const [duration, setDuration] = useState(10);
  const [enableGeofencing, setEnableGeofencing] = useState(true);
  const [maxRadius, setMaxRadius] = useState(100);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchLocation = () => {
    if (!navigator.geolocation) {
      setLocationNotice('Trình duyệt không hỗ trợ GPS. Dùng tọa độ mặc định IUH.');
      setGpsCoords({ lat: 10.822159, lng: 106.687497 });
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
        setLocationNotice('Đã định vị tọa độ phòng học thành công.');
        setGettingLocation(false);
      },
      () => {
        setLocationNotice('Không lấy được GPS thiết bị. Dùng tọa độ mặc định IUH.');
        setGpsCoords({ lat: 10.822159, lng: 106.687497 });
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  useEffect(() => {
    setErrorMsg(null);
    setDuration(10);
    if (lesson?.canCreateQr && enableGeofencing && !gpsCoords) {
      fetchLocation();
    }
  }, [lesson?.id]);

  if (!lesson) return null;

  const isRunningSession =
    lesson.sessionStatus === 'ACTIVE' || lesson.sessionStatus === 'REOPENED';

  const handleConfirmCreateSession = async () => {
    if (!lesson.courseId) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const created = await sessionService.createSession(
        String(lesson.courseId),
        duration,
        enableGeofencing && gpsCoords ? gpsCoords.lat : undefined,
        enableGeofencing && gpsCoords ? gpsCoords.lng : undefined,
        enableGeofencing ? maxRadius : undefined
      );
      onSessionCreated?.();
      onClose();
      navigate('/sessions', { state: { autoOpenSessionId: created.id } });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể tạo phiên điểm danh mới.');
    } finally {
      setCreating(false);
    }
  };

  const formatVNDate = (iso: string) => {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-iuh-200 space-y-5 animate-slide-up">
        {/* Header */}
        <div className="flex items-start justify-between pb-3.5 border-b border-iuh-100 gap-3">
          <div>
            <span className="text-[10px] font-extrabold text-[#0055c9] uppercase tracking-wider bg-[#e5eeff] px-2.5 py-0.5 rounded-md border border-[#adc8f5]">
              Chi Tiết Buổi Giảng Dạy
            </span>
            <h3 className="text-lg font-black text-[#022448] mt-1.5 leading-snug">
              {lesson.subjectName || lesson.courseName}
            </h3>
            <p className="text-xs text-[#43474e] font-semibold mt-0.5">
              Lớp: <strong className="text-[#022448]">{lesson.courseName}</strong>
              {lesson.courseCode ? ` · Mã HP: ${lesson.courseCode}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#022448] transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Lesson Schedule Summary */}
        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#f0f4fc] border border-iuh-200 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Buổi & Ngày Học</span>
            <span className="font-black text-[#022448]">
              Buổi {lesson.lessonOrder} · {formatVNDate(lesson.lessonDate)}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Tiết & Khung Giờ</span>
            <span className="font-black text-[#0055c9]">
              Tiết {lesson.startPeriod}–{lesson.endPeriod} ({lesson.startTime}–{lesson.endTime})
            </span>
          </div>
        </div>

        {/* Case 1: Can Create QR Now */}
        {lesson.canCreateQr ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs">
              <p className="font-extrabold text-sm flex items-center gap-1.5">
                <span>📲</span>
                <span>Bạn có muốn tạo phiên điểm danh QR cho buổi học này không?</span>
              </p>
              <p className="mt-1 text-emerald-800 font-medium">
                Buổi {lesson.lessonOrder} đang diễn ra đúng khung giờ hợp lệ. Khi xác nhận tạo phiên, hệ thống sẽ khởi tạo mã QR động để bạn trình chiếu cho sinh viên quét ngay.
              </p>
            </div>

            {/* Duration Selection */}
            <div>
              <label className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2">
                Thời Gian Hiệu Lực Mã QR (Phút)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={duration}
                  onChange={(e) => setDuration(Math.max(1, Math.min(120, Number(e.target.value))))}
                  className="input-field font-bold flex-1"
                />
                <div className="flex gap-1.5">
                  {[5, 10, 15, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDuration(mins)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        duration === mins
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

            {/* Geofencing GPS Config */}
            <div className="p-3.5 bg-[#f0f9ff] border border-[#bae6fd] rounded-2xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-extrabold text-[#022448] flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableGeofencing}
                    onChange={(e) => {
                      setEnableGeofencing(e.target.checked);
                      if (e.target.checked && !gpsCoords) fetchLocation();
                    }}
                    className="w-4 h-4 text-[#0055c9] rounded cursor-pointer"
                  />
                  <span>Bật định vị GPS chống gian lận ({maxRadius}m)</span>
                </label>
                {enableGeofencing && (
                  <button
                    type="button"
                    onClick={fetchLocation}
                    disabled={gettingLocation}
                    className="text-[11px] font-bold text-[#0055c9] hover:underline cursor-pointer"
                  >
                    {gettingLocation ? 'Đang lấy...' : 'Cập nhật GPS'}
                  </button>
                )}
              </div>

              {enableGeofencing && (
                <>
                  <div className="flex items-center gap-1.5">
                    {[50, 100, 200, 500].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setMaxRadius(r)}
                        className={`flex-1 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          maxRadius === r
                            ? 'bg-[#0055c9] text-white border-[#0055c9]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {r}m
                      </button>
                    ))}
                  </div>
                  {locationNotice && (
                    <p className="text-[11px] text-sky-800 font-medium">
                      {gpsCoords ? `${gpsCoords.lat}, ${gpsCoords.lng} · ` : ''}{locationNotice}
                    </p>
                  )}
                </>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                ❌ {errorMsg}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold"
              >
                Để Sau
              </button>
              <button
                type="button"
                onClick={handleConfirmCreateSession}
                disabled={creating}
                className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md disabled:opacity-60"
              >
                {creating ? 'Đang Tạo Phiên...' : 'Tạo Phiên & Chiếu QR'}
              </button>
            </div>
          </div>
        ) : lesson.sessionId ? (
          /* Case 2: Session Already Created */
          <div className="space-y-4">
            <div
              className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                isRunningSession
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-blue-50 border-blue-200 text-[#022448]'
              }`}
            >
              <div className="font-extrabold text-sm">
                {isRunningSession
                  ? '🟢 Phiên điểm danh đang mở (LIVE)'
                  : lesson.canReopen
                  ? '🟡 Phiên đã hết hạn — Có thể gia hạn 1 lần cho SV đi trễ'
                  : '✓ Buổi học này đã có phiên điểm danh'}
              </div>
              <p className="font-medium">
                Số sinh viên đã điểm danh:{' '}
                <strong>
                  {lesson.attendanceCount ?? 0}/{lesson.enrolledCount ?? 0} SV
                </strong>
                . Mỗi buổi học chỉ được tạo tối đa 1 phiên QR ban đầu.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary px-4 py-2.5 text-xs font-bold"
              >
                Đóng
              </button>
              {isRunningSession && (
                <button
                  type="button"
                  onClick={() => {
                    const sid = lesson.sessionId;
                    onClose();
                    navigate('/sessions', { state: { autoOpenSessionId: sid } });
                  }}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold"
                >
                  Mở Màn Hình Chiếu QR
                </button>
              )}
              {lesson.canReopen && (
                <button
                  type="button"
                  onClick={() => {
                    const sid = lesson.sessionId;
                    onClose();
                    navigate('/sessions', { state: { autoReopenSessionId: sid } });
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  Gia Hạn Cho SV Đi Trễ
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const sid = lesson.sessionId;
                  onClose();
                  navigate(`/sessions/${sid}/attendance`);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#e5eeff] hover:bg-[#d5e3ff] text-[#0055c9] border border-[#adc8f5] text-xs font-bold cursor-pointer"
              >
                Xem DS Điểm Danh
              </button>
            </div>
          </div>
        ) : (
          /* Case 3: Outside Lesson Window */
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-1.5">
              <p className="font-extrabold text-sm">
                {lesson.status === 'UPCOMING'
                  ? 'Buổi học này chưa tới giờ diễn ra'
                  : 'Buổi học đã qua khung giờ quy định'}
              </p>
              <p className="font-medium leading-relaxed text-amber-900">
                Hệ thống chỉ cho phép tạo phiên điểm danh QR trong khung giờ học của buổi này:{' '}
                <strong>
                  Ngày {formatVNDate(lesson.lessonDate)}, Tiết {lesson.startPeriod}–{lesson.endPeriod} ({lesson.startTime} – {lesson.endTime})
                </strong>.
              </p>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold"
              >
                Đóng
              </button>
              {onSelectCourse && lesson.courseId && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectCourse(String(lesson.courseId));
                    onClose();
                  }}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold"
                >
                  Xem Thống Kê Lớp Này
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
