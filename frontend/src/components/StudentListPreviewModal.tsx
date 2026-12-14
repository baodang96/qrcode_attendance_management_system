import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { classService, StudentScheduleConflictDto } from '../services/classService';
import {
  ParsedStudent,
  downloadStudentTemplate,
  parseStudentFile,
} from '../utils/fileUtils';
import { ParsedLessonRow } from '../utils/scheduleUtils';
import { validateStudentsForRow } from '../utils/classListUtils';
import { NotificationModal } from './NotificationModal';

interface StudentListPreviewModalProps {
  isOpen: boolean;
  classNameLabel: string;
  students: ParsedStudent[];
  fileName?: string;
  onChange: (students: ParsedStudent[], fileName?: string) => void;
  onClose: () => void;
  confirmLabel?: string;
  onConfirm?: (studentsToAdd: ParsedStudent[], acceptScheduleConflicts: boolean) => void;
  confirmLoading?: boolean;
  requireExistingAccounts?: boolean;
  existingClassStudents?: Array<{ studentId?: string; email?: string }>;
  conflictCourseId?: string;
  conflictDraftClasses?: Array<{
    rowKey: string;
    className: string;
    subjectName: string;
    lessons: ParsedLessonRow[];
    students: ParsedStudent[];
  }>;
  currentRowKey?: string;
  onExistenceStatusChange?: (status: {
    checking: boolean;
    nonExistentCount: number;
    error?: string;
  }) => void;
  onAccountsRegistered?: () => void;
}

/**
 * Chuyển chuỗi ngày sinh (ISO YYYY-MM-DD hoặc dd/MM/yyyy) sang định dạng dd/MM/yyyy để hiển thị & chỉnh sửa.
 */
