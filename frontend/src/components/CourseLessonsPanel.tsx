import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { classService, CourseLessonDto } from '../services/classService';
import { STUDY_PERIODS, getLessonTimeRange } from '../utils/scheduleUtils';

/**
 * Định nghĩa các thuộc tính đầu vào (props) cho component CourseLessonsPanel.
 * @author baodang96
 */
interface CourseLessonsPanelProps {
  // Mã định danh duy nhất của lớp học phần cần hiển thị danh sách buổi học
  courseId: string;
  // Tên lớp học phần dùng để hiển thị trên tiêu đề bảng và thông báo tải dữ liệu
  courseName: string;
  // Tổng số buổi học theo cấu hình của lớp học phần (tùy chọn)
  totalSessions?: number;
  // Tổng số tiết học theo cấu hình của lớp học phần (tùy chọn)
  totalPeriods?: number;
  // Cờ xác định người dùng hiện tại có phải Quản trị viên hay không để cấp quyền chỉnh sửa lịch
  isAdmin: boolean;
}

/**
 * Component hiển thị bảng lịch trình chi tiết các buổi học của một lớp học phần,
 * đồng thời hỗ trợ Quản trị viên đổi ngày học và tiết bắt đầu cho các buổi học chưa diễn ra.
 * Cách hoạt động:
 * - Nhận vào thông tin lớp học phần (`courseId`, `courseName`, `totalSessions`, `totalPeriods`) và quyền `isAdmin`.
 * - Tự động gọi API tải danh sách các buổi học khi `courseId` thay đổi.
 * - Hiển thị bảng thông tin từng buổi học kèm trạng thái điểm danh và liên kết xem chi tiết phiên điểm danh.
 * - Nếu là Quản trị viên và buổi học còn cho phép sửa (`editable`), cung cấp modal chỉnh sửa ngày/tiết và cập nhật qua API.
 * @author baodang96
 */
