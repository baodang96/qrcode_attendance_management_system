/**
 * Bộ tiện ích quản lý thời khóa biểu và khung tiết học chuẩn IUH: tra cứu ca/giờ học theo tiết,
 * tạo tệp Excel mẫu lịch học, đọc tệp Excel/CSV lịch các buổi học và kiểm tra tính hợp lệ (trùng giờ, vắt ca, tổng tiết).
 * Tác giả: baodang96
 */
import * as XLSX from 'xlsx';

// Cấu trúc thông tin chi tiết của một tiết học chuẩn trong ngày tại trường
export interface StudyPeriodInfo {
  // Số thứ tự tiết học trong ngày (từ tiết 1 đến tiết 16)
  periodNumber: number;
  // Mã ca học trong ngày ('SANG', 'CHIEU' hoặc 'TOI')
  shift: 'SANG' | 'CHIEU' | 'TOI';
  // Nhãn hiển thị tiếng Việt của ca học ('Sáng', 'Chiều', 'Tối')
  shiftLabel: string;
  // Thời điểm bắt đầu tiết học theo định dạng HH:mm
  startTime: string;
  // Thời điểm kết thúc tiết học theo định dạng HH:mm
  endTime: string;
}

// Bảng tra cứu hằng số quy định giờ bắt đầu, giờ kết thúc và ca học cho toàn bộ 16 tiết học trong ngày
export const STUDY_PERIODS: StudyPeriodInfo[] = [
  // Sáng (Tiết 1–6, tối đa 6 tiết)
  { periodNumber: 1, shift: 'SANG', shiftLabel: 'Sáng', startTime: '06:30', endTime: '07:20' },
  { periodNumber: 2, shift: 'SANG', shiftLabel: 'Sáng', startTime: '07:20', endTime: '08:10' },
  { periodNumber: 3, shift: 'SANG', shiftLabel: 'Sáng', startTime: '08:10', endTime: '09:00' },
  { periodNumber: 4, shift: 'SANG', shiftLabel: 'Sáng', startTime: '09:10', endTime: '10:00' },
  { periodNumber: 5, shift: 'SANG', shiftLabel: 'Sáng', startTime: '10:00', endTime: '10:50' },
  { periodNumber: 6, shift: 'SANG', shiftLabel: 'Sáng', startTime: '10:50', endTime: '11:40' },
  // Chiều (Tiết 7–12, tối đa 6 tiết)
  { periodNumber: 7, shift: 'CHIEU', shiftLabel: 'Chiều', startTime: '12:30', endTime: '13:20' },
  { periodNumber: 8, shift: 'CHIEU', shiftLabel: 'Chiều', startTime: '13:20', endTime: '14:10' },
  { periodNumber: 9, shift: 'CHIEU', shiftLabel: 'Chiều', startTime: '14:10', endTime: '15:00' },
  { periodNumber: 10, shift: 'CHIEU', shiftLabel: 'Chiều', startTime: '15:10', endTime: '16:00' },
  { periodNumber: 11, shift: 'CHIEU', shiftLabel: 'Chiều', startTime: '16:00', endTime: '16:50' },
  { periodNumber: 12, shift: 'CHIEU', shiftLabel: 'Chiều', startTime: '16:50', endTime: '17:40' },
  // Tối (Tiết 13–16, tối đa 4 tiết)
  { periodNumber: 13, shift: 'TOI', shiftLabel: 'Tối', startTime: '18:00', endTime: '18:50' },
  { periodNumber: 14, shift: 'TOI', shiftLabel: 'Tối', startTime: '18:50', endTime: '19:40' },
  { periodNumber: 15, shift: 'TOI', shiftLabel: 'Tối', startTime: '19:50', endTime: '20:40' },
  { periodNumber: 16, shift: 'TOI', shiftLabel: 'Tối', startTime: '20:40', endTime: '21:30' },
];

// Hằng số giới hạn dung lượng tối đa cho phép đối với tệp lịch học tải lên (5 Megabytes)
export const MAX_SCHEDULE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

