import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { classService, CourseLessonDto } from '../services/classService';
import { STUDY_PERIODS, getLessonTimeRange } from '../utils/scheduleUtils';

interface CourseLessonsPanelProps {
  courseId: string;
  courseName: string;
  totalSessions?: number;
  totalPeriods?: number;
  isAdmin: boolean;
}

export default function CourseLessonsPanel({
  courseId,
  courseName,
  totalSessions,
  totalPeriods,
  isAdmin,
}: CourseLessonsPanelProps) {
  const [lessons, setLessons] = useState<CourseLessonDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingLesson, setEditingLesson] = useState<CourseLessonDto | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editStartPeriod, setEditStartPeriod] = useState(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadLessons = () => {
    setLoading(true);
    classService
      .getCourseLessons(courseId)
      .then((data) => setLessons(data || []))
      .catch((err) => {
        console.error('Lỗi tải danh sách buổi học:', err);
        setLessons([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLessons();
  }, [courseId]);

  const openEditModal = (lesson: CourseLessonDto) => {
    setEditingLesson(lesson);
    setEditDate(lesson.lessonDate);
    setEditStartPeriod(lesson.startPeriod);
    setErrorMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson) return;

    const preview = getLessonTimeRange(editStartPeriod, editingLesson.numPeriods);
    if (!preview.isValidRange) {
      setErrorMsg(`Buổi học có ${editingLesson.numPeriods} tiết, tiết bắt đầu ${editStartPeriod} vượt quá Tiết 16!`);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const updatedList = await classService.updateCourseLesson(courseId, editingLesson.id, {
        lessonDate: editDate,
        startPeriod: editStartPeriod,
      });
      setLessons(updatedList);
      setEditingLesson(null);
      setSuccessMsg('Đã cập nhật thời gian buổi học và tự động sắp xếp lại thứ tự các buổi!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể cập nhật buổi học này!');
    } finally {
      setSaving(false);
    }
  };

  const renderStatusBadge = (lesson: CourseLessonDto) => {
    if (lesson.status === 'IN_PROGRESS') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
          🟢 Đang diễn ra
        </span>
      );
    }
    if (lesson.status === 'COMPLETED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-100 text-[#0055c9] border border-blue-200">
          ✓ Đã điểm danh ({lesson.attendanceCount ?? 0}/{lesson.enrolledCount ?? 0} SV)
        </span>
      );
    }
    if (lesson.status === 'MISSED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-500 border border-slate-200">
          ⚪ Bỏ trống (Không tạo QR)
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-sky-50 text-sky-700 border border-sky-200">
        🕒 Chưa diễn ra
      </span>
    );
  };

  if (loading) {
    return (
      <div className="glass-card p-10 text-center text-[#0055c9] font-bold animate-pulse text-xs">
        Đang tải lịch các buổi học của lớp {courseName}...
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden space-y-0">
      <div className="px-6 py-4 bg-[#f8fafc] border-b border-iuh-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black text-[#022448]">
            Lịch Các Buổi Học — {courseName}
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Tổng cấu hình: <strong>{totalSessions ?? lessons.length} buổi</strong> ·{' '}
            <strong>{totalPeriods ?? lessons.reduce((s, l) => s + l.numPeriods, 0)} tiết</strong>
            {isAdmin && ' · Quản trị viên có thể đổi ngày học và tiết bắt đầu cho các buổi chưa diễn ra.'}
          </p>
        </div>
        {successMsg && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            ✓ {successMsg}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        {lessons.length === 0 ? (
          <div className="text-center py-14 text-slate-500 text-xs font-medium">
            Lớp học phần này chưa có lịch buổi học được cấu hình.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f0f4fc] text-[11px] font-extrabold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                <th className="px-5 py-3">Buổi Học</th>
                <th className="px-5 py-3">Ngày Học</th>
                <th className="px-4 py-3 text-center">Số Tiết</th>
                <th className="px-5 py-3">Tiết Học & Khung Giờ</th>
                <th className="px-4 py-3 text-center">Trạng Thái</th>
                <th className="px-5 py-3 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-iuh-100 font-medium">
              {lessons.map((lesson) => (
                <tr key={lesson.id} className="hover:bg-[#f8fafc] transition-colors">
                  <td className="px-5 py-3.5 font-black text-[#0055c9]">
                    Buổi {lesson.lessonOrder}
                  </td>
                  <td className="px-5 py-3.5 font-mono font-bold text-[#022448]">
                    {new Date(lesson.lessonDate + 'T00:00:00').toLocaleDateString('vi-VN', {
                      weekday: 'short',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3.5 text-center font-bold text-slate-700">
                    {lesson.numPeriods} tiết
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="font-bold text-[#022448]">
                      Tiết {lesson.startPeriod} – {lesson.endPeriod}
                    </span>
                    <span className="ml-2 text-slate-500 font-mono">
                      ({lesson.startTime} – {lesson.endTime})
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {renderStatusBadge(lesson)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {lesson.sessionId && (
                        <Link
                          to={`/sessions/${lesson.sessionId}/attendance`}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#adc8f5] text-[#0055c9] hover:bg-[#0055c9] hover:text-white text-[11px] font-bold transition-all"
                        >
                          Xem Điểm Danh
                        </Link>
                      )}
                      {isAdmin && (
                        lesson.editable ? (
                          <button
                            type="button"
                            onClick={() => openEditModal(lesson)}
                            className="px-3 py-1.5 rounded-xl bg-[#0055c9] hover:bg-blue-700 text-white text-[11px] font-bold shadow-sm cursor-pointer transition-all"
                          >
                            ✏️ Chỉnh Sửa
                          </button>
                        ) : (
                          <span
                            className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-bold cursor-not-allowed"
                            title="Buổi học đã diễn ra nên bị khóa, không thể chỉnh sửa"
                          >
                            🔒 Đã khóa
                          </span>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Admin Edit Lesson Modal */}
      {editingLesson && createPortal(
        <div className="fixed inset-0 z-[9999] bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-iuh-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold text-[#0055c9] uppercase bg-[#e5eeff] px-2 py-0.5 rounded">
                  Quản Trị Viên · Đổi Lịch Buổi Học
                </span>
                <h3 className="text-lg font-black text-[#022448] mt-1">
                  Chỉnh Sửa Buổi {editingLesson.lessonOrder}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingLesson(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[#022448]">
                <p>
                  Lịch hiện tại: <strong>{editingLesson.lessonDate}</strong> ·{' '}
                  <strong>Tiết {editingLesson.startPeriod}–{editingLesson.endPeriod}</strong> ({editingLesson.numPeriods} tiết)
                </p>
                <p className="text-[11px] text-slate-600 mt-1">
                  Lưu ý: Sau khi lưu, thứ tự các buổi sẽ được tự động sắp xếp lại theo ngày và tiết tăng dần.
                </p>
              </div>

              <div>
                <label className="block font-extrabold text-[#022448] uppercase mb-1.5">
                  Ngày Học Mới
                </label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                  className="input-field font-bold bg-white"
                />
              </div>

              <div>
                <label className="block font-extrabold text-[#022448] uppercase mb-1.5">
                  Tiết Bắt Đầu Mới (Số tiết giữ nguyên: {editingLesson.numPeriods} tiết)
                </label>
                <select
                  value={editStartPeriod}
                  onChange={(e) => setEditStartPeriod(Number(e.target.value))}
                  className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
                >
                  {STUDY_PERIODS.filter((p) => {
                    const preview = getLessonTimeRange(p.periodNumber, editingLesson.numPeriods);
                    return preview.isValidRange;
                  }).map((p) => {
                    const preview = getLessonTimeRange(p.periodNumber, editingLesson.numPeriods);
                    return (
                      <option key={p.periodNumber} value={p.periodNumber}>
                        Tiết {p.periodNumber} – {preview.endPeriod} ({preview.startTime} – {preview.endTime} · Ca {p.shiftLabel})
                      </option>
                    );
                  })}
                </select>
              </div>

              {(() => {
                const preview = getLessonTimeRange(editStartPeriod, editingLesson.numPeriods);
                return (
                  <div className={`p-3 rounded-xl border text-xs font-bold ${
                    preview.isValidRange
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}>
                    Khung giờ mới: Tiết {editStartPeriod} – {preview.endPeriod} ({preview.startTime} – {preview.endTime})
                  </div>
                );
              })()}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                  ❌ {errorMsg}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLesson(null)}
                  className="btn-secondary flex-1 py-2.5 font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary flex-1 py-2.5 font-bold"
                >
                  {saving ? 'Đang Lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
