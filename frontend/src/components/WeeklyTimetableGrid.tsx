/**
 * File: WeeklyTimetableGrid.tsx
 * Mô tả: Component bảng lưới thời khóa biểu theo tuần (7 ngày x 3 ca học Sáng/Chiều/Tối) cho Sinh viên, Giảng viên và Quản trị viên.
 * Tác giả: baodang96
 */
import { useMemo, useState } from 'react';
import { CourseLessonDto } from '../services/classService';
import { formatDateISO, getLocalTodayISO } from '../utils/scheduleUtils';

/**
 * Interface khai báo các thuộc tính đầu vào (props) cho component bảng thời khóa biểu tuần WeeklyTimetableGrid.
 * Tác giả: baodang96
 */
interface WeeklyTimetableGridProps {
  // Vai trò của người dùng hiện tại ('STUDENT', 'LECTURER' hoặc 'ADMIN') quyết định giao diện thẻ buổi học và chú thích
  role: 'STUDENT' | 'LECTURER' | 'ADMIN';
  // Danh sách toàn bộ các buổi học (CourseLessonDto) cần hiển thị và lọc trên bảng lịch tuần
  lessons: CourseLessonDto[];
  // Mã định danh của lớp học phần đang được chọn (dùng để tô sáng hoặc lọc riêng một lớp)
  selectedCourseId?: string | null;
  // Tên lớp học phần đang được chọn để hiển thị trên nút chuyển đổi bộ lọc lớp
  selectedCourseName?: string;
  // Tên học kỳ đang được chọn để lọc danh sách các buổi học thuộc học kỳ đó
  selectedSemester?: string;
  // Cờ báo hiệu dữ liệu thời khóa biểu đang được tải từ máy chủ
  loading?: boolean;
  // Hàm callback được gọi khi người dùng nhấp chọn vào một thẻ buổi học trên lưới thời khóa biểu
  onLessonClick?: (lesson: CourseLessonDto) => void;
}