function formatDobToDDMMYYYY(raw?: string): string {
  const str = (raw || '').trim();
  if (!str) return '';
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${String(y).padStart(4, '0')}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/').map(Number);
    return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${String(y).padStart(4, '0')}`;
  }
  return str;
}

/**
 * Kiểm tra định dạng ngày sinh dd/MM/yyyy hợp lệ (cho phép chuỗi rỗng).
 */
function isValidDobDDMMYYYY(raw?: string): boolean {
  const str = (raw || '').trim();
  if (!str) return true;
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return false;
  const [d, m, y] = str.split('/').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() + 1 === m && dt.getDate() === d;
}

function studentIdentityKey(st: { studentId?: string; email?: string }): string {
  return `${(st.email || '').trim().toLowerCase()}|${(st.studentId || '').trim().toLowerCase()}`;
}

const EMPTY_EXISTING_STUDENTS: Array<{ studentId?: string; email?: string }> = [];

/**
 * Modal xem trước và chỉnh sửa trực tiếp danh sách sinh viên đính kèm cho một lớp học.
 * Hỗ trợ kéo thả/chọn file (.csv/.xlsx/.xls), sửa trực tiếp từng ô (ngày sinh dd/MM/yyyy),
 * thêm/xóa dòng, và kiểm tra + tạo hàng loạt tài khoản sinh viên chưa tồn tại (mật khẩu mặc định 1111).
 */
export default function StudentListPreviewModal({
  isOpen,
  classNameLabel,
  students,
  fileName,
  onChange,
  onClose,
  confirmLabel = 'Xác Nhận',
  onConfirm,
  confirmLoading = false,
  requireExistingAccounts = false,
  existingClassStudents = EMPTY_EXISTING_STUDENTS,
  conflictCourseId,
  conflictDraftClasses,
  currentRowKey,
  onExistenceStatusChange,
  onAccountsRegistered,
}: StudentListPreviewModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onExistenceStatusChangeRef = useRef(onExistenceStatusChange);
  onExistenceStatusChangeRef.current = onExistenceStatusChange;
  const studentsRef = useRef(students);
  studentsRef.current = students;
  const conflictDraftClassesRef = useRef(conflictDraftClasses);
  conflictDraftClassesRef.current = conflictDraftClasses;
  const [parsing, setParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // State kiểm tra tài khoản sinh viên tồn tại trong hệ thống
  const [checkingExistence, setCheckingExistence] = useState(false);
  const [existenceChecked, setExistenceChecked] = useState(false);
  const [existenceError, setExistenceError] = useState('');
  const [nonExistentKeys, setNonExistentKeys] = useState<Set<string>>(new Set());
  const [showRegisterConfirmModal, setShowRegisterConfirmModal] = useState(false);
  const [registeringMissing, setRegisteringMissing] = useState(false);
  const [showAlreadyInClassConfirmModal, setShowAlreadyInClassConfirmModal] = useState(false);

  // State kiểm tra trùng lịch học của sinh viên
  const [checkingScheduleConflicts, setCheckingScheduleConflicts] = useState(false);
  const [scheduleConflictError, setScheduleConflictError] = useState('');
  const [studentConflictsByIndex, setStudentConflictsByIndex] = useState<Record<number, StudentScheduleConflictDto>>({});
  const [acceptScheduleConflicts, setAcceptScheduleConflicts] = useState(false);
  const [modalNotification, setModalNotification] = useState<{
    isOpen: boolean;
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
    subMessage?: string;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  const validation = useMemo(() => validateStudentsForRow(students), [students]);
  const invalidSet = useMemo(() => new Set(validation.invalidEmailIndices), [validation.invalidEmailIndices]);
  const dupSet = useMemo(() => new Set(validation.duplicateIndices), [validation.duplicateIndices]);

  const invalidDobIndices = useMemo(() => {
    const set = new Set<number>();
    students.forEach((st, idx) => {
      if (!isValidDobDDMMYYYY(st.dob)) set.add(idx);
    });
    return set;
  }, [students]);

  const nonExistentIndices = useMemo(() => {
    const set = new Set<number>();
    if (!requireExistingAccounts) return set;
    students.forEach((st, idx) => {
      if (nonExistentKeys.has(studentIdentityKey(st))) {
        set.add(idx);
      }
    });
    return set;
  }, [requireExistingAccounts, students, nonExistentKeys]);

  const nonExistentRows = useMemo(
    () => students.filter((_, idx) => nonExistentIndices.has(idx)),
    [students, nonExistentIndices]
  );

  const alreadyInClassIndices = useMemo(() => {
    const set = new Set<number>();
    if (!existingClassStudents || existingClassStudents.length === 0) return set;
    const classIds = new Set(
      existingClassStudents.map((s) => (s.studentId || '').trim().toLowerCase()).filter(Boolean)
    );
    const classEmails = new Set(
      existingClassStudents.map((s) => (s.email || '').trim().toLowerCase()).filter(Boolean)
    );
    students.forEach((st, idx) => {
      const sid = (st.studentId || '').trim().toLowerCase();
      const email = (st.email || '').trim().toLowerCase();
      if ((sid && classIds.has(sid)) || (email && classEmails.has(email))) {
        set.add(idx);
      }
    });
    return set;
  }, [students, existingClassStudents]);

  const studentsToAdd = useMemo(
    () => students.filter((_, idx) => !alreadyInClassIndices.has(idx)),
    [students, alreadyInClassIndices]
  );

  const alreadyInClassIndicesRef = useRef(alreadyInClassIndices);
  alreadyInClassIndicesRef.current = alreadyInClassIndices;

  const alreadyInClassSignature = useMemo(
    () => Array.from(alreadyInClassIndices).sort((a, b) => a - b).join(','),
    [alreadyInClassIndices]
  );

  const studentsIdentitySignature = useMemo(
    () =>
      students
        .map(
          (s) =>
            `${(s.studentId || '').trim()}|${(s.email || '').trim().toLowerCase()}|${(s.name || '').trim()}`
        )
        .join(';'),
    [students]
  );

  const draftScheduleSignature = useMemo(() => {
    if (!conflictDraftClasses || !currentRowKey) return '';
    return conflictDraftClasses
      .map((cls) => {
        const targetStudents = cls.rowKey === currentRowKey ? students : cls.students;
        const lessonsKey = (cls.lessons || [])
          .filter((l) => Boolean(l.lessonDate) && l.startPeriod >= 1 && l.numPeriods >= 1)
          .map((l) => `${l.lessonDate}:${l.startPeriod}:${l.numPeriods}`)
          .join(',');
        const studentsKey = targetStudents
          .map((s) => `${(s.studentId || '').trim()}|${(s.email || '').trim().toLowerCase()}`)
          .join(';');
        return `${cls.rowKey}|${cls.className}|${cls.subjectName}|${lessonsKey}|${studentsKey}`;
      })
      .join('||');
  }, [conflictDraftClasses, currentRowKey, students]);

  const runExistenceCheck = useCallback(async (targetStudents: ParsedStudent[]) => {
    if (!requireExistingAccounts || targetStudents.length === 0) {
      setNonExistentKeys(new Set());
      setExistenceChecked(targetStudents.length === 0);
      setExistenceError('');
      return;
    }
    setCheckingExistence(true);
    setExistenceError('');
    try {
      const res = await classService.checkStudentsExistence(targetStudents);
      const keys = new Set<string>(
        (res.nonExistent || []).map((item: { studentId?: string; email?: string }) =>
          studentIdentityKey(item)
        )
      );
      setNonExistentKeys(keys);
      setExistenceChecked(true);
    } catch (err) {
      console.error('Lỗi kiểm tra sinh viên tồn tại:', err);
      setExistenceError('Không thể kiểm tra danh sách sinh viên với máy chủ.');
      setExistenceChecked(false);
    } finally {
      setCheckingExistence(false);
    }
  }, [requireExistingAccounts]);

  // Chuẩn hóa ngày sinh sang dd/MM/yyyy nếu dữ liệu bên ngoài truyền vào đang ở dạng YYYY-MM-DD
  useEffect(() => {
    if (!isOpen || students.length === 0) return;
    const needsFormat = students.some((s) => s.dob && /^\d{4}-\d{1,2}-\d{1,2}$/.test(s.dob.trim()));
    if (needsFormat) {
      onChange(
        students.map((s) => ({ ...s, dob: formatDobToDDMMYYYY(s.dob) })),
        fileName
      );
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tự động kiểm tra tồn tại khi mở modal hoặc khi danh sách sinh viên thay đổi (debounce 350ms)
  useEffect(() => {
    if (!isOpen) {
      setNonExistentKeys(new Set());
      setExistenceChecked(false);
      setExistenceError('');
      setCheckingExistence(false);
      return;
    }
    if (!requireExistingAccounts) return;
    const latestStudents = studentsRef.current;
    if (latestStudents.length === 0) {
      setNonExistentKeys(new Set());
      setExistenceChecked(false);
      setExistenceError('');
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      const snapshot = studentsRef.current;
      setCheckingExistence(true);
      setExistenceError('');
      try {
        const res = await classService.checkStudentsExistence(snapshot);
        if (cancelled) return;
        const keys = new Set<string>(
          (res.nonExistent || []).map((item: { studentId?: string; email?: string }) =>
            studentIdentityKey(item)
          )
        );
        setNonExistentKeys(keys);
        setExistenceChecked(true);
      } catch (err) {
        if (cancelled) return;
        console.error('Lỗi kiểm tra sinh viên tồn tại:', err);
        setExistenceError('Không thể kiểm tra danh sách sinh viên với máy chủ.');
        setExistenceChecked(false);
      } finally {
        if (!cancelled) setCheckingExistence(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, requireExistingAccounts, studentsIdentitySignature]);

  useEffect(() => {
    if (!isOpen || !requireExistingAccounts || !onExistenceStatusChangeRef.current) return;
    if (students.length === 0) {
      onExistenceStatusChangeRef.current({ checking: false, nonExistentCount: 0, error: undefined });
      return;
    }
    if (checkingExistence) {
      onExistenceStatusChangeRef.current({ checking: true, nonExistentCount: nonExistentRows.length, error: undefined });
      return;
    }
    if (existenceError) {
      onExistenceStatusChangeRef.current({ checking: false, nonExistentCount: nonExistentRows.length, error: existenceError });
      return;
    }
    if (existenceChecked) {
      onExistenceStatusChangeRef.current({ checking: false, nonExistentCount: nonExistentRows.length, error: undefined });
    }
  }, [isOpen, requireExistingAccounts, students.length, checkingExistence, existenceChecked, existenceError, nonExistentRows.length]);

  // Kiểm tra trùng lịch học của danh sách sinh viên (debounce 350ms)
  useEffect(() => {
    setAcceptScheduleConflicts(false);
    const currentStudents = studentsRef.current;
    const currentDraftClasses = conflictDraftClassesRef.current;
    const currentAlreadyInClass = alreadyInClassIndicesRef.current;
    const canCheckCourse = Boolean(conflictCourseId);
    const canCheckDraft = Boolean(currentDraftClasses && currentRowKey);
    if (!isOpen || currentStudents.length === 0 || (!canCheckCourse && !canCheckDraft)) {
      setCheckingScheduleConflicts(false);
      setScheduleConflictError('');
      setStudentConflictsByIndex({});
      return;
    }

    const candidatesWithIdx = currentStudents
      .map((st, idx) => ({ st, idx }))
      .filter(({ idx }) => !currentAlreadyInClass.has(idx));

    if (candidatesWithIdx.length === 0) {
      setCheckingScheduleConflicts(false);
      setScheduleConflictError('');
      setStudentConflictsByIndex({});
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      const latestStudents = studentsRef.current;
      const latestDraftClasses = conflictDraftClassesRef.current;
      const latestAlreadyInClass = alreadyInClassIndicesRef.current;
      const latestCandidates = latestStudents
        .map((st, idx) => ({ st, idx }))
        .filter(({ idx }) => !latestAlreadyInClass.has(idx));

      if (latestCandidates.length === 0) {
        if (!cancelled) {
          setCheckingScheduleConflicts(false);
          setScheduleConflictError('');
          setStudentConflictsByIndex({});
        }
        return;
      }

      setCheckingScheduleConflicts(true);
      setScheduleConflictError('');
      try {
        let map: Record<number, StudentScheduleConflictDto> = {};
        if (canCheckCourse && conflictCourseId) {
          const res = await classService.checkStudentScheduleConflicts({
            courseId: Number(conflictCourseId),
            students: latestCandidates.map((x) => x.st),
          });
          if (cancelled) return;
          (res.conflicts || []).forEach((c) => {
            const origIdx = latestCandidates[c.studentIndex]?.idx;
            if (origIdx !== undefined) {
              map[origIdx] = c;
            }
          });
        } else if (canCheckDraft && latestDraftClasses && currentRowKey) {
          const classesPayload = latestDraftClasses
            .map((cls) => ({
              rowKey: cls.rowKey,
              className: cls.className,
              subjectName: cls.subjectName,
              lessons: (cls.lessons || []).filter(
                (l) => Boolean(l.lessonDate) && l.startPeriod >= 1 && l.numPeriods >= 1
              ),
              students: cls.rowKey === currentRowKey ? latestStudents : cls.students,
            }))
            .filter((cls) => cls.lessons.length > 0 && cls.students.length > 0);

          if (classesPayload.some((c) => c.rowKey === currentRowKey)) {
            const res = await classService.checkStudentScheduleConflicts({ classes: classesPayload });
            if (cancelled) return;
            (res.conflicts || [])
              .filter((c) => c.rowKey === currentRowKey)
              .forEach((c) => {
                map[c.studentIndex] = c;
              });
          }
        }
        setStudentConflictsByIndex(map);
      } catch (err) {
        if (cancelled) return;
        console.error('Lỗi kiểm tra trùng lịch học sinh viên:', err);
        setScheduleConflictError('Không thể kiểm tra trùng lịch học của sinh viên với máy chủ.');
      } finally {
        if (!cancelled) setCheckingScheduleConflicts(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, studentsIdentitySignature, conflictCourseId, currentRowKey, draftScheduleSignature, alreadyInClassSignature]);

  if (!isOpen) return null;

  const processStudentFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Định Dạng Tệp Không Hợp Lệ',
        message: 'Vui lòng chọn tệp định dạng .csv, .xlsx hoặc .xls!',
      });
      return;
    }
    setParsing(true);
    try {
      const parsed = await parseStudentFile(file);
      if (parsed.length === 0) {
        setModalNotification({
          isOpen: true,
          type: 'warning',
          title: 'Tệp Không Có Dữ Liệu',
          message: 'Tệp không có dữ liệu sinh viên hợp lệ!',
        });
      } else {
        const formatted = parsed.map((st) => ({
          ...st,
          dob: formatDobToDDMMYYYY(st.dob),
        }));
        onChange(formatted, file.name);
      }
    } catch (err: any) {
      console.error('Lỗi đọc file sinh viên:', err);
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Không Thể Đọc Tệp',
        message: err?.message || 'Không thể đọc tệp danh sách sinh viên!',
      });
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await processStudentFile(file);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (parsing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processStudentFile(file);
    }
  };

  const handleFieldChange = (idx: number, field: keyof ParsedStudent, value: string) => {
    const copy = [...students];
    copy[idx] = { ...copy[idx], [field]: value };
    onChange(copy, fileName);
  };

  const handleAddRow = () => {
    const nextNum = students.length + 1;
    const newRow: ParsedStudent = {
      studentId: '',
      name: '',
      email: '',
      gender: 'Nam',
      phone: '',
      dob: '',
      classGroupName: students[0]?.classGroupName || '',
    };
    onChange([...students, newRow], fileName || `danh_sach_${nextNum}sv`);
  };

  const handleRemoveStudent = (idx: number) => {
    onChange(students.filter((_, i) => i !== idx), fileName);
  };

  const handleClearAll = () => {
    if (students.length === 0) return;
    if (window.confirm('Xóa toàn bộ danh sách sinh viên đính kèm cho lớp này?')) {
      onChange([], undefined);
    }
  };

  const handleRegisterNonExistent = async () => {
    if (nonExistentRows.length === 0) return;
    const hasInvalidEmailInMissing = nonExistentRows.some((_, idx) => {
      const origIdx = students.findIndex((s) => s === nonExistentRows[idx]);
      return invalidSet.has(origIdx) || invalidDobIndices.has(origIdx);
    });
    if (hasInvalidEmailInMissing) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Dữ Liệu Chưa Hợp Lệ',
        message: 'Vui lòng sửa các ô Email hoặc Ngày sinh (dd/MM/yyyy) bị lỗi đỏ trên các hàng chưa tồn tại trước khi tạo tài khoản!',
      });
      setShowRegisterConfirmModal(false);
      return;
    }

    const countToCreate = nonExistentRows.length;
    setRegisteringMissing(true);
    try {
      await classService.registerStudentsBatch(nonExistentRows);
      setShowRegisterConfirmModal(false);
      await runExistenceCheck(students);
      onAccountsRegistered?.();
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Tạo Tài Khoản Sinh Viên Thành Công',
        message: `Đã thêm thành công ${countToCreate} tài khoản sinh viên mới vào hệ thống.`,
        subMessage: 'Mật khẩu đăng nhập mặc định là 1111. Bạn có thể tiếp tục xác nhận danh sách.',
      });
    } catch (err: any) {
      console.error('Lỗi thêm sinh viên chưa tồn tại:', err);
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Không Thể Tạo Tài Khoản',
        message: err?.response?.data?.message || err?.message || 'Không thể tạo tài khoản cho sinh viên chưa tồn tại!',
      });
    } finally {
      setRegisteringMissing(false);
    }
  };

  const handleConfirmClick = () => {
    if (!onConfirm) return;
    if (hasScheduleConflicts && !acceptScheduleConflicts) {
      return;
    }
    if (alreadyInClassIndices.size > 0) {
      setShowAlreadyInClassConfirmModal(true);
      return;
    }
    onConfirm(students, acceptScheduleConflicts);
  };

  const conflictEntries = Object.values(studentConflictsByIndex);
  const hasScheduleConflicts = conflictEntries.length > 0;
  const hasAnyValidationError = !validation.isValid || invalidDobIndices.size > 0;
  const blockedByNonExistent =
    requireExistingAccounts &&
    (checkingExistence || !existenceChecked || Boolean(existenceError) || nonExistentRows.length > 0);
  const blockedByScheduleConflict =
    checkingScheduleConflicts ||
    Boolean(scheduleConflictError) ||
    (hasScheduleConflicts && !acceptScheduleConflicts);

  return createPortal(
    <>
      <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[10000] p-4 animate-fade-in overflow-y-auto">
        <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-5xl w-full shadow-2xl border border-iuh-200 my-auto animate-scale-up text-[#022448] space-y-4 max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
            <div>
              <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Danh Sách Sinh Viên
              </span>
              <h3 className="text-lg font-black text-[#022448] mt-1">
                Lớp: {classNameLabel || 'Chưa đặt tên lớp'} ({students.length} sinh viên)
              </h3>
              {fileName && (
                <p className="text-[11px] font-mono text-[#0055c9] mt-0.5">📄 {fileName}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-[#022448] p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f8fbff] p-3 rounded-xl border border-[#adc8f5]">
            <div className="text-[11px] text-slate-600 font-medium">
              Bạn có thể chỉnh sửa trực tiếp từng thông tin trên bảng (ngày sinh định dạng <code className="font-mono font-bold">dd/MM/yyyy</code>).
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => downloadStudentTemplate()}
                className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 text-[11px] font-bold cursor-pointer"
              >
                ⬇ Tải File Mẫu (.csv)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={parsing}
                className="px-3 py-1.5 rounded-xl bg-[#0055c9] hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
              >
                {parsing ? 'Đang đọc...' : '📤 Tải / Thay File DS SV'}
              </button>
              <button
                type="button"
                onClick={handleAddRow}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0055c9] border border-blue-200 text-[11px] font-bold cursor-pointer"
              >
                + Thêm dòng
              </button>
              {students.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-bold cursor-pointer"
                >
                  🗑 Xóa DS
                </button>
              )}
            </div>
          </div>

          {/* Errors & Warnings */}
          {(validation.errors.length > 0 || invalidDobIndices.size > 0) && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold space-y-0.5">
              {validation.errors.map((err, i) => (
                <div key={i}>❌ {err}</div>
              ))}
              {invalidDobIndices.size > 0 && (
                <div>❌ Có {invalidDobIndices.size} sinh viên có ngày sinh không đúng định dạng dd/MM/yyyy.</div>
              )}
            </div>
          )}
          {validation.warnings.length > 0 && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium space-y-0.5">
              {validation.warnings.slice(0, 3).map((w, i) => (
                <div key={i}> {w}</div>
              ))}
              {validation.warnings.length > 3 && (
                <div className="text-[10px] italic">... và {validation.warnings.length - 3} cảnh báo trùng lặp khác.</div>
              )}
            </div>
          )}
          {checkingScheduleConflicts && (
            <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#0055c9] text-[11px] font-bold animate-pulse">
              Đang kiểm tra trùng lịch học của sinh viên với các môn khác...
            </div>
          )}
          {scheduleConflictError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
              {scheduleConflictError}
            </div>
          )}
          {hasScheduleConflicts && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold space-y-0.5">
              <div>
                Phát hiện <strong>{conflictEntries.length} sinh viên</strong> bị trùng lịch học với môn khác:
              </div>
              {conflictEntries.slice(0, 3).map((c, i) => (
                <div key={i} className="text-[11px] pl-4">
                  • <strong>{c.studentName || c.studentId || c.email}</strong>: {c.message}
                </div>
              ))}
              {conflictEntries.length > 3 && (
                <div className="text-[10px] italic pl-4">
                  ... và {conflictEntries.length - 3} sinh viên bị trùng lịch khác (xem chi tiết ở bảng bên dưới).
                </div>
              )}
            </div>
          )}

          {/* Editable Table */}
          <div className="overflow-auto max-h-[460px] border border-slate-200 rounded-xl bg-white">
            {students.length > 0 ? (
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 bg-[#f0f4fc] text-[#022448] font-extrabold border-b border-slate-200 z-10">
                  <tr>
                    <th className="px-2 py-2 text-center w-10">STT</th>
                    <th className="px-2 py-2 min-w-[105px]">MSSV</th>
                    <th className="px-2 py-2 min-w-[155px]">Họ và Tên</th>
                    <th className="px-2 py-2 min-w-[195px]">Email</th>
                    <th className="px-2 py-2 w-20 text-center">Giới tính</th>
                    <th className="px-2 py-2 min-w-[105px]">SĐT</th>
                    <th className="px-2 py-2 min-w-[110px]">Ngày sinh (dd/MM/yyyy)</th>
                    <th className="px-2 py-2 min-w-[105px]">Lớp DN</th>
                    {hasScheduleConflicts && (
                      <th className="px-2 py-2 min-w-[195px]">Cảnh báo lịch học</th>
                    )}
                    <th className="px-2 py-2 text-center w-10">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st, idx) => {
                    const isBadEmail = invalidSet.has(idx);
                    const isBadDob = invalidDobIndices.has(idx);
                    const isDup = dupSet.has(idx);
                    const isNonExistent = nonExistentIndices.has(idx);
                    const isAlreadyInClass = alreadyInClassIndices.has(idx);
                    const scheduleConflict = studentConflictsByIndex[idx];
                    const rowClass = isBadEmail || isBadDob || isAlreadyInClass
                      ? 'bg-rose-50/80 hover:bg-rose-100/60'
                      : scheduleConflict
                      ? 'bg-amber-50/90 hover:bg-amber-100/60'
                      : isNonExistent
                      ? 'bg-amber-50/90 hover:bg-amber-100/60'
                      : isDup
                      ? 'bg-amber-50/50'
                      : 'hover:bg-slate-50';

                    return (
                      <tr
                        key={idx}
                        title={
                          isAlreadyInClass
                            ? 'Sinh viên này đã tồn tại trong lớp'
                            : scheduleConflict
                            ? scheduleConflict.message
                            : isNonExistent
                            ? 'Sinh viên này chưa tồn tại trong hệ thống'
                            : undefined
                        }
                        className={rowClass}
                      >
                        <td className="px-2 py-1.5 text-center font-bold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={st.studentId || ''}
                            onChange={(e) => handleFieldChange(idx, 'studentId', e.target.value)}
                            placeholder="MSSV"
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono font-bold text-[#0055c9] focus:outline-none focus:border-[#0055c9]"
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={st.name || ''}
                            onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                            placeholder="Họ và tên"
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-[#022448] focus:outline-none focus:border-[#0055c9]"
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="email"
                            value={st.email || ''}
                            onChange={(e) => handleFieldChange(idx, 'email', e.target.value)}
                            placeholder="email@student.iuh.edu.vn"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-mono focus:outline-none focus:border-[#0055c9] ${
                              isBadEmail ? 'border-rose-400 text-rose-600 font-bold' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <select
                            value={st.gender === 'Nữ' ? 'Nữ' : 'Nam'}
                            onChange={(e) => handleFieldChange(idx, 'gender', e.target.value)}
                            className="w-full px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold cursor-pointer focus:outline-none focus:border-[#0055c9]"
                          >
                            <option value="Nam">Nam</option>
                            <option value="Nữ">Nữ</option>
                          </select>
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={st.phone || ''}
                            onChange={(e) => handleFieldChange(idx, 'phone', e.target.value)}
                            placeholder="090..."
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono focus:outline-none focus:border-[#0055c9]"
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={st.dob || ''}
                            onChange={(e) => handleFieldChange(idx, 'dob', e.target.value)}
                            placeholder="dd/MM/yyyy"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-mono text-center focus:outline-none focus:border-[#0055c9] ${
                              isBadDob ? 'border-rose-400 text-rose-600 font-bold' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={st.classGroupName || ''}
                            onChange={(e) => handleFieldChange(idx, 'classGroupName', e.target.value)}
                            placeholder="DHKTPM18A"
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold focus:outline-none focus:border-[#0055c9]"
                          />
                        </td>
                        {hasScheduleConflicts && (
                          <td className="px-2 py-1.5">
                            {scheduleConflict ? (
                              <span
                                title={(scheduleConflict.details || [])
                                  .map(
                                    (d) =>
                                      `Ngày ${d.lessonDate}: Tiết ${d.targetStartPeriod}-${d.targetEndPeriod} trùng Tiết ${d.conflictStartPeriod}-${d.conflictEndPeriod} (${d.conflictSubjectName})`
                                  )
                                  .join('\n')}
                                className="inline-block text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-1 rounded-lg leading-snug"
                              >
                                 {scheduleConflict.message}
                              </span>
                            ) : (
                              <span className="text-[10px] text-emerald-700 font-semibold">✓ Không trùng</span>
                            )}
                          </td>
                        )}
                        <td className="px-1.5 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveStudent(idx)}
                            className="p-1 text-rose-500 hover:bg-rose-100 rounded-lg cursor-pointer"
                            title="Xóa sinh viên này"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="p-5">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => !parsing && fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !parsing) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!parsing) setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-2xl py-10 px-4 text-center transition-all cursor-pointer select-none ${
                    isDragging
                      ? 'border-[#0055c9] bg-[#e5eeff]'
                      : 'border-[#adc8f5] bg-[#f8fbff] hover:border-[#0055c9] hover:bg-[#f0f4fc]'
                  }`}
                >
                  <p className="text-xs font-extrabold text-[#022448]">
                    {parsing
                      ? 'Đang đọc danh sách sinh viên...'
                      : 'Kéo & thả file danh sách sinh viên (.xlsx, .xls, .csv) vào đây hoặc bấm để chọn file'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Hỗ trợ tải file mẫu .csv hoặc bấm <strong>"+ Thêm dòng"</strong> ở thanh công cụ phía trên.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer: Góc trái hiển thị cảnh báo sinh viên chưa tồn tại; góc phải nút thao tác */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-iuh-100">
            <div className="flex items-center gap-2.5 flex-wrap min-h-[28px]">
              {requireExistingAccounts && students.length > 0 && (
                checkingExistence ? (
                  <span className="text-xs font-semibold text-[#0055c9] animate-pulse">
                    Đang kiểm tra tài khoản sinh viên trong hệ thống...
                  </span>
                ) : existenceError ? (
                  <span className="text-xs font-semibold text-rose-600">
                    ❌ {existenceError}
                  </span>
                ) : nonExistentRows.length > 0 ? (
                  <>
                    <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-bold flex items-center gap-1.5">
                      <span></span>
                      <span>Có {nonExistentRows.length} sinh viên chưa tồn tại trong hệ thống</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegisterConfirmModal(true)}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
                    >
                      Thêm các sinh viên chưa tồn tại vào hệ thống
                    </button>
                  </>
                ) : existenceChecked ? (
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                    ✓ Tất cả sinh viên đã tồn tại trong hệ thống
                  </span>
                ) : null
              )}
              {alreadyInClassIndices.size > 0 && (
                <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  ⛔ Có {alreadyInClassIndices.size} sinh viên đã tồn tại trong lớp
                </span>
              )}
              {hasScheduleConflicts && onConfirm && (
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptScheduleConflicts}
                    onChange={(e) => setAcceptScheduleConflicts(e.target.checked)}
                    className="w-4 h-4 accent-[#0055c9] cursor-pointer"
                  />
                  <span>Chấp nhận cho sinh viên trùng lịch học</span>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2.5 shrink-0">
              {onConfirm ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={confirmLoading}
                    className="btn-secondary px-5 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Hủy Bỏ
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmClick}
                    disabled={
                      confirmLoading ||
                      students.length === 0 ||
                      hasAnyValidationError ||
                      blockedByNonExistent ||
                      blockedByScheduleConflict
                    }
                    className="btn-primary px-6 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {confirmLoading ? 'Đang Thêm...' : `${confirmLabel} (${students.length} SV)`}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-primary px-6 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal xác nhận tạo tài khoản cho sinh viên chưa tồn tại */}
      {showRegisterConfirmModal && (
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[10010] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-amber-200 space-y-4 animate-scale-up text-[#022448]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-lg shrink-0 font-bold">
                
              </div>
              <div>
                <h4 className="text-base font-black text-[#022448]">
                  Xác Nhận Thêm Tài Khoản Sinh Viên
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Hệ thống sẽ thêm <strong className="text-amber-700">{nonExistentRows.length} sinh viên</strong> chưa tồn tại vào hệ thống với mật khẩu mặc định là <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono font-bold text-[#022448]">1111</code>.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowRegisterConfirmModal(false)}
                disabled={registeringMissing}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleRegisterNonExistent}
                disabled={registeringMissing}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-60"
              >
                {registeringMissing ? 'Đang Thêm Tài Khoản...' : 'Xác Nhận Thêm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal thông báo bỏ qua sinh viên đã tồn tại trong lớp và thêm các sinh viên còn lại */}
      {showAlreadyInClassConfirmModal && (
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[10010] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-rose-200 space-y-4 animate-scale-up text-[#022448]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center text-lg shrink-0 font-bold">
                
              </div>
              <div>
                <h4 className="text-base font-black text-[#022448]">
                  Phát Hiện Sinh Viên Đã Tồn Tại Trong Lớp
                </h4>
                {studentsToAdd.length > 0 ? (
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Có <strong className="text-rose-700">{alreadyInClassIndices.size} sinh viên</strong> đã tồn tại trong lớp, sẽ bỏ qua và thêm các sinh viên còn lại (<strong className="text-[#0055c9]">{studentsToAdd.length} sinh viên</strong>).
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Tất cả <strong className="text-rose-700">{alreadyInClassIndices.size} sinh viên</strong> trong danh sách đều đã tồn tại trong lớp, không có sinh viên mới nào để thêm.
                  </p>
                )}
              </div>
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-slate-100">
              {studentsToAdd.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowAlreadyInClassConfirmModal(false)}
                    className="btn-secondary flex-1 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Hủy Bỏ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAlreadyInClassConfirmModal(false);
                      onConfirm?.(studentsToAdd, acceptScheduleConflicts);
                    }}
                    className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md cursor-pointer"
                  >
                    Xác Nhận Thêm ({studentsToAdd.length} SV)
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAlreadyInClassConfirmModal(false)}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <NotificationModal
        isOpen={modalNotification.isOpen}
        onClose={() => setModalNotification((prev) => ({ ...prev, isOpen: false }))}
        type={modalNotification.type}
        title={modalNotification.title}
        message={modalNotification.message}
        subMessage={modalNotification.subMessage}
      />
    </>,
    document.body
  );
}