// Cấu trúc một dòng lịch buổi học sau khi phân tích từ tệp tải lên hoặc chỉnh sửa trên bảng
export interface ParsedLessonRow {
  // Ngày diễn ra buổi học chuẩn hóa theo định dạng YYYY-MM-DD
  lessonDate: string; // YYYY-MM-DD
  // Tiết bắt đầu của buổi học (từ 1 đến 16)
  startPeriod: number;
  // Số lượng tiết học liên tiếp của buổi học đó
  numPeriods: number;
}

/**
 * Tra cứu thông tin chi tiết của một tiết học dựa vào số thứ tự tiết.
 * Cách hoạt động: Tìm kiếm phần tử trong danh sách hằng số `STUDY_PERIODS` có `periodNumber` khớp với tham số đầu vào;
 * trả về đối tượng `StudyPeriodInfo` tương ứng hoặc `undefined` nếu số tiết nằm ngoài khoảng 1–16.
 * @author baodang96
 */
export function getPeriodInfo(periodNumber: number): StudyPeriodInfo | undefined {
  return STUDY_PERIODS.find((p) => p.periodNumber === periodNumber);
}

/**
 * Tính toán khung thời gian và kiểm tra tính hợp lệ về ca học của một buổi học.
 * Cách hoạt động: Nhận `startPeriod` (tiết bắt đầu) và `numPeriods` (số tiết), tính tiết kết thúc `endPeriod`,
 * tra cứu thông tin tiết đầu và tiết cuối qua `getPeriodInfo`; kiểm tra đảm bảo số tiết >= 1, tiết cuối <= 16
 * và bắt buộc cả buổi học phải nằm trọn trong một ca duy nhất (không vắt ngang giữa Sáng 1–6, Chiều 7–12, Tối 13–16).
 * @author baodang96
 */
export function getLessonTimeRange(startPeriod: number, numPeriods: number): {
  endPeriod: number;
  startTime: string;
  endTime: string;
  shiftLabel: string;
  isValidRange: boolean;
  isCrossShift: boolean;
} {
  // Số thứ tự tiết kết thúc của buổi học được tính từ tiết bắt đầu và tổng số tiết
  const endPeriod = startPeriod + numPeriods - 1;
  // Thông tin chi tiết của tiết bắt đầu
  const sp = getPeriodInfo(startPeriod);
  // Thông tin chi tiết của tiết kết thúc
  const ep = getPeriodInfo(endPeriod);
  if (!sp || !ep || numPeriods < 1 || endPeriod > 16) {
    return {
      endPeriod,
      startTime: '--:--',
      endTime: '--:--',
      shiftLabel: 'Không hợp lệ',
      isValidRange: false,
      isCrossShift: false,
    };
  }
  // Cờ kiểm tra xem buổi học có bị kéo dài vắt qua hai ca học khác nhau hay không
  const isCrossShift = sp.shift !== ep.shift;
  return {
    endPeriod,
    startTime: sp.startTime,
    endTime: ep.endTime,
    shiftLabel: sp.shiftLabel,
    isValidRange: !isCrossShift,
    isCrossShift,
  };
}

/**
 * Định dạng đối tượng `Date` của JavaScript sang chuỗi ngày chuẩn ISO cục bộ `YYYY-MM-DD`.
 * Cách hoạt động: Trích xuất năm, tháng (cộng 1 và đệm 2 chữ số) cùng ngày trong tháng theo múi giờ máy trạm
 * để ghép thành chuỗi `YYYY-MM-DD`, tránh sai lệch ngày do chuyển đổi UTC như `toISOString()`.
 * @author baodang96
 */