// Hằng số cấu hình danh sách 3 ca học trong ngày (Sáng, Chiều, Tối) kèm khoảng tiết, khung giờ và màu sắc hiển thị
const SHIFTS: Array<{
  // Mã định danh ca học ('SANG', 'CHIEU', 'TOI')
  key: 'SANG' | 'CHIEU' | 'TOI';
  // Nhãn tên ca học hiển thị bằng tiếng Việt
  label: string;
  // Chuỗi mô tả phạm vi các tiết học thuộc ca đó
  periodRange: string;
  // Chuỗi mô tả khung thời gian bắt đầu và kết thúc của ca học
  timeRange: string;
  // Chuỗi các lớp CSS Tailwind định dạng màu nền, chữ và viền cho nhãn tiết học của ca
  badgeClass: string;
}> = [
  {
    key: 'SANG',
    label: 'Sáng',
    periodRange: 'Tiết 1 – 6',
    timeRange: '06:30 – 11:40',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    key: 'CHIEU',
    label: 'Chiều',
    periodRange: 'Tiết 7 – 12',
    timeRange: '12:30 – 17:40',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    key: 'TOI',
    label: 'Tối',
    periodRange: 'Tiết 13 – 16',
    timeRange: '18:00 – 21:30',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
];

// Mảng hằng số chứa nhãn tên của 7 ngày trong tuần từ Thứ 2 đến Chủ nhật để dựng tiêu đề các cột bảng lịch
const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

/**
 * Hàm chuyển đổi chuỗi ngày định dạng chuẩn ISO ("YYYY-MM-DD") thành đối tượng Date theo múi giờ cục bộ.
 * Cách hoạt động: Tách chuỗi theo dấu gạch ngang '-', ép kiểu sang số nguyên năm/tháng/ngày rồi khởi tạo Date cục bộ (tháng giảm 1).
 * @param isoDate Chuỗi ngày định dạng "YYYY-MM-DD".
 * @returns Đối tượng Date biểu diễn ngày tương ứng theo giờ địa phương.
 * @author baodang96
 */
function parseLocalDate(isoDate: string): Date {
  // Giải cấu trúc mảng số nguyên gồm năm (y), tháng (m) và ngày (d) được tách ra từ chuỗi isoDate
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Hàm xác định ngày Thứ Hai đầu tuần (định dạng ISO "YYYY-MM-DD") của tuần chứa ngày bất kỳ được truyền vào.
 * Cách hoạt động: Chuyển chuỗi ngày sang đối tượng Date, kiểm tra thứ trong tuần (Chủ nhật = 0 thì lùi 6 ngày, các thứ khác tính độ lệch về Thứ 2),
 * cộng độ lệch vào ngày gốc và định dạng lại thành chuỗi ISO.
 * @param isoDate Chuỗi ngày mốc định dạng "YYYY-MM-DD".
 * @returns Chuỗi ngày Thứ Hai đầu tuần định dạng "YYYY-MM-DD".
 * @author baodang96
 */
function getMondayISO(isoDate: string): string {
  // Đối tượng Date cục bộ được phân tích từ chuỗi ngày mốc đầu vào
  const d = parseLocalDate(isoDate);
  // Chỉ số thứ trong tuần của ngày mốc (0 là Chủ nhật, 1 là Thứ 2, ..., 6 là Thứ 7)
  const day = d.getDay(); // 0=CN, 1=T2..6=T7
  // Số ngày chênh lệch cần cộng/trừ để dịch chuyển từ ngày mốc về đúng ngày Thứ 2 của tuần đó
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatDateISO(d);
}

/**
 * Hàm cộng hoặc trừ một số ngày nhất định vào chuỗi ngày ISO và trả về chuỗi ngày ISO mới.
 * Cách hoạt động: Phân tích chuỗi ngày sang Date cục bộ, cập nhật ngày bằng setDate(getDate() + days) rồi xuất lại chuỗi "YYYY-MM-DD".
 * @param isoDate Chuỗi ngày gốc định dạng "YYYY-MM-DD".
 * @param days Số ngày cần cộng thêm (số dương để tiến tới, số âm để lùi lại).
 * @returns Chuỗi ngày kết quả sau khi cộng/trừ định dạng "YYYY-MM-DD".
 * @author baodang96
 */
function addDaysISO(isoDate: string, days: number): string {
  // Đối tượng Date cục bộ đại diện cho ngày gốc trước khi cộng/trừ số ngày
  const d = parseLocalDate(isoDate);
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
}

/**
 * Hàm chuyển đổi chuỗi ngày định dạng ISO ("YYYY-MM-DD") sang định dạng ngày Việt Nam ("DD/MM/YYYY") để hiển thị lên giao diện.
 * @param isoDate Chuỗi ngày đầu vào định dạng "YYYY-MM-DD".
 * @returns Chuỗi ngày đã định dạng theo kiểu "DD/MM/YYYY".
 * @author baodang96
 */
function formatVNDate(isoDate: string): string {
  // Giải cấu trúc các thành phần chuỗi năm (y), tháng (m), ngày (d) từ chuỗi ngày chuẩn ISO
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Hàm xác định mã ca học ('SANG', 'CHIEU' hoặc 'TOI') của một buổi học cụ thể.
 * Cách hoạt động: Ưu tiên trả về thuộc tính lesson.shift nếu đã hợp lệ; nếu chưa có thì suy luận dựa trên tiết bắt đầu (startPeriod):
 * từ tiết 1–6 là ca Sáng ('SANG'), tiết 7–12 là ca Chiều ('CHIEU'), từ tiết 13 trở đi là ca Tối ('TOI').
 * @param lesson Đối tượng thông tin buổi học CourseLessonDto cần phân loại ca.
 * @returns Mã ca học tương ứng ('SANG' | 'CHIEU' | 'TOI').
 * @author baodang96
 */
function resolveShiftKey(lesson: CourseLessonDto): 'SANG' | 'CHIEU' | 'TOI' {
  if (lesson.shift === 'SANG' || lesson.shift === 'CHIEU' || lesson.shift === 'TOI') {
    return lesson.shift;
  }
  if (lesson.startPeriod <= 6) return 'SANG';
  if (lesson.startPeriod <= 12) return 'CHIEU';
  return 'TOI';
}

/**
 * Component hiển thị bảng thời khóa biểu dạng lưới theo tuần cho phép chuyển đổi tuần (Hiện tại / Trở về / Tiếp / Chọn ngày),
 * lọc theo học kỳ hoặc lớp học phần đang chọn, tự động gợi ý nhảy tới tuần có lịch gần nhất nếu tuần hiện tại trống,
 * và hiển thị trực quan trạng thái điểm danh / phiên QR của từng buổi học theo vai trò người dùng.
 * @param props Các thuộc tính cấu hình bảng thời khóa biểu WeeklyTimetableGridProps.
 * @returns Phần tử JSX biểu diễn toàn bộ thanh công cụ điều khiển, bảng lưới thời khóa biểu tuần và chú thích màu sắc.
 * @author baodang96
 */
export default function WeeklyTimetableGrid({
  role,
  lessons,
  selectedCourseId,
  selectedCourseName,
  selectedSemester,
  loading = false,
  onLessonClick,
}: WeeklyTimetableGridProps) {
  // Biến lưu chuỗi ngày hôm nay theo giờ địa phương ("YYYY-MM-DD") dùng làm mốc mặc định và đánh dấu cột "Hôm nay"
  const todayISO = getLocalTodayISO();
  // State lưu trữ ngày mốc đang được chọn để tính toán tuần lễ hiển thị trên bảng thời khóa biểu
  const [anchorDateISO, setAnchorDateISO] = useState<string>(todayISO);
  // State lưu chế độ lọc hiển thị buổi học: 'ALL' (tất cả lớp) hoặc 'SELECTED_COURSE' (chỉ lớp đang được chọn)
  const [filterMode, setFilterMode] = useState<'ALL' | 'SELECTED_COURSE'>('ALL');

  // Biến ghi nhớ (useMemo) tính ngày Thứ Hai đầu tuần ("YYYY-MM-DD") dựa trên ngày mốc anchorDateISO
  const mondayISO = useMemo(() => getMondayISO(anchorDateISO), [anchorDateISO]);
  // Biến ghi nhớ (useMemo) tính ngày Chủ Nhật cuối tuần ("YYYY-MM-DD") bằng cách cộng 6 ngày từ ngày Thứ Hai
  const sundayISO = useMemo(() => addDaysISO(mondayISO, 6), [mondayISO]);

  // Mảng ghi nhớ (useMemo) danh sách 7 ngày trong tuần hiện tại kèm nhãn thứ, chuỗi ngày ISO, ngày hiển thị VN, cờ hôm nay và cuối tuần (Tác giả: baodang96)
  const weekDays = useMemo(() => {
    return WEEKDAY_LABELS.map((label, idx) => {
      // Chuỗi ngày ISO ("YYYY-MM-DD") của thứ tương ứng trong tuần tính từ ngày Thứ Hai đầu tuần
      const dateISO = addDaysISO(mondayISO, idx);
      return {
        label,
        dateISO,
        displayDate: formatVNDate(dateISO),
        isToday: dateISO === todayISO,
        isWeekend: idx >= 5,
      };
    });
  }, [mondayISO, todayISO]);

  // Filter lessons by selected semester (if any and not "Tất cả") and course toggle
  // Mảng ghi nhớ (useMemo) chứa các buổi học đã lọc theo học kỳ đang chọn và chế độ lọc lớp học phần (Tác giả: baodang96)
  const scopedLessons = useMemo(() => {
    return (lessons || []).filter((l) => {
      if (
        selectedSemester &&
        selectedSemester !== 'Tất cả' &&
        selectedSemester !== 'ALL' &&
        l.semesterName &&
        l.semesterName !== selectedSemester
      ) {
        return false;
      }
      if (filterMode === 'SELECTED_COURSE' && selectedCourseId) {
        return String(l.courseId) === String(selectedCourseId);
      }
      return true;
    });
  }, [lessons, selectedSemester, filterMode, selectedCourseId]);

  // Mảng ghi nhớ (useMemo) lọc ra các buổi học diễn ra nằm trong phạm vi từ Thứ Hai đến Chủ Nhật của tuần đang xem (Tác giả: baodang96)
  const weekLessons = useMemo(() => {
    return scopedLessons.filter((l) => l.lessonDate >= mondayISO && l.lessonDate <= sundayISO);
  }, [scopedLessons, mondayISO, sundayISO]);

  // Biến ghi nhớ (useMemo) tìm ngày có buổi học gần nhất tính từ hôm nay (hoặc buổi cuối cùng nếu mọi buổi đã qua) để điều hướng nhanh khi tuần trống (Tác giả: baodang96)
  const nearestLessonDate = useMemo(() => {
    if (scopedLessons.length === 0) return null;
    // Mảng bản sao danh sách buổi học đã lọc được sắp xếp tăng dần theo ngày diễn ra (lessonDate)
    const sorted = [...scopedLessons].sort((a, b) => a.lessonDate.localeCompare(b.lessonDate));
    // Buổi học đầu tiên diễn ra từ ngày hôm nay trở đi (nếu có)
    const upcoming = sorted.find((l) => l.lessonDate >= todayISO);
    return upcoming ? upcoming.lessonDate : sorted[sorted.length - 1].lessonDate;
  }, [scopedLessons, todayISO]);

  /**
   * Hàm xác định bộ thuộc tính giao diện (màu nền khung thẻ, đường viền nhấn bên trái, kiểu huy hiệu và nội dung chữ trạng thái)
   * cho từng thẻ buổi học dựa trên vai trò người dùng (STUDENT hoặc LECTURER/ADMIN), trạng thái phiên QR và kết quả điểm danh.
   * @param lesson Đối tượng buổi học CourseLessonDto cần tính toán giao diện hiển thị.
   * @returns Đối tượng chứa các chuỗi class CSS (container, accent, badge) và chuỗi nhãn trạng thái (badgeText).
   * @author baodang96
   */
  const getCardVisual = (lesson: CourseLessonDto) => {
    // Biến kiểm tra buổi học này có thuộc về lớp học phần đang được người dùng chọn nổi bật hay không
    const isSelectedCourse = selectedCourseId && String(lesson.courseId) === String(selectedCourseId);
    // Biến kiểm tra buổi học hiện có phiên điểm danh QR đang mở hoạt động ('ACTIVE') hoặc đang mở gia hạn ('REOPENED') hay không
    const hasOpenQr = lesson.sessionStatus === 'ACTIVE' || lesson.sessionStatus === 'REOPENED';

    if (role === 'STUDENT') {
      if (hasOpenQr) {
        return {
          container: 'bg-emerald-50 border-emerald-400 hover:border-emerald-500 shadow-sm',
          accent: 'border-l-4 border-l-emerald-500',
          badge: 'bg-emerald-600 text-white',
          badgeText: lesson.sessionStatus === 'REOPENED' ? ' Đang mở lại QR' : ' Đang mở điểm danh',
        };
      }
      if (lesson.myAttendanceStatus === 'VERIFIED') {
        return {
          container: 'bg-[#ecfdf5] border-emerald-200 hover:border-emerald-400',
          accent: 'border-l-4 border-l-emerald-500',
          badge: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
          badgeText: ' Có mặt',
        };
      }
      if (lesson.myAttendanceStatus === 'LATE') {
        return {
          container: 'bg-amber-50 border-amber-200 hover:border-amber-400',
          accent: 'border-l-4 border-l-amber-500',
          badge: 'bg-amber-100 text-amber-800 border border-amber-300',
          badgeText: '⚠ Đi trễ',
        };
      }
      if (lesson.myAttendanceStatus === 'EXCUSED') {
        return {
          container: 'bg-blue-50 border-blue-200 hover:border-blue-400',
          accent: 'border-l-4 border-l-[#0055c9]',
          badge: 'bg-blue-100 text-[#0055c9] border border-blue-200',
          badgeText: 'Có phép',
        };
      }
      if (lesson.myAttendanceStatus === 'ABSENT') {
        return {
          container: 'bg-rose-50/80 border-rose-200 hover:border-rose-400',
          accent: 'border-l-4 border-l-rose-500',
          badge: 'bg-rose-100 text-rose-700 border border-rose-200',
          badgeText: '✕ Vắng mặt',
        };
      }
      if (lesson.status === 'IN_PROGRESS') {
        return {
          container: 'bg-sky-50 border-sky-300 hover:border-[#0055c9]',
          accent: 'border-l-4 border-l-sky-500',
          badge: 'bg-sky-100 text-sky-800 border border-sky-200',
          badgeText: 'Đang học (Chưa mở QR)',
        };
      }
      if (lesson.status === 'MISSED') {
        return {
          container: 'bg-slate-50 border-slate-200 hover:border-slate-300',
          accent: 'border-l-4 border-l-slate-400',
          badge: 'bg-slate-200/80 text-slate-600',
          badgeText: 'Không điểm danh',
        };
      }
      return {
        container: isSelectedCourse
          ? 'bg-[#f0f6ff] border-[#0055c9] ring-1 ring-[#0055c9]/30'
          : 'bg-white border-iuh-200 hover:border-[#0055c9]',
        accent: 'border-l-4 border-l-[#0055c9]',
        badge: 'bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5]',
        badgeText: 'Chưa diễn ra',
      };
    }

    // LECTURER / ADMIN visual
    if (hasOpenQr) {
      return {
        container: 'bg-emerald-50 border-emerald-400 hover:border-emerald-600 shadow-sm',
        accent: 'border-l-4 border-l-emerald-500',
        badge: 'bg-emerald-600 text-white',
        badgeText:
          lesson.sessionStatus === 'REOPENED'
            ? `Đang gia hạn (${lesson.attendanceCount ?? 0}/${lesson.enrolledCount ?? 0})`
            : `Đang chiếu QR (${lesson.attendanceCount ?? 0}/${lesson.enrolledCount ?? 0})`,
      };
    }
    if (lesson.canCreateQr) {
      return {
        container: 'bg-emerald-50/90 border-emerald-400 hover:border-emerald-600 shadow-sm ring-1 ring-emerald-300',
        accent: 'border-l-4 border-l-emerald-500',
        badge: 'bg-emerald-600 text-white',
        badgeText: 'Nhấn để tạo mã QR',
      };
    }
    if (lesson.sessionId) {
      return {
        container: 'bg-[#f0f6ff] border-[#adc8f5] hover:border-[#0055c9]',
        accent: 'border-l-4 border-l-[#0055c9]',
        badge: lesson.canReopen
          ? 'bg-amber-100 text-amber-800 border border-amber-300'
          : 'bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5]',
        badgeText: lesson.canReopen
          ? `⚠ Có thể gia hạn (${lesson.attendanceCount ?? 0}/${lesson.enrolledCount ?? 0})`
          : ` Đã điểm danh (${lesson.attendanceCount ?? 0}/${lesson.enrolledCount ?? 0})`,
      };
    }
    if (lesson.status === 'MISSED') {
      return {
        container: 'bg-slate-50 border-slate-200 hover:border-slate-300',
        accent: 'border-l-4 border-l-slate-400',
        badge: 'bg-slate-200 text-slate-600',
        badgeText: 'Bỏ trống (Chưa tạo QR)',
      };
    }
    if (lesson.status === 'IN_PROGRESS') {
      return {
        container: 'bg-amber-50 border-amber-300 hover:border-amber-500',
        accent: 'border-l-4 border-l-amber-500',
        badge: 'bg-amber-100 text-amber-800 border border-amber-300',
        badgeText: 'Đang trong tiết học',
      };
    }
    return {
      container: isSelectedCourse
        ? 'bg-[#f0f6ff] border-[#0055c9] ring-1 ring-[#0055c9]/20'
        : 'bg-white border-iuh-200 hover:border-[#0055c9]',
      accent: 'border-l-4 border-l-[#0055c9]',
      badge: 'bg-sky-50 text-sky-700 border border-sky-200',
      badgeText: 'Chưa tới giờ dạy',
    };
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 overflow-hidden">
      {/* Header Toolbar (Image 1 Layout + IUH Smart Campus Style) */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#f8faff] to-white border-b border-iuh-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-black text-[#022448]">
              {role === 'STUDENT' ? 'Lịch Học Theo Tuần' : 'Lịch Giảng Dạy Theo Tuần'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5]">
              {formatVNDate(mondayISO)} – {formatVNDate(sundayISO)}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
              {weekLessons.length} buổi trong tuần
            </span>
          </div>
          <p className="text-xs text-[#43474e] mt-0.5 font-medium">
            {role === 'STUDENT'
              ? 'Theo dõi lịch học các lớp học phần và trạng thái điểm danh theo từng buổi.'
              : 'Hiển thị toàn bộ buổi dạy trong tuần. Nhấp vào một buổi học để tạo phiên QR hoặc xem điểm danh.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Course Filter Toggle */}
          {selectedCourseId && (
            <div className="inline-flex items-center bg-[#f0f4fc] p-1 rounded-xl border border-iuh-200">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filterMode === 'ALL'
                    ? 'bg-[#0055c9] text-white shadow-sm'
                    : 'text-[#43474e] hover:text-[#0055c9]'
                }`}
              >
                Tất cả lớp
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('SELECTED_COURSE')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer max-w-[160px] truncate ${
                  filterMode === 'SELECTED_COURSE'
                    ? 'bg-[#0055c9] text-white shadow-sm'
                    : 'text-[#43474e] hover:text-[#0055c9]'
                }`}
                title={selectedCourseName ? `Chỉ lớp ${selectedCourseName}` : 'Chỉ lớp đang chọn'}
              >
                {selectedCourseName ? `Lớp ${selectedCourseName}` : 'Lớp đang chọn'}
              </button>
            </div>
          )}

          {/* Date Picker */}
          <input
            type="date"
            value={anchorDateISO}
            onChange={(e) => {
              // Cập nhật ngày mốc xem lịch tuần khi người dùng chọn một ngày hợp lệ từ bộ chọn ngày (Tác giả: baodang96)
              if (e.target.value) setAnchorDateISO(e.target.value);
            }}
            aria-label="Chọn ngày xem lịch tuần"
            className="text-xs font-bold text-[#022448] bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0055c9] shadow-sm cursor-pointer"
          />

          {/* Navigation Buttons matching Image 1 */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAnchorDateISO(todayISO)}
              className="px-3 py-2 rounded-xl bg-[#0055c9] hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Hiện tại
            </button>
            <button
              type="button"
              onClick={() => setAnchorDateISO(addDaysISO(mondayISO, -7))}
              className="px-3 py-2 rounded-xl bg-[#e5eeff] hover:bg-[#d5e3ff] text-[#0055c9] text-xs font-extrabold border border-[#adc8f5] transition-all cursor-pointer"
            >
              ‹ Trở về
            </button>
            <button
              type="button"
              onClick={() => setAnchorDateISO(addDaysISO(mondayISO, 7))}
              className="px-3 py-2 rounded-xl bg-[#e5eeff] hover:bg-[#d5e3ff] text-[#0055c9] text-xs font-extrabold border border-[#adc8f5] transition-all cursor-pointer"
            >
              Tiếp ›
            </button>
          </div>
        </div>
      </div>

      {/* Empty Week Banner with Quick Jump */}
      {!loading && weekLessons.length === 0 && nearestLessonDate && (
        <div className="px-5 py-3 bg-blue-50/70 border-b border-iuh-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-[#022448] font-semibold">
            Không có buổi học nào trong tuần {formatVNDate(mondayISO)} – {formatVNDate(sundayISO)}.
          </span>
          <button
            type="button"
            onClick={() => setAnchorDateISO(nearestLessonDate)}
            className="text-[#0055c9] font-extrabold hover:underline self-start sm:self-auto cursor-pointer"
          >
            Đi tới tuần có buổi học ({formatVNDate(nearestLessonDate)}) →
          </button>
        </div>
      )}

      {/* Weekly Timetable Grid Table */}
      {loading ? (
        <div className="p-12 text-center text-xs font-bold text-[#0055c9] animate-pulse">
          Đang tải thời khóa biểu theo tuần...
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse table-fixed">
            <thead>
              <tr className="bg-[#f0f4fc] border-b border-iuh-200">
                <th className="w-24 p-3 text-center text-xs font-black text-[#022448] border-r border-iuh-200">
                  Ca học
                </th>
                {weekDays.map((day) => (
                  <th
                    key={day.dateISO}
                    className={`p-3 text-center border-r last:border-r-0 border-iuh-200 transition-colors ${
                      day.isToday ? 'bg-[#e5eeff]' : ''
                    }`}
                  >
                    <div
                      className={`text-xs font-black ${
                        day.isToday
                          ? 'text-[#0055c9]'
                          : day.isWeekend
                          ? 'text-rose-600'
                          : 'text-[#022448]'
                      }`}
                    >
                      {day.label}
                      {day.isToday && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] bg-[#0055c9] text-white font-extrabold">
                          Hôm nay
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 mt-0.5 font-mono">
                      {day.displayDate}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SHIFTS.map((shift) => (
                <tr key={shift.key} className="border-b last:border-b-0 border-iuh-200">
                  {/* Shift Label Cell */}
                  <td className="p-3 bg-[#f8fafc] border-r border-iuh-200 text-center align-middle">
                    <div className="font-black text-xs text-[#022448]">{shift.label}</div>
                    <div className={`mt-1 inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${shift.badgeClass}`}>
                      {shift.periodRange}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-1">{shift.timeRange}</div>
                  </td>

                  {/* 7 Day Cells */}
                  {weekDays.map((day) => {
                    // Mảng các buổi học diễn ra vào đúng ngày day.dateISO và thuộc ca shift.key, sắp xếp tăng dần theo tiết bắt đầu
                    const cellLessons = weekLessons
                      .filter((l) => l.lessonDate === day.dateISO && resolveShiftKey(l) === shift.key)
                      .sort((a, b) => a.startPeriod - b.startPeriod);

                    return (
                      <td
                        key={`${shift.key}-${day.dateISO}`}
                        className={`p-2 align-top border-r last:border-r-0 border-iuh-100 min-h-[120px] ${
                          day.isToday ? 'bg-[#f4f8ff]/70' : 'bg-white'
                        }`}
                      >
                        <div className="space-y-2 min-h-[96px]">
                          {cellLessons.map((lesson) => {
                            // Đối tượng chứa các lớp CSS trang trí màu sắc và nhãn trạng thái tương ứng cho thẻ buổi học hiện tại
                            const visual = getCardVisual(lesson);
                            return (
                              <button
                                key={lesson.id}
                                type="button"
                                onClick={() => onLessonClick?.(lesson)}
                                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${visual.container} ${visual.accent}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] font-extrabold text-[#0055c9] bg-white/80 px-1.5 py-0.5 rounded border border-iuh-200">
                                    Buổi {lesson.lessonOrder}
                                  </span>
                                  <span className="text-[10px] font-mono font-bold text-slate-600">
                                    Tiết {lesson.startPeriod}–{lesson.endPeriod}
                                  </span>
                                </div>

                                <div className="text-xs font-black text-[#022448] leading-snug line-clamp-2">
                                  {lesson.subjectName || lesson.courseName}
                                </div>

                                <div className="text-[10px] font-bold text-slate-600 leading-tight">
                                  {lesson.courseName}
                                  {lesson.courseCode ? ` · ${lesson.courseCode}` : ''}
                                </div>

                                <div className="text-[10px] font-mono text-slate-500">
                                  🕒 {lesson.startTime} – {lesson.endTime}
                                </div>

                                <div className="text-[10px] text-slate-600 truncate">
                                  GV: <strong className="text-[#022448]">{lesson.lecturerName || 'IUH'}</strong>
                                </div>

                                <div className="pt-1 mt-0.5 border-t border-slate-200/70">
                                  <span className={`inline-block w-full text-center px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${visual.badge}`}>
                                    {visual.badgeText}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Legend */}
      <div className="px-4 py-3 bg-[#f8fafc] border-t border-iuh-100 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
        <span className="font-bold text-[#022448]">Chú thích:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
          {role === 'STUDENT' ? 'Đang mở QR / Đã có mặt' : 'Đang trong giờ học (Có thể tạo/chiếu QR)'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#0055c9] inline-block" />
          {role === 'STUDENT' ? 'Buổi sắp học' : 'Đã tạo phiên / Sắp diễn ra'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
          {role === 'STUDENT' ? 'Đi trễ / Gia hạn' : 'Đang gia hạn / Trong tiết học'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
          {role === 'STUDENT' ? 'Vắng mặt' : 'Bỏ trống (Chưa tạo QR)'}
        </span>
      </div>
    </div>
  );
}
