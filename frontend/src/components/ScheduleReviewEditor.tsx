import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  STUDY_PERIODS,
  ParsedLessonRow,
  downloadScheduleTemplate,
  formatDateISO,
  getLessonTimeRange,
  getLocalTodayISO,
  parseScheduleFile,
  sortLessonsChronologically,
  validateScheduleLessons,
} from '../utils/scheduleUtils';

// Định nghĩa kiểu dữ liệu đầu vào (props) cho bộ công cụ xem trước và chỉnh sửa lịch các buổi học
interface ScheduleReviewEditorProps {
  // Danh sách các dòng buổi học hiện tại đang được cấu hình
  lessons: ParsedLessonRow[];
  // Hàm callback cập nhật lại danh sách buổi học lên component cha mỗi khi có thay đổi
  onChange: (lessons: ParsedLessonRow[]) => void;
  // Tổng số buổi học quy định của lớp học phần dùng để đối chiếu kiểm tra hợp lệ
  totalSessions: number;
  // Tổng số tiết học quy định của lớp học phần dùng để đối chiếu tổng số tiết các buổi
  totalPeriods: number;
  // Ngày bắt đầu học kỳ (định dạng ISO YYYY-MM-DD, tùy chọn) để kiểm tra phạm vi ngày học
  semesterStartDate?: string;
  // Ngày kết thúc học kỳ (định dạng ISO YYYY-MM-DD, tùy chọn) để kiểm tra phạm vi ngày học
  semesterEndDate?: string;
  // Tiêu đề tùy chỉnh (mặc định giữ nguyên tiêu đề Mục 7 trong modal tạo 1 lớp)
  title?: string;
  // Tên file ban đầu nếu đã tải lên từ bên ngoài
  initialFileName?: string;
  // Callback thông báo khi người dùng tải lên file lịch mới trong editor
  onFileNameChange?: (fileName: string) => void;
  // Các lỗi bổ sung từ bên ngoài (ví dụ trùng lịch giảng viên với DB hoặc lớp khác)
  externalErrors?: string[];
  // Map lỗi theo từng dòng buổi học từ bên ngoài
  externalRowErrors?: Record<number, string>;
  // Cờ báo đang kiểm tra lịch trùng với máy chủ
  checkingExternal?: boolean;
}

/**
 * Component cho phép tải file lịch học (Excel/CSV), xem trước, kiểm tra hợp lệ và chỉnh sửa trực tiếp từng buổi học.
 * Cách hoạt động:
 * - Cung cấp nút tải file mẫu `.xlsx` chuẩn và nút nhập dữ liệu lịch học từ file Excel/CSV của người dùng.
 * - Sử dụng `useMemo` chạy hàm `validateScheduleLessons` để kiểm tra tức thời tổng số buổi, tổng số tiết, trùng lịch và cảnh báo ngoài học kỳ.
 * - Hiển thị bảng danh sách các buổi học cho phép người dùng thêm buổi mới, xóa buổi, sắp xếp theo trình tự thời gian hoặc sửa trực tiếp ngày học, tiết bắt đầu và số tiết.
 *
 * @author baodang96
 */