export function formatDateISO(d: Date): string {
  // Năm đầy đủ gồm 4 chữ số theo giờ địa phương
  const yyyy = d.getFullYear();
  // Chuỗi tháng từ 01 đến 12 có đệm số 0 ở đầu
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  // Chuỗi ngày trong tháng từ 01 đến 31 có đệm số 0 ở đầu
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Lấy chuỗi ngày hôm nay theo múi giờ địa phương dưới định dạng chuẩn `YYYY-MM-DD`.
 * Cách hoạt động: Khởi tạo đối tượng `new Date()` tại thời điểm hiện tại và chuyển qua hàm `formatDateISO`.
 * @author baodang96
 */
export function getLocalTodayISO(): string {
  return formatDateISO(new Date());
}

/**
 * Tạo và tải xuống tệp Excel (`.xlsx`) mẫu lịch các buổi học dựa trên tổng số buổi và tổng số tiết của lớp.
 * Cách hoạt động: Nhận `totalSessions`, `totalPeriods` và ngày bắt đầu học kỳ `semesterStartDate` (tùy chọn),
 * chia đều số tiết cho từng buổi (phần dư được phân bổ thêm mỗi buổi 1 tiết cho các buổi đầu), xếp lịch cách nhau
 * mỗi tuần 7 ngày tính từ ngày mốc, sau đó dùng thư viện SheetJS (`XLSX`) tạo bảng tính `LichBuoiHoc` và tải tệp về máy.
 * @author baodang96
 */
export function downloadScheduleTemplate(
  totalSessions: number = 10,
  totalPeriods: number = 30,
  semesterStartDate?: string
) {
  // Số lượng buổi học hợp lệ tối thiểu từ 1 buổi trở lên
  const sessionsCount = Math.max(1, totalSessions || 10);
  // Tổng số tiết học hợp lệ đảm bảo ít nhất mỗi buổi có 1 tiết
  const periodsCount = Math.max(sessionsCount, totalPeriods || sessionsCount * 3);
  // Số tiết cơ bản được chia đều cho mỗi buổi học
  const basePeriods = Math.floor(periodsCount / sessionsCount);
  // Số tiết dư còn lại sau phép chia nguyên để cộng dồn vào các buổi học đầu tiên
  let remainder = periodsCount % sessionsCount;

  // Ngày mốc bắt đầu xếp lịch mẫu (ưu tiên ngày bắt đầu học kỳ, nếu không có thì lấy ngày mai)
  const baseDate = semesterStartDate ? new Date(semesterStartDate + 'T00:00:00') : new Date();
  if (isNaN(baseDate.getTime())) {
    baseDate.setTime(Date.now());
  }
  if (!semesterStartDate) {
    baseDate.setDate(baseDate.getDate() + 1);
  }

  // Mảng chứa dữ liệu các dòng buổi học sẽ được ghi vào trang tính Excel mẫu
  const rows: Array<Record<string, string | number>> = [];
  // Vòng lặp tạo dữ liệu cho từng buổi học theo chu kỳ hàng tuần (biến đếm i chạy từ 0 đến sessionsCount - 1)
  for (let i = 0; i < sessionsCount; i++) {
    // Số tiết học của buổi thứ i+1 (cộng thêm 1 tiết nếu phần dư remainder vẫn còn)
    const numPeriods = basePeriods + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    // Đối tượng ngày diễn ra buổi học thứ i+1 (cách ngày mốc i tuần)
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i * 7);
    // Tiết bắt đầu mặc định cho lịch mẫu (tiết 1 ca sáng)
    const startPeriod = 1;
    // Tiết kết thúc tham khảo trong phạm vi ca sáng (tối đa tiết 6)
    const endPeriod = Math.min(6, startPeriod + numPeriods - 1);
    // Đối tượng chứa khung giờ bắt đầu - kết thúc tương ứng với tiết bắt đầu và số tiết
    const range = getLessonTimeRange(startPeriod, numPeriods);

    rows.push({
      'Buổi': i + 1,
      'Ngày học': formatDateISO(d),
      'Tiết bắt đầu': startPeriod,
      'Số tiết học': numPeriods,
      'Tiết kết thúc (tham khảo)': endPeriod,
      'Khung giờ (tham khảo)': `${range.startTime} - ${range.endTime}`,
    });
  }

  // Trang tính (Worksheet) được chuyển đổi từ mảng dữ liệu JSON các buổi học
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 8 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 24 },
    { wch: 22 },
  ];
  // Sổ làm việc Excel (Workbook) mới dùng để đóng gói trang tính lịch học
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'LichBuoiHoc');
  XLSX.writeFile(workbook, `mau_lich_hoc_${sessionsCount}buoi_${periodsCount}tiet.xlsx`);
}

