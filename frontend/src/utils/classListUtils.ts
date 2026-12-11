/**
 * Bộ tiện ích đọc, tạo file mẫu và kiểm tra hợp lệ cho danh sách lớp học phần nhập hàng loạt.
 */
import * as XLSX from 'xlsx';
import {
  ClassGroupDto,
  SemesterDto,
  StudentScheduleConflictDto,
  SubjectDto,
} from '../services/classService';
import { ParsedStudent } from './fileUtils';
import {
  ParsedLessonRow,
  ScheduleValidationResult,
  getLocalTodayISO,
  validateScheduleLessons,
} from './scheduleUtils';

export const MAX_BULK_CLASSES = 200;
export const MAX_CLASS_LIST_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export interface DraftClassRow {
  key: string;
  subjectCode: string;
  subjectId: string;
  name: string;
  lecturerEmail: string;
  lecturerId: string;
  totalSessions: number;
  totalPeriods: number;
  lessons: ParsedLessonRow[];
  scheduleFileName?: string;
  students: ParsedStudent[];
  studentsFileName?: string;
  nonExistentStudentCount?: number;
  checkingStudentExistence?: boolean;
  studentExistenceError?: string;
  lecturerScheduleConflicts?: string[];
  lecturerScheduleRowErrors?: Record<number, string>;
  checkingLecturerConflicts?: boolean;
  lecturerConflictCheckError?: string;
  studentScheduleConflicts?: Record<number, StudentScheduleConflictDto>;
  checkingStudentScheduleConflicts?: boolean;
  studentScheduleConflictError?: string;
  serverError?: string;
}

export interface StudentListValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  duplicateIndices: number[];
  invalidEmailIndices: number[];
}

export interface ClassListValidationResult {
  isAllValid: boolean;
  globalErrors: string[];
  rowErrors: Record<number, string[]>;
  duplicateNameErrors: Record<number, string>;
  scheduleValidations: Record<number, ScheduleValidationResult>;
  studentValidations: Record<number, StudentListValidationResult>;
  validScheduleCount: number;
  errorRowCount: number;
}

const EMAIL_REGEX = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

let rowKeyCounter = 0;

export function createDraftRowKey(): string {
  rowKeyCounter += 1;
  return `draft-class-${Date.now()}-${rowKeyCounter}`;
}

/**
 * Tạo và tải file Excel mẫu danh sách lớp học (6 cột: STT, Mã môn học, Tên lớp học phần, Email giảng viên, Tổng số buổi, Tổng số tiết).
 */