export default function CourseLessonsPanel({
  courseId,
  courseName,
  totalSessions,
  totalPeriods,
  isAdmin,
}: CourseLessonsPanelProps) {
  // Danh sách các buổi học của lớp học phần được tải từ máy chủ
  const [lessons, setLessons] = useState<CourseLessonDto[]>([]);
  // Trạng thái đánh dấu đang tải dữ liệu danh sách buổi học từ API
  const [loading, setLoading] = useState(true);
  // Lưu thông tin buổi học đang được Quản trị viên chọn để chỉnh sửa trong modal (null nếu đang đóng modal)
  const [editingLesson, setEditingLesson] = useState<CourseLessonDto | null>(null);
  // Lưu giá trị ngày học mới đang được chọn trong form chỉnh sửa buổi học
  const [editDate, setEditDate] = useState('');
  // Lưu giá trị tiết bắt đầu mới đang được chọn trong form chỉnh sửa buổi học
  const [editStartPeriod, setEditStartPeriod] = useState(1);
  // Trạng thái đánh dấu đang gửi yêu cầu lưu thay đổi buổi học lên máy chủ
  const [saving, setSaving] = useState(false);
  // Lưu thông báo lỗi khi kiểm tra dữ liệu hoặc khi gọi API cập nhật buổi học thất bại
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Lưu thông báo thành công sau khi cập nhật lịch buổi học hoàn tất
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  /**
   * Hàm tải danh sách các buổi học của lớp học phần từ máy chủ.
   * Cách hoạt động:
   * - Bật trạng thái `loading` lên `true` trước khi gọi API.
   * - Gọi `classService.getCourseLessons(courseId)` để lấy danh sách buổi học và lưu vào state `lessons`.
   * - Nếu xảy ra lỗi thì ghi log ra console và đặt `lessons` về mảng rỗng, cuối cùng tắt `loading`.
   * @author baodang96
   */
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

  // Tự động tải lại danh sách các buổi học mỗi khi mã lớp học phần (courseId) thay đổi
  useEffect(() => {
    loadLessons();
  }, [courseId]);

  /**
   * Hàm mở modal chỉnh sửa thời gian cho một buổi học cụ thể.
   * Cách hoạt động:
   * - Nhận đối tượng `lesson` cần chỉnh sửa làm tham số đầu vào.
   * - Gán `lesson` vào `editingLesson`, đồng thời khởi tạo `editDate` và `editStartPeriod` theo lịch hiện tại của buổi đó.
   * - Xóa thông báo lỗi cũ (`errorMsg = null`) để chuẩn bị cho lần chỉnh sửa mới.
   * @author baodang96
   */
  const openEditModal = (lesson: CourseLessonDto) => {
    setEditingLesson(lesson);
    setEditDate(lesson.lessonDate);
    setEditStartPeriod(lesson.startPeriod);
    setErrorMsg(null);
  };

  /**
   * Hàm xử lý sự kiện submit form lưu thay đổi ngày học và tiết bắt đầu của buổi học.
   * Cách hoạt động:
   * - Ngăn hành vi tải lại trang mặc định của form và kiểm tra xem có `editingLesson` đang chọn hay không.
   * - Tính toán thử khung giờ mới thông qua `getLessonTimeRange` để đảm bảo tổng tiết không vượt quá Tiết 16.
   * - Gọi API `classService.updateCourseLesson` gửi ngày học mới và tiết bắt đầu mới lên server.
   * - Nhận lại danh sách buổi học đã được cập nhật và tự động sắp xếp lại thứ tự để lưu vào `lessons`, đóng modal và hiển thị thông báo thành công trong 4 giây.
   * - Nếu API trả về lỗi thì hiển thị nội dung lỗi vào `errorMsg`.
   * @author baodang96
   */
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson) return;

    // Kết quả tính toán trước khung giờ và kiểm tra phạm vi tiết học hợp lệ của buổi đang sửa
    const preview = getLessonTimeRange(editStartPeriod, editingLesson.numPeriods);
    if (!preview.isValidRange) {
      setErrorMsg(`Buổi học có ${editingLesson.numPeriods} tiết, tiết bắt đầu ${editStartPeriod} vượt quá Tiết 16!`);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      // Danh sách buổi học mới đã được cập nhật và sắp xếp lại thứ tự trả về từ API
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

  /**
   * Hàm tạo phần tử JSX hiển thị huy hiệu (badge) trạng thái của từng buổi học.
   * Cách hoạt động:
   * - Kiểm tra trường `lesson.status` (`IN_PROGRESS`, `COMPLETED`, `MISSED` hoặc mặc định chưa diễn ra).
   * - Trả về thẻ `<span>` mang màu sắc tương ứng và số lượng sinh viên đã điểm danh (nếu đã hoàn thành).
   * @author baodang96
   */
  const renderStatusBadge = (lesson: CourseLessonDto) => {
    if (lesson.status === 'IN_PROGRESS') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
          Đang diễn ra
        </span>
      );
    }
    if (lesson.status === 'COMPLETED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-100 text-[#0055c9] border border-blue-200">
          Đã điểm danh ({lesson.attendanceCount ?? 0}/{lesson.enrolledCount ?? 0} SV)
        </span>
      );
    }
    if (lesson.status === 'MISSED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-500 border border-slate-200">
          Bỏ trống (Không tạo QR)
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-sky-50 text-sky-700 border border-sky-200">
        Chưa diễn ra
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
             {successMsg}
          </div>
        )}
      </div>

      <div className="overflow-x-auto overflow-y-auto max-h-[540px]">
        {lessons.length === 0 ? (
          <div className="text-center py-14 text-slate-500 text-xs font-medium">
            Lớp học phần này chưa có lịch buổi học được cấu hình.
          </div>
        ) : (
          <table className="w-full text-left border-separate border-spacing-0 text-xs">
            <thead>
              <tr className="text-[11px] font-extrabold text-[#022448] uppercase tracking-wider">
                <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3">Buổi Học</th>
                <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3">Ngày Học</th>
                <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3 text-center">Số Tiết</th>
                <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3">Tiết Học & Khung Giờ</th>
                <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3 text-center">Trạng Thái</th>
                <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-5 py-3 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="font-medium [&_td]:border-b [&_td]:border-iuh-100">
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
                            Chỉnh Sửa
                          </button>
                        ) : (
                          <span
                            className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-bold cursor-not-allowed"
                            title="Buổi học đã diễn ra nên bị khóa, không thể chỉnh sửa"
                          >
                            Đã khóa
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
                    // Tính toán thử dải tiết để lọc bỏ các tiết bắt đầu làm vượt quá tiết tối đa trong ngày
                    const preview = getLessonTimeRange(p.periodNumber, editingLesson.numPeriods);
                    return preview.isValidRange;
                  }).map((p) => {
                    // Thông tin tiết kết thúc và giờ bắt đầu/kết thúc tương ứng với từng lựa chọn tiết học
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
                // Hàm tự gọi hiển thị khung giờ xem trước dựa trên tiết bắt đầu mới đang chọn (@author baodang96)
                // Đối tượng chứa tiết kết thúc, khung giờ và cờ hợp lệ của cấu hình mới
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