/**
 * Kiểm tra bộ ba năm, tháng, ngày có tạo thành một ngày dương lịch thực sự tồn tại hay không.
 * Cách hoạt động: Giới hạn năm trong khoảng 2000–2100, tháng 1–12, ngày 1–31, sau đó khởi tạo `new Date(y, m - 1, d)`
 * và đối chiếu ngược lại năm/tháng/ngày để loại trừ các ngày không hợp lệ như 30/02 hay 31/04.
 * @author baodang96
 */
function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  // Đối tượng Date dùng để kiểm chứng tính hợp lệ thực tế của ngày dương lịch (không bị tràn sang tháng kế tiếp)
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() + 1 === m && dt.getDate() === d;
}

/**
 * Chuẩn hóa giá trị ô ngày học đọc từ Excel/CSV (số serial Excel hoặc chuỗi nhiều định dạng) về chuẩn `YYYY-MM-DD`.
 * Cách hoạt động: Kiểm tra nếu `raw` là số serial ngày của Excel thì giải mã bằng `XLSX.SSF.parse_date_code`;
 * nếu là chuỗi thì nhận diện các mẫu `YYYY-MM-DD`, `DD/MM/YYYY` hoặc `DD-MM-YYYY`, xác thực ngày dương lịch qua
 * `isValidCalendarDate` rồi trả về chuỗi `YYYY-MM-DD` (trả về chuỗi rỗng `''` nếu dữ liệu trống hoặc sai định dạng).
 * @author baodang96
 */