export function downloadClassListTemplate(
  subjects: SubjectDto[] = [],
  lecturers: Array<{ id: string; name: string; email: string }> = []
) {
  const sampleSub1 = subjects[0]?.code || 'CS205';
  const sampleSub2 = subjects[1]?.code || sampleSub1;
  const sampleLec1 = lecturers[0]?.email || 'lecturer@attendance.com';
  const sampleLec2 = lecturers[1]?.email || sampleLec1;

  const rows = [
    {
      'STT': 1,
      'Mã môn học': sampleSub1,
      'Tên lớp học phần': 'DHKTPM18A - Nhóm 1',
      'Email giảng viên': sampleLec1,
      'Tổng số buổi': 15,
      'Tổng số tiết': 45,
    },
    {
      'STT': 2,
      'Mã môn học': sampleSub2,
      'Tên lớp học phần': 'DHKTPM18B - Nhóm 2',
      'Email giảng viên': sampleLec2,
      'Tổng số buổi': 15,
      'Tổng số tiết': 45,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 28 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'DanhSachLopHoc');
  XLSX.writeFile(workbook, 'mau_danh_sach_lop_hoc.xlsx');
}

/**
 * Đọc và phân tích file Excel (.xlsx, .xls) hoặc CSV danh sách lớp học thành mảng `DraftClassRow[]`,
 * tự động đối chiếu mã môn học và email giảng viên với danh mục hiện có của hệ thống.
 */
export async function parseClassListFile(
  file: File,
  subjects: SubjectDto[],
  lecturers: Array<{ id: string; name: string; email: string }>
): Promise<DraftClassRow[]> {
  if (file.size > MAX_CLASS_LIST_FILE_SIZE_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn cho phép (tối đa 5MB).');
  }
  const workbook = file.name.toLowerCase().endsWith('.csv')
    ? XLSX.read(await file.text(), { type: 'string' })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (rawRows.length <= 1) return [];

  const headerRow = rawRows[0].map((c) => String(c ?? '').replace(/^\uFEFF/, '').trim().toLowerCase());

  let subjectCodeIdx = headerRow.findIndex(
    (h) => h.includes('mã môn') || h.includes('ma mon') || h.includes('subject code') || h === 'subject'
  );
  let classNameIdx = headerRow.findIndex(
    (h) => h.includes('tên lớp') || h.includes('ten lop') || h.includes('lớp học phần') || h.includes('class name') || h === 'name'
  );
  let lecturerEmailIdx = headerRow.findIndex(
    (h) => h.includes('email') || h.includes('giảng viên') || h.includes('giang vien') || h.includes('lecturer')
  );
  let totalSessionsIdx = headerRow.findIndex(
    (h) => h.includes('số buổi') || h.includes('so buoi') || h.includes('total sessions') || h === 'sessions'
  );
  let totalPeriodsIdx = headerRow.findIndex(
    (h) => h.includes('số tiết') || h.includes('so tiet') || h.includes('total periods') || h === 'periods'
  );

  if (subjectCodeIdx === -1) subjectCodeIdx = 1;
  if (classNameIdx === -1) classNameIdx = 2;
  if (lecturerEmailIdx === -1) lecturerEmailIdx = 3;
  if (totalSessionsIdx === -1) totalSessionsIdx = 4;
  if (totalPeriodsIdx === -1) totalPeriodsIdx = 5;

  const subjectByCode = new Map<string, SubjectDto>();
  subjects.forEach((s) => {
    if (s.code) subjectByCode.set(s.code.trim().toLowerCase(), s);
  });

  const lecturerByEmail = new Map<string, { id: string; name: string; email: string }>();
  lecturers.forEach((l) => {
    if (l.email) lecturerByEmail.set(l.email.trim().toLowerCase(), l);
  });

  const parsedRows: DraftClassRow[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const subjectCode = String(row[subjectCodeIdx] ?? '').trim();
    const name = String(row[classNameIdx] ?? '').trim();
    const lecturerEmail = String(row[lecturerEmailIdx] ?? '').trim();
    const sessionsRaw = String(row[totalSessionsIdx] ?? '').trim();
    const periodsRaw = String(row[totalPeriodsIdx] ?? '').trim();

    const matchedSubject = subjectCode ? subjectByCode.get(subjectCode.toLowerCase()) : undefined;
    const matchedLecturer = lecturerEmail ? lecturerByEmail.get(lecturerEmail.toLowerCase()) : undefined;

    const totalSessions = sessionsRaw === '' ? 15 : (/^\d+$/.test(sessionsRaw) ? parseInt(sessionsRaw, 10) : 0);
    const totalPeriods = periodsRaw === ''
      ? (totalSessions > 0 ? totalSessions * 3 : 0)
      : (/^\d+$/.test(periodsRaw) ? parseInt(periodsRaw, 10) : 0);

    parsedRows.push({
      key: createDraftRowKey(),
      subjectCode,
      subjectId: matchedSubject ? String(matchedSubject.id) : '',
      name,
      lecturerEmail,
      lecturerId: matchedLecturer ? String(matchedLecturer.id) : '',
      totalSessions,
      totalPeriods,
      lessons: [],
      students: [],
    });
  }

  return parsedRows;
}

/**
 * Kiểm tra tính hợp lệ của danh sách sinh viên đính kèm cho một lớp học (email hợp lệ, trùng MSSV/email trong file).
 */
export function validateStudentsForRow(students: ParsedStudent[]): StudentListValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const duplicateIndices: number[] = [];
  const invalidEmailIndices: number[] = [];

  const seenEmails = new Map<string, number>();
  const seenCodes = new Map<string, number>();

  students.forEach((s, idx) => {
    const email = (s.email || '').trim().toLowerCase();
    const code = (s.studentId || '').trim().toLowerCase();

    if (!email || !EMAIL_REGEX.test(email)) {
      invalidEmailIndices.push(idx);
    } else if (seenEmails.has(email)) {
      duplicateIndices.push(idx);
      warnings.push(`Dòng ${idx + 1}: Trùng email "${s.email}" với dòng ${seenEmails.get(email)! + 1}.`);
    } else {
      seenEmails.set(email, idx);
    }

    if (code) {
      if (seenCodes.has(code)) {
        if (!duplicateIndices.includes(idx)) duplicateIndices.push(idx);
        warnings.push(`Dòng ${idx + 1}: Trùng MSSV "${s.studentId}" với dòng ${seenCodes.get(code)! + 1}.`);
      } else {
        seenCodes.set(code, idx);
      }
    }
  });

  if (invalidEmailIndices.length > 0) {
    errors.push(`Có ${invalidEmailIndices.length} sinh viên có email trống hoặc sai định dạng.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    duplicateIndices,
    invalidEmailIndices,
  };
}

/**
 * Kiểm tra toàn diện danh sách các lớp học trước khi gửi khởi tạo hàng loạt lên máy chủ.
 */
export function validateClassRows(
  rows: DraftClassRow[],
  options: {
    subjects: SubjectDto[];
    lecturers: Array<{ id: string; name: string; email: string }>;
    semester?: SemesterDto;
    existingClasses?: ClassGroupDto[];
  }
): ClassListValidationResult {
  const { subjects, lecturers, semester, existingClasses = [] } = options;
  const rowErrors: Record<number, string[]> = {};
  const duplicateNameErrors: Record<number, string> = {};
  const scheduleValidations: Record<number, ScheduleValidationResult> = {};
  const studentValidations: Record<number, StudentListValidationResult> = {};

  const globalErrors: string[] = [];
  if (rows.length > MAX_BULK_CLASSES) {
    globalErrors.push(`Chỉ cho phép tạo tối đa ${MAX_BULK_CLASSES} lớp học trong một lần (hiện có ${rows.length} lớp).`);
  }

  const todayStr = getLocalTodayISO();
  const isSemesterEnded = Boolean(semester?.endDate && semester.endDate < todayStr);

  const subjectById = new Map(subjects.map((s) => [String(s.id), s]));
  const lecturerIds = new Set(lecturers.map((l) => String(l.id)));
  const batchKeyIndex = new Map<string, number>();

  const existingSemesterCourseKeys = new Set<string>();
  if (semester && existingClasses.length > 0) {
    const semNameNorm = semester.name.trim().toLowerCase();
    existingClasses.forEach((cg) => {
      const sameSemester =
        cg.semesterId != null
          ? String(cg.semesterId) === String(semester.id)
          : (cg.semesterName || cg.semester || '').trim().toLowerCase() === semNameNorm;
      if (sameSemester && cg.subjectCode && cg.name) {
        existingSemesterCourseKeys.add(
          `${cg.subjectCode.trim().toLowerCase()}|${cg.name.trim().toLowerCase()}`
        );
      }
    });
  }

  let validScheduleCount = 0;

  rows.forEach((row, idx) => {
    const errs: string[] = [];
    const selectedSubj = row.subjectId ? subjectById.get(String(row.subjectId)) : undefined;

    if (!selectedSubj) {
      errs.push(
        row.subjectCode
          ? `Mã môn "${row.subjectCode}" chưa có trong hệ thống — vui lòng chọn lại.`
          : 'Vui lòng chọn môn học.'
      );
    }

    const trimmedName = row.name.trim();
    if (!trimmedName) {
      errs.push('Tên lớp học phần không được để trống.');
    }

    if (!row.lecturerId || !lecturerIds.has(String(row.lecturerId))) {
      errs.push(
        row.lecturerEmail
          ? `Email giảng viên "${row.lecturerEmail}" chưa có trong hệ thống — vui lòng chọn lại.`
          : 'Vui lòng chọn giảng viên phụ trách.'
      );
    }

    if (!Number.isInteger(row.totalSessions) || row.totalSessions < 1) {
      errs.push('Tổng số buổi học phải ≥ 1.');
    }
    if (!Number.isInteger(row.totalPeriods) || row.totalPeriods < 1) {
      errs.push('Tổng số tiết học phải ≥ 1.');
    }

    if (selectedSubj && trimmedName) {
      const batchKey = `${row.subjectId}|${trimmedName.toLowerCase()}`;
      if (batchKeyIndex.has(batchKey)) {
        const firstIdx = batchKeyIndex.get(batchKey)!;
        const msg = `Trùng tên lớp với dòng ${firstIdx + 1} trong cùng môn học.`;
        errs.push(msg);
        duplicateNameErrors[idx] = msg;
      } else {
        batchKeyIndex.set(batchKey, idx);
        if (selectedSubj.code) {
          const dbKey = `${selectedSubj.code.trim().toLowerCase()}|${trimmedName.toLowerCase()}`;
          if (existingSemesterCourseKeys.has(dbKey)) {
            const msg = `Đã tồn tại lớp "${trimmedName}" môn ${selectedSubj.code} trong học kỳ ${semester?.name || ''}.`;
            errs.push(msg);
            duplicateNameErrors[idx] = msg;
          }
        }
      }
    }

    const sched = validateScheduleLessons(
      row.lessons,
      row.totalSessions > 0 ? row.totalSessions : 15,
      row.totalPeriods > 0 ? row.totalPeriods : 45,
      semester?.startDate,
      semester?.endDate
    );
    scheduleValidations[idx] = sched;
    if (sched.isValid) {
      validScheduleCount += 1;
    } else {
      errs.push(sched.errors[0] || 'Lịch học các buổi chưa hợp lệ.');
    }

    const stuVal = validateStudentsForRow(row.students);
    studentValidations[idx] = stuVal;
    if (row.students.length > 0 && isSemesterEnded) {
      errs.push('Học kỳ đã kết thúc, không thể đính kèm danh sách sinh viên.');
    }
    if (!stuVal.isValid) {
      errs.push(...stuVal.errors);
    }

    if (row.students.length > 0) {
      if (row.checkingStudentExistence) {
        errs.push('Đang kiểm tra tài khoản sinh viên trong hệ thống...');
      } else if (row.studentExistenceError) {
        errs.push(row.studentExistenceError);
      } else if ((row.nonExistentStudentCount ?? 0) > 0) {
        errs.push(`Có ${row.nonExistentStudentCount} sinh viên chưa tồn tại trong hệ thống.`);
      }
    }

    if (row.checkingLecturerConflicts) {
      errs.push('Đang kiểm tra trùng lịch giảng viên...');
    } else if (row.lecturerConflictCheckError) {
      errs.push(row.lecturerConflictCheckError);
    } else if (row.lecturerScheduleConflicts && row.lecturerScheduleConflicts.length > 0) {
      row.lecturerScheduleConflicts.forEach((msg) => {
        if (!errs.includes(msg)) errs.push(msg);
      });
    }

    if (row.serverError) {
      errs.push(`Lỗi từ máy chủ: ${row.serverError}`);
    }

    if (errs.length > 0) {
      rowErrors[idx] = errs;
    }
  });

  // Kiểm tra đồng bộ tức thì trùng lịch giảng viên giữa các lớp trong cùng bảng tải lên
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const aRow = rows[i];
      const bRow = rows[j];
      if (!aRow.lecturerId || !bRow.lecturerId || String(aRow.lecturerId) !== String(bRow.lecturerId)) {
        continue;
      }
      if (!aRow.lessons.length || !bRow.lessons.length) continue;

      let foundMsgA: string | null = null;
      let foundMsgB: string | null = null;
      for (const a of aRow.lessons) {
        if (!a.lessonDate || a.startPeriod < 1 || a.numPeriods < 1) continue;
        const aEnd = a.startPeriod + a.numPeriods - 1;
        for (const b of bRow.lessons) {
          if (!b.lessonDate || b.lessonDate !== a.lessonDate || b.startPeriod < 1 || b.numPeriods < 1) continue;
          const bEnd = b.startPeriod + b.numPeriods - 1;
          if (a.startPeriod <= bEnd && b.startPeriod <= aEnd) {
            const bLabel = bRow.name.trim() || `Lớp thứ ${j + 1}`;
            const aLabel = aRow.name.trim() || `Lớp thứ ${i + 1}`;
            foundMsgA = `Trùng lịch giảng viên ngày ${a.lessonDate}: Tiết ${a.startPeriod}-${aEnd} giao với lớp "${bLabel}" (Tiết ${b.startPeriod}-${bEnd}).`;
            foundMsgB = `Trùng lịch giảng viên ngày ${b.lessonDate}: Tiết ${b.startPeriod}-${bEnd} giao với lớp "${aLabel}" (Tiết ${a.startPeriod}-${aEnd}).`;
            break;
          }
        }
        if (foundMsgA) break;
      }

      if (foundMsgA && foundMsgB) {
        const listA = rowErrors[i] || [];
        const hasServerBatchMsgA = (aRow.lecturerScheduleConflicts || []).some((m) => m.includes('trong danh sách'));
        if (!hasServerBatchMsgA && !listA.includes(foundMsgA)) {
          rowErrors[i] = [...listA, foundMsgA];
        }
        const listB = rowErrors[j] || [];
        const hasServerBatchMsgB = (bRow.lecturerScheduleConflicts || []).some((m) => m.includes('trong danh sách'));
        if (!hasServerBatchMsgB && !listB.includes(foundMsgB)) {
          rowErrors[j] = [...listB, foundMsgB];
        }
      }
    }
  }

  const errorRowCount = Object.keys(rowErrors).length;

  return {
    isAllValid: rows.length > 0 && globalErrors.length === 0 && errorRowCount === 0,
    globalErrors,
    rowErrors,
    duplicateNameErrors,
    scheduleValidations,
    studentValidations,
    validScheduleCount,
    errorRowCount,
  };
}
