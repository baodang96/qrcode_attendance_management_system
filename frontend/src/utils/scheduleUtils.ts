import * as XLSX from 'xlsx';

export interface StudyPeriodInfo {
  periodNumber: number;
  shift: 'SANG' | 'CHIEU' | 'TOI';
  shiftLabel: string;
  startTime: string;
  endTime: string;
}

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

export const MAX_SCHEDULE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export interface ParsedLessonRow {
  lessonDate: string; // YYYY-MM-DD
  startPeriod: number;
  numPeriods: number;
}

export function getPeriodInfo(periodNumber: number): StudyPeriodInfo | undefined {
  return STUDY_PERIODS.find((p) => p.periodNumber === periodNumber);
}

/**
 * Kiểm tra khung tiết của 1 buổi học:
 * - Bắt buộc nằm gọn trong 1 ca duy nhất (Sáng 1-6: tối đa 6 tiết, Chiều 7-12: tối đa 6 tiết, Tối 13-16: tối đa 4 tiết).
 */
export function getLessonTimeRange(startPeriod: number, numPeriods: number): {
  endPeriod: number;
  startTime: string;
  endTime: string;
  shiftLabel: string;
  isValidRange: boolean;
  isCrossShift: boolean;
} {
  const endPeriod = startPeriod + numPeriods - 1;
  const sp = getPeriodInfo(startPeriod);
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

export function formatDateISO(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getLocalTodayISO(): string {
  return formatDateISO(new Date());
}

/**
 * Tải file mẫu Excel (.xlsx) lịch các buổi học dựa trên Tổng số buổi và Tổng số tiết.
 */
export function downloadScheduleTemplate(
  totalSessions: number = 10,
  totalPeriods: number = 30,
  semesterStartDate?: string
) {
  const sessionsCount = Math.max(1, totalSessions || 10);
  const periodsCount = Math.max(sessionsCount, totalPeriods || sessionsCount * 3);
  const basePeriods = Math.floor(periodsCount / sessionsCount);
  let remainder = periodsCount % sessionsCount;

  const baseDate = semesterStartDate ? new Date(semesterStartDate + 'T00:00:00') : new Date();
  if (isNaN(baseDate.getTime())) {
    baseDate.setTime(Date.now());
  }
  if (!semesterStartDate) {
    baseDate.setDate(baseDate.getDate() + 1);
  }

  const rows: Array<Record<string, string | number>> = [];
  for (let i = 0; i < sessionsCount; i++) {
    const numPeriods = basePeriods + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i * 7);
    const startPeriod = 1;
    const endPeriod = Math.min(6, startPeriod + numPeriods - 1);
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

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 8 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 24 },
    { wch: 22 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'LichBuoiHoc');
  XLSX.writeFile(workbook, `mau_lich_hoc_${sessionsCount}buoi_${periodsCount}tiet.xlsx`);
}

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() + 1 === m && dt.getDate() === d;
}

function normalizeDateValue(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'number') {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
    return '';
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    if (!isValidCalendarDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/').map(Number);
    if (!isValidCalendarDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(str)) {
    const [d, m, y] = str.split('-').map(Number);
    if (!isValidCalendarDate(y, m, d)) return '';
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return '';
}

/**
 * Đọc file Excel (.xlsx, .xls) hoặc CSV lịch các buổi học.
 */
export async function parseScheduleFile(file: File): Promise<ParsedLessonRow[]> {
  if (file.size > MAX_SCHEDULE_FILE_SIZE_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn cho phép (tối đa 5MB).');
  }
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (rawRows.length <= 1) return [];

  const headerRow = rawRows[0].map((cell) => String(cell ?? '').trim().toLowerCase());

  let dateIdx = headerRow.findIndex(
    (h) => h.includes('ngày') || h.includes('ngay') || h.includes('date')
  );
  let startPeriodIdx = headerRow.findIndex(
    (h) => h.includes('tiết bắt đầu') || h.includes('tiet bat dau') || h.includes('start') || h.includes('bắt đầu')
  );
  let numPeriodsIdx = headerRow.findIndex(
    (h) => h.includes('số tiết') || h.includes('so tiet') || h.includes('num') || h.includes('periods')
  );

  if (dateIdx === -1) dateIdx = 1;
  if (startPeriodIdx === -1) startPeriodIdx = 2;
  if (numPeriodsIdx === -1) numPeriodsIdx = 3;

  const lessons: ParsedLessonRow[] = [];
  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const lessonDate = normalizeDateValue(row[dateIdx]);
    const startRaw = String(row[startPeriodIdx] ?? '').trim();
    const numRaw = String(row[numPeriodsIdx] ?? '').trim();
    const startPeriod = /^\d+$/.test(startRaw) ? parseInt(startRaw, 10) : 0;
    const numPeriods = /^\d+$/.test(numRaw) ? parseInt(numRaw, 10) : 0;

    lessons.push({
      lessonDate,
      startPeriod,
      numPeriods,
    });
  }

  return sortLessonsChronologically(lessons);
}

export function sortLessonsChronologically(lessons: ParsedLessonRow[]): ParsedLessonRow[] {
  return [...lessons].sort((a, b) => {
    const dateCmp = (a.lessonDate || '9999-99-99').localeCompare(b.lessonDate || '9999-99-99');
    if (dateCmp !== 0) return dateCmp;
    return (a.startPeriod || 0) - (b.startPeriod || 0);
  });
}

export interface ScheduleValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  rowErrors: Record<number, string>;
  totalRows: number;
  sumPeriods: number;
}

export function validateScheduleLessons(
  lessons: ParsedLessonRow[],
  expectedSessions: number,
  expectedPeriods: number,
  semesterStartDate?: string,
  semesterEndDate?: string
): ScheduleValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rowErrors: Record<number, string> = {};

  if (lessons.length === 0) {
    errors.push('Vui lòng tải lên file lịch các buổi học hoặc thêm buổi học vào bảng.');
  } else if (lessons.length !== expectedSessions) {
    errors.push(`Số buổi học hiện có (${lessons.length} buổi) chưa khớp với Tổng số buổi của lớp (${expectedSessions} buổi).`);
  }

  let sumPeriods = 0;
  lessons.forEach((l, idx) => {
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

  // Check overlapping lessons on the same date
  for (let i = 0; i < lessons.length; i++) {
    for (let j = i + 1; j < lessons.length; j++) {
      const a = lessons[i];
      const b = lessons[j];
      if (!a.lessonDate || !b.lessonDate || a.lessonDate !== b.lessonDate) continue;
      if (a.startPeriod < 1 || a.numPeriods < 1 || b.startPeriod < 1 || b.numPeriods < 1) continue;
      const aEnd = a.startPeriod + a.numPeriods - 1;
      const bEnd = b.startPeriod + b.numPeriods - 1;
      if (a.startPeriod <= bEnd && b.startPeriod <= aEnd) {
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