function normalizeDateValue(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'number') {
    // Kết quả giải mã mã số ngày serial nội bộ của Excel thành đối tượng chứa năm (y), tháng (m), ngày (d)
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
    return '';
  }
  // Chuỗi văn bản ngày tháng sau khi ép kiểu và cắt bỏ khoảng trắng hai đầu
  const str = String(raw).trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) {
    // Tách năm (y), tháng (m), ngày (d) từ chuỗi định dạng YYYY-M-D
    const [y, m, d] = str.split('-').map(Number);
    if (!isValidCalendarDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    // Tách ngày (d), tháng (m), năm (y) từ chuỗi định dạng D/M/YYYY
    const [d, m, y] = str.split('/').map(Number);
    if (!isValidCalendarDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(str)) {
    // Tách ngày (d), tháng (m), năm (y) từ chuỗi định dạng D-M-YYYY
    const [d, m, y] = str.split('-').map(Number);
    if (!isValidCalendarDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return '';
}

/**
 * Đọc và phân tích tệp Excel (`.xlsx`, `.xls`) hoặc CSV chứa lịch các buổi học thành danh sách `ParsedLessonRow[]`.
 * Cách hoạt động: Kiểm tra dung lượng tệp không vượt quá 5MB, đọc `ArrayBuffer` bằng `XLSX.read`, lấy trang tính đầu tiên
 * chuyển thành mảng 2 chiều, tự động nhận diện cột Ngày học, Tiết bắt đầu và Số tiết qua dòng tiêu đề đầu tiên,
 * sau đó chuẩn hóa từng dòng dữ liệu không rỗng và trả về danh sách đã sắp xếp tăng dần theo thời gian.
 * @author baodang96
 */
export async function parseScheduleFile(file: File): Promise<ParsedLessonRow[]> {
  if (file.size > MAX_SCHEDULE_FILE_SIZE_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn cho phép (tối đa 5MB).');
  }
  // Bộ đệm nhị phân ArrayBuffer đọc toàn bộ nội dung tệp người dùng tải lên
  const buffer = await file.arrayBuffer();
  // Đối tượng Workbook Excel được giải mã từ bộ đệm nhị phân
  const workbook = XLSX.read(buffer, { type: 'array' });
  // Tên của trang tính (Sheet) đầu tiên bên trong tệp Excel
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  // Đối tượng trang tính đầu tiên chứa bảng dữ liệu lịch học
  const sheet = workbook.Sheets[firstSheetName];
  // Mảng hai chiều chứa toàn bộ các dòng và ô thô đọc từ trang tính
  const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (rawRows.length <= 1) return [];

  // Mảng các chuỗi tiêu đề cột ở dòng đầu tiên đã được chuẩn hóa về chữ thường để tìm vị trí cột
  const headerRow = rawRows[0].map((cell) => String(cell ?? '').trim().toLowerCase());

  // Chỉ số cột chứa Ngày học được tự động dò tìm từ tiêu đề
  let dateIdx = headerRow.findIndex(
    (h) => h.includes('ngày') || h.includes('ngay') || h.includes('date')
  );
  // Chỉ số cột chứa Tiết bắt đầu được tự động dò tìm từ tiêu đề
  let startPeriodIdx = headerRow.findIndex(
    (h) => h.includes('tiết bắt đầu') || h.includes('tiet bat dau') || h.includes('start') || h.includes('bắt đầu')
  );
  // Chỉ số cột chứa Số tiết học được tự động dò tìm từ tiêu đề
  let numPeriodsIdx = headerRow.findIndex(
    (h) => h.includes('số tiết') || h.includes('so tiet') || h.includes('num') || h.includes('periods')
  );

  if (dateIdx === -1) dateIdx = 1;
  if (startPeriodIdx === -1) startPeriodIdx = 2;
  if (numPeriodsIdx === -1) numPeriodsIdx = 3;

  // Mảng lưu danh sách các dòng buổi học sau khi bóc tách từ tệp
  const lessons: ParsedLessonRow[] = [];
  // Duyệt qua từng dòng dữ liệu kể từ sau dòng tiêu đề (biến i là chỉ số dòng hiện tại)
  for (let i = 1; i < rawRows.length; i++) {
    // Mảng các ô dữ liệu của dòng thứ i
    const row = rawRows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    // Chuỗi ngày học đã được chuẩn hóa về định dạng YYYY-MM-DD
    const lessonDate = normalizeDateValue(row[dateIdx]);
    // Chuỗi thô giá trị tiết bắt đầu đọc từ ô tương ứng
    const startRaw = String(row[startPeriodIdx] ?? '').trim();
    // Chuỗi thô giá trị số tiết học đọc từ ô tương ứng
    const numRaw = String(row[numPeriodsIdx] ?? '').trim();
    // Giá trị số nguyên của tiết bắt đầu (bằng 0 nếu ô không phải số nguyên dương hợp lệ)
    const startPeriod = /^\d+$/.test(startRaw) ? parseInt(startRaw, 10) : 0;
    // Giá trị số nguyên của số tiết học (bằng 0 nếu ô không phải số nguyên dương hợp lệ)
    const numPeriods = /^\d+$/.test(numRaw) ? parseInt(numRaw, 10) : 0;

    lessons.push({
      lessonDate,
      startPeriod,
      numPeriods,
    });
  }

  return sortLessonsChronologically(lessons);
}

/**
 * Sắp xếp danh sách các buổi học theo trình tự thời gian tăng dần (ngày học trước, tiết bắt đầu sau).
 * Cách hoạt động: Tạo bản sao mảng `lessons`, so sánh chuỗi `lessonDate` theo chuẩn ISO `YYYY-MM-DD`
 * (đẩy các dòng thiếu ngày xuống cuối bằng giá trị `'9999-99-99'`), nếu cùng ngày thì xếp tăng dần theo `startPeriod`.
 * @author baodang96
 */
export function sortLessonsChronologically(lessons: ParsedLessonRow[]): ParsedLessonRow[] {
  return [...lessons].sort((a, b) => {
    // Kết quả so sánh thứ tự từ điển giữa hai ngày học theo chuẩn YYYY-MM-DD
    const dateCmp = (a.lessonDate || '9999-99-99').localeCompare(b.lessonDate || '9999-99-99');
    if (dateCmp !== 0) return dateCmp;
    return (a.startPeriod || 0) - (b.startPeriod || 0);
  });
}

// Cấu trúc kết quả kiểm tra tính hợp lệ tổng thể và chi tiết từng dòng của bảng lịch các buổi học
export interface ScheduleValidationResult {
  // Cờ xác nhận toàn bộ lịch học hoàn toàn hợp lệ (không có lỗi chung và không có lỗi dòng)
  isValid: boolean;
  // Danh sách các thông báo lỗi tổng quát ngăn cản việc lưu lịch học
  errors: string[];
  // Danh sách các cảnh báo mềm (ví dụ: ngày học nằm ngoài khoảng ngày học kỳ)
  warnings: string[];
  // Bản đồ ánh xạ từ chỉ số dòng (0-based) sang chuỗi mô tả lỗi cụ thể của dòng đó
  rowErrors: Record<number, string>;
  // Tổng số dòng buổi học hiện có trong bảng
  totalRows: number;
  // Tổng số tiết học cộng dồn của tất cả các buổi học hợp lệ trong bảng
  sumPeriods: number;
}

/**
 * Kiểm tra toàn diện tính hợp lệ của danh sách lịch các buổi học so với quy định đào tạo của lớp học phần.
 * Cách hoạt động: Đối chiếu tổng số buổi với `expectedSessions`, kiểm tra từng dòng về định dạng ngày, cảnh báo nếu
 * nằm ngoài khoảng `semesterStartDate`–`semesterEndDate`, kiểm tra tiết bắt đầu (1–16), số tiết (>= 1), không vượt quá
 * tiết 16 và không vắt qua 2 ca học, đối chiếu tổng số tiết cộng dồn với `expectedPeriods`, đồng thời quét cặp đôi
 * các buổi cùng ngày để phát hiện trùng lặp khung tiết; trả về đối tượng `ScheduleValidationResult`.
 * @author baodang96
 */
export function validateScheduleLessons(
  lessons: ParsedLessonRow[],
  expectedSessions: number,
  expectedPeriods: number,
  semesterStartDate?: string,
  semesterEndDate?: string
): ScheduleValidationResult {
  // Mảng chứa các thông báo lỗi mức toàn bảng lịch học
  const errors: string[] = [];
  // Mảng chứa các thông báo cảnh báo nhắc nhở người dùng
  const warnings: string[] = [];
  // Đối tượng lưu thông báo lỗi chi tiết gắn với từng chỉ số dòng buổi học
  const rowErrors: Record<number, string> = {};

  if (lessons.length === 0) {
    errors.push('Vui lòng tải lên file lịch các buổi học hoặc thêm buổi học vào bảng.');
  } else if (lessons.length !== expectedSessions) {
    errors.push(`Số buổi học hiện có (${lessons.length} buổi) chưa khớp với Tổng số buổi của lớp (${expectedSessions} buổi).`);
  }

  // Biến cộng dồn tổng số tiết học của tất cả các buổi trong danh sách
  let sumPeriods = 0;
  lessons.forEach((l, idx) => {
    // Mảng tạm gom các lỗi phát sinh riêng tại dòng buổi học thứ idx
    const rowErrs: string[] = [];
    if (!l.lessonDate) {
      rowErrs.push('Ngày học trống hoặc không hợp lệ');
    } else {
      if (semesterStartDate && l.lessonDate < semesterStartDate) {
        warnings.push(`Buổi ${idx + 1} (${l.lessonDate}) sớm hơn ngày bắt đầu học kỳ (${semesterStartDate}).`);
      }
      if (semesterEndDate && l.lessonDate > semesterEndDate) {
        warnings.push(`Buổi ${idx + 1} (${l.lessonDate}) muộn hơn ngày kết thúc học kỳ (${semesterEndDate}).`);
      }
    }
    if (!Number.isInteger(l.startPeriod) || l.startPeriod < 1 || l.startPeriod > 16) {
      rowErrs.push('Tiết bắt đầu phải từ 1–16');
    }
    if (!Number.isInteger(l.numPeriods) || l.numPeriods < 1) {
      rowErrs.push('Số tiết phải ≥ 1');
    } else {
      sumPeriods += l.numPeriods;
      // Thông tin khung giờ và trạng thái vắt ca của buổi học hiện tại
      const range = getLessonTimeRange(l.startPeriod, l.numPeriods);
      if (range.endPeriod > 16) {
        rowErrs.push(`Tiết kết thúc (${range.endPeriod}) vượt quá Tiết 16`);
      } else if (range.isCrossShift) {
        rowErrs.push(`Tiết ${l.startPeriod}–${range.endPeriod} vắt qua 2 ca (chỉ được trong 1 ca: Sáng 1–6, Chiều 7–12, Tối 13–16)`);
      }
    }
    if (rowErrs.length > 0) {
      rowErrors[idx] = rowErrs.join('; ');
    }
  });

  if (lessons.length > 0 && sumPeriods !== expectedPeriods) {
    errors.push(`Tổng số tiết trong bảng (${sumPeriods} tiết) chưa khớp với Tổng số tiết của lớp (${expectedPeriods} tiết).`);
  }

  // Check overlapping lessons on the same date - Duyệt từng cặp buổi học (chỉ số i và j) để kiểm tra trùng khung tiết trong cùng một ngày
  for (let i = 0; i < lessons.length; i++) {
    for (let j = i + 1; j < lessons.length; j++) {
      // Buổi học thứ nhất trong cặp đang đem ra đối chiếu
      const a = lessons[i];
      // Buổi học thứ hai trong cặp đang đem ra đối chiếu
      const b = lessons[j];
      if (!a.lessonDate || !b.lessonDate || a.lessonDate !== b.lessonDate) continue;
      if (a.startPeriod < 1 || a.numPeriods < 1 || b.startPeriod < 1 || b.numPeriods < 1) continue;
      // Tiết kết thúc của buổi học a
      const aEnd = a.startPeriod + a.numPeriods - 1;
      // Tiết kết thúc của buổi học b
      const bEnd = b.startPeriod + b.numPeriods - 1;
      if (a.startPeriod <= bEnd && b.startPeriod <= aEnd) {
        // Chuỗi thông báo lỗi mô tả chi tiết hai buổi học bị giao cắt khung tiết trong cùng ngày
        const msg = `Trùng khung giờ ngày ${a.lessonDate} giữa Buổi ${i + 1} (Tiết ${a.startPeriod}-${aEnd}) và Buổi ${j + 1} (Tiết ${b.startPeriod}-${bEnd}).`;
        errors.push(msg);
        rowErrors[i] = rowErrors[i] ? `${rowErrors[i]}; Trùng giờ với Buổi ${j + 1}` : `Trùng giờ với Buổi ${j + 1}`;
        rowErrors[j] = rowErrors[j] ? `${rowErrors[j]}; Trùng giờ với Buổi ${i + 1}` : `Trùng giờ với Buổi ${i + 1}`;
      }
    }
  }

  if (Object.keys(rowErrors).length > 0 && errors.length === 0) {
    errors.push('Có dòng lịch buổi học chưa hợp lệ, vui lòng kiểm tra lại các dòng được đánh dấu đỏ.');
  }

  return {
    isValid: errors.length === 0 && Object.keys(rowErrors).length === 0,
    errors,
    warnings,
    rowErrors,
    totalRows: lessons.length,
    sumPeriods,
  };
}