export default function ScheduleReviewEditor({
  lessons,
  onChange,
  totalSessions,
  totalPeriods,
  semesterStartDate,
  semesterEndDate,
  title = '7. File Lịch Các Buổi Học (Excel / CSV) — Xem Trước & Chỉnh Sửa Trực Tiếp',
  initialFileName = '',
  onFileNameChange,
  externalErrors = [],
  externalRowErrors = {},
  checkingExternal = false,
}: ScheduleReviewEditorProps) {
  // Tham chiếu DOM tới thẻ input chọn tệp ẩn để kích hoạt hộp thoại chọn file khi nhấn nút tải lên
  const fileInputRef = useRef<HTMLInputElement>(null);
  // State lưu tên tệp Excel/CSV lịch học vừa được người dùng tải lên thành công
  const [uploadedFileName, setUploadedFileName] = useState<string>(initialFileName);
  // State đánh dấu trạng thái đang phân tích cú pháp dữ liệu từ tệp lịch học tải lên
  const [parsing, setParsing] = useState(false);

  useEffect(() => {
    setUploadedFileName(initialFileName || '');
  }, [initialFileName]);

  // Biến ghi nhớ (memoized) kết quả kiểm tra tính hợp lệ, danh sách lỗi và cảnh báo của toàn bộ các buổi học
  const validation = useMemo(
    () => validateScheduleLessons(lessons, totalSessions, totalPeriods, semesterStartDate, semesterEndDate),
    [lessons, totalSessions, totalPeriods, semesterStartDate, semesterEndDate]
  );

  /**
   * Hàm xử lý sự kiện khi người dùng chọn tệp Excel hoặc CSV lịch học từ máy tính.
   * Cách hoạt động:
   * - Lấy tệp đầu tiên từ sự kiện `e.target.files`; nếu không có tệp thì kết thúc sớm.
   * - Bật trạng thái `parsing` và gọi hàm bất đồng bộ `parseScheduleFile(file)` để trích xuất danh sách buổi học.
   * - Nếu danh sách rỗng thì cảnh báo tệp không có dữ liệu hợp lệ; ngược lại lưu tên tệp và cập nhật dữ liệu qua `onChange`.
   * - Bắt lỗi nếu tệp sai định dạng, sau đó tắt trạng thái `parsing` và xóa giá trị input file để có thể chọn lại cùng tệp.
   *
   * @author baodang96
   */
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    // Tệp lịch học đầu tiên do người dùng chọn từ hộp thoại tải tệp
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      // Mảng các dòng buổi học đã được đọc và chuẩn hóa từ tệp Excel/CSV
      const parsed = await parseScheduleFile(file);
      if (parsed.length === 0) {
        alert('Tệp không có dữ liệu lịch học hợp lệ! Vui lòng tải file mẫu để xem đúng định dạng.');
      } else {
        setUploadedFileName(file.name);
        onFileNameChange?.(file.name);
        onChange(parsed);
      }
    } catch (err) {
      console.error('Lỗi đọc file lịch học:', err);
      alert('Không thể đọc tệp Excel/CSV lịch học. Vui lòng kiểm tra định dạng tệp!');
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /**
   * Hàm cập nhật giá trị của một trường thông tin cụ thể trên một dòng buổi học theo vị trí `index`.
   * Cách hoạt động:
   * - Tạo bản sao nông của mảng `lessons`, sao chép đối tượng tại vị trí `index` kèm trường `field` mang giá trị mới `value`.
   * - Gọi `onChange` để truyền mảng danh sách buổi học mới lên component cha.
   *
   * @author baodang96
   */
  const handleRowChange = (index: number, field: keyof ParsedLessonRow, value: string | number) => {
    // Bản sao mảng danh sách buổi học để cập nhật bất biến (immutable) mà không làm thay đổi mảng gốc
    const copy = [...lessons];
    copy[index] = { ...copy[index], [field]: value };
    onChange(copy);
  };

  /**
   * Hàm thêm một dòng buổi học mới vào cuối danh sách lịch học hiện tại.
   * Cách hoạt động:
   * - Tính số tiết mặc định dựa trên trung bình `totalPeriods / totalSessions` (giới hạn trong khoảng từ 1 đến 6 tiết).
   * - Xác định ngày học gợi ý tiếp theo: nếu đã có buổi học trước đó thì tự động cộng thêm 7 ngày (1 tuần) kể từ buổi cuối cùng; nếu chưa có thì lấy ngày bắt đầu học kỳ hoặc ngày hiện tại.
   * - Nối buổi học mới vào cuối mảng `lessons` và cập nhật qua `onChange`.
   *
   * @author baodang96
   */
  const handleAddRow = () => {
    // Số tiết mặc định cho buổi học mới được ước tính từ tổng số tiết chia cho tổng số buổi
    const defaultPeriods = Math.min(6, Math.max(1, Math.round(totalPeriods / Math.max(1, totalSessions))));
    // Ngày học dự kiến cho buổi mới (khởi tạo bằng ngày bắt đầu học kỳ hoặc ngày hôm nay)
    let nextDate = semesterStartDate || getLocalTodayISO();
    if (lessons.length > 0 && lessons[lessons.length - 1].lessonDate) {
      // Đối tượng Date dùng để tính ngày học tiếp theo cách buổi cuối cùng đúng 7 ngày
      const d = new Date(lessons[lessons.length - 1].lessonDate + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + 7);
        nextDate = formatDateISO(d);
      }
    }
    onChange([...lessons, { lessonDate: nextDate, startPeriod: 1, numPeriods: defaultPeriods }]);
  };

  /**
   * Hàm xóa một dòng buổi học khỏi danh sách dựa trên chỉ số dòng `index`.
   * Cách hoạt động:
   * - Lọc bỏ phần tử có vị trí trùng với `index` khỏi mảng `lessons` và gọi `onChange` với mảng kết quả.
   *
   * @author baodang96
   */
  const handleRemoveRow = (index: number) => {
    onChange(lessons.filter((_, i) => i !== index));
  };

  /**
   * Hàm sắp xếp lại toàn bộ các buổi học theo thứ tự ngày học và tiết bắt đầu tăng dần.
   * Cách hoạt động:
   * - Gọi hàm tiện ích `sortLessonsChronologically(lessons)` và truyền mảng đã sắp xếp vào `onChange`.
   *
   * @author baodang96
   */
  const handleSort = () => {
    onChange(sortLessonsChronologically(lessons));
  };

  return (
    <div className="space-y-3 border border-[#adc8f5] bg-[#f8fbff] rounded-2xl p-4">
      {/* Header + Template & Upload Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
            <span>📅</span>
            {title}
          </h4>
          <p className="text-[11px] text-slate-500 font-medium mt-0.5">
            Tải lên file lịch học cấu hình sẵn ({totalSessions} buổi · {totalPeriods} tiết), kiểm tra và chỉnh sửa trực tiếp trước khi lưu.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => downloadScheduleTemplate(totalSessions, totalPeriods, semesterStartDate)}
            className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 text-[11px] font-bold flex items-center gap-1 shadow-sm cursor-pointer"
          >
            ⬇ Tải File Mẫu (.xlsx)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={parsing}
            className="px-3 py-1.5 rounded-xl bg-[#0055c9] hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm cursor-pointer"
          >
            {parsing ? 'Đang đọc...' : '📤 Tải File Lịch Học'}
          </button>
        </div>
      </div>

      {/* Status & Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 text-[11px]">
        <div className="flex items-center gap-3 flex-wrap">
          {uploadedFileName && (
            <span className="font-mono font-bold text-[#0055c9] bg-[#e5eeff] px-2 py-0.5 rounded">
              📄 {uploadedFileName}
            </span>
          )}
          <span className={`font-bold ${validation.totalRows === totalSessions ? 'text-emerald-700' : 'text-rose-600'}`}>
            Số buổi: {validation.totalRows}/{totalSessions}
          </span>
          <span className={`font-bold ${validation.sumPeriods === totalPeriods ? 'text-emerald-700' : 'text-rose-600'}`}>
            Tổng tiết: {validation.sumPeriods}/{totalPeriods}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {lessons.length > 1 && (
            <button
              type="button"
              onClick={handleSort}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
              title="Sắp xếp các buổi theo ngày & tiết tăng dần"
            >
              ↕ Sắp xếp theo ngày
            </button>
          )}
          <button
            type="button"
            onClick={handleAddRow}
            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0055c9] font-bold text-[10px] border border-blue-200 cursor-pointer"
          >
            + Thêm buổi
          </button>
        </div>
      </div>

      {/* Checking external conflicts */}
      {checkingExternal && (
        <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0055c9] text-[11px] font-bold animate-pulse">
          Đang kiểm tra trùng lịch giảng viên với các lớp khác...
        </div>
      )}

      {/* Validation Errors */}
      {(validation.errors.length > 0 || externalErrors.length > 0) && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] space-y-0.5 font-semibold">
          {validation.errors.map((err, i) => (
            <div key={`val-${i}`}>❌ {err}</div>
          ))}
          {externalErrors.map((err, i) => (
            <div key={`ext-${i}`}>⛔ {err}</div>
          ))}
        </div>
      )}

      {/* Warnings */}
      {validation.warnings.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] space-y-0.5 font-medium">
          {validation.warnings.slice(0, 3).map((w, i) => (
            <div key={i}>⚠️ {w}</div>
          ))}
          {validation.warnings.length > 3 && (
            <div className="text-[10px] italic">... và {validation.warnings.length - 3} cảnh báo ngày học kỳ khác.</div>
          )}
        </div>
      )}

      {/* Editable Lessons Table */}
      {lessons.length > 0 ? (
        <div className="overflow-x-auto max-h-64 overflow-y-auto bg-white rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[#f0f4fc] text-[#022448] font-extrabold border-b border-slate-200 z-10">
              <tr>
                <th className="px-2.5 py-2 text-center w-14">Buổi</th>
                <th className="px-2.5 py-2 w-36">Ngày học</th>
                <th className="px-2.5 py-2 w-40">Tiết bắt đầu</th>
                <th className="px-2.5 py-2 w-20 text-center">Số tiết</th>
                <th className="px-2.5 py-2">Tiết KT & Khung giờ</th>
                <th className="px-2 py-2 text-center w-10">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lessons.map((row, idx) => {
                // Thông tin tiết kết thúc, khung giờ bắt đầu/kết thúc và cờ hợp lệ của buổi học tại dòng hiện tại
                const range = getLessonTimeRange(row.startPeriod, row.numPeriods);
                // Thông báo lỗi kiểm tra hợp lệ riêng của dòng buổi học tại vị trí `idx` (nếu có)
                const localRowErr = validation.rowErrors[idx];
                const extRowErr = externalRowErrors[idx];
                const rowErr = [localRowErr, extRowErr].filter(Boolean).join('; ');
                return (
                  <tr key={idx} className={rowErr ? 'bg-rose-50/60' : 'hover:bg-slate-50'}>
                    <td className="px-2.5 py-1.5 text-center font-black text-[#0055c9]">
                      Buổi {idx + 1}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="date"
                        value={row.lessonDate}
                        onChange={(e) => handleRowChange(idx, 'lessonDate', e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-[#022448] focus:outline-none focus:border-[#0055c9]"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      <select
                        value={row.startPeriod}
                        onChange={(e) => handleRowChange(idx, 'startPeriod', Number(e.target.value))}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-[#022448] focus:outline-none focus:border-[#0055c9] cursor-pointer"
                      >
                        {STUDY_PERIODS.map((p) => (
                          <option key={p.periodNumber} value={p.periodNumber}>
                            Tiết {p.periodNumber} ({p.startTime} - {p.shiftLabel})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="number"
                        min={1}
                        max={16}
                        value={row.numPeriods}
                        onChange={(e) => handleRowChange(idx, 'numPeriods', Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-center text-[#022448] focus:outline-none focus:border-[#0055c9]"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      {range.isValidRange ? (
                        <div className="flex flex-col">
                          <span className="font-bold text-emerald-700">
                            Tiết {row.startPeriod}–{range.endPeriod} ({range.startTime}–{range.endTime})
                          </span>
                          {rowErr && <span className="text-[10px] text-rose-600 font-bold">{rowErr}</span>}
                        </div>
                      ) : (
                        <span className="text-rose-600 font-bold">
                          {rowErr || `Vượt Tiết 16 (Tiết ${range.endPeriod})`}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1 text-rose-500 hover:bg-rose-100 rounded-lg cursor-pointer"
                        title="Xóa buổi này"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-5 bg-white rounded-xl border border-dashed border-slate-300 text-slate-500 text-[11px]">
          Chưa có dữ liệu buổi học. Nhấn <strong>"Tải File Mẫu (.xlsx)"</strong> để lấy mẫu chuẩn hoặc nhấn <strong>"Tải File Lịch Học"</strong> để nhập từ Excel.
        </div>
      )}
    </div>
  );
}
