import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ClassScheduleModal from '../components/ClassScheduleModal';
import StudentListPreviewModal from '../components/StudentListPreviewModal';
import { NotificationModal } from '../components/NotificationModal';
import {
  classService,
  ClassGroupDto,
  SemesterDto,
  StudentScheduleConflictDto,
  SubjectDto,
} from '../services/classService';
import {
  DraftClassRow,
  createDraftRowKey,
  downloadClassListTemplate,
  parseClassListFile,
  validateClassRows,
} from '../utils/classListUtils';
import {
  ParsedStudent,
  downloadStudentTemplate,
  parseStudentFile,
} from '../utils/fileUtils';
import {
  ParsedLessonRow,
  getLocalTodayISO,
  parseScheduleFile,
  sortLessonsChronologically,
} from '../utils/scheduleUtils';

function studentIdentityKey(st: { studentId?: string; email?: string }): string {
  return `${(st.email || '').trim().toLowerCase()}|${(st.studentId || '').trim().toLowerCase()}`;
}

/**
 * Trang Quản trị viên nhập hàng loạt Danh Sách Lớp Học Phần từ Excel/CSV.
 * Hỗ trợ chỉnh sửa trực tiếp từng lớp, tải lên và xem chi tiết lịch học (bắt buộc) + danh sách sinh viên (tùy chọn)
 * cho từng hàng, sau đó khởi tạo toàn bộ theo cơ chế all-or-nothing.
 */
export default function BulkClassImportPage() {
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<SubjectDto[]>([]);
  const [semesters, setSemesters] = useState<SemesterDto[]>([]);
  const [lecturers, setLecturers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [existingClasses, setExistingClasses] = useState<ClassGroupDto[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [rows, setRows] = useState<DraftClassRow[]>([]);
  const [classListFileName, setClassListFileName] = useState<string>('');
  const [parsingClassList, setParsingClassList] = useState(false);
  const [isDraggingClassFile, setIsDraggingClassFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverBannerError, setServerBannerError] = useState<string>('');
  const [acceptStudentScheduleConflicts, setAcceptStudentScheduleConflicts] = useState(false);
  const [studentScheduleCheckError, setStudentScheduleCheckError] = useState('');

  // Modal state cho lịch học và danh sách sinh viên của từng hàng
  const [scheduleModalRowKey, setScheduleModalRowKey] = useState<string | null>(null);
  const [studentModalRowKey, setStudentModalRowKey] = useState<string | null>(null);
  const [modalNotification, setModalNotification] = useState<{
    isOpen: boolean;
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
    subMessage?: string;
    confirmText?: string;
    redirectHomeOnClose?: boolean;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  const classListInputRef = useRef<HTMLInputElement>(null);
  const rowScheduleInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const rowStudentInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const studentCheckSeqRef = useRef<Record<string, number>>({});
  const lecturerCheckSeqRef = useRef<number>(0);
  const studentScheduleSeqRef = useRef<number>(0);
  const rowsRef = useRef<DraftClassRow[]>(rows);
  rowsRef.current = rows;

  useEffect(() => {
    let cancelled = false;
    setLoadingMeta(true);
    Promise.all([
      classService.getSubjects().catch(() => []),
      classService.getSemesters(true).catch(() => []),
      classService.getLecturers().catch(() => []),
      classService.getClassGroups(true).catch(() => []),
    ])
      .then(([sbjs, sems, lecs, classesData]) => {
        if (cancelled) return;
        setSubjects(sbjs);
        setSemesters(sems);
        setLecturers(lecs);
        setExistingClasses(classesData);

        const todayStr = getLocalTodayISO();
        const currentSem = sems.find((s) => s.isCurrent);
        const futureSem = sems.find((s) => s.startDate && s.startDate > todayStr);
        if (currentSem) {
          setSelectedSemesterId(String(currentSem.id));
        } else if (futureSem) {
          setSelectedSemesterId(String(futureSem.id));
        } else if (sems.length > 0) {
          setSelectedSemesterId(String(sems[0].id));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activeSemester = useMemo(
    () => semesters.find((s) => String(s.id) === String(selectedSemesterId)),
    [semesters, selectedSemesterId]
  );

  const validation = useMemo(
    () => validateClassRows(rows, { subjects, lecturers, semester: activeSemester, existingClasses }),
    [rows, subjects, lecturers, activeSemester, existingClasses]
  );

  const scheduleModalRow = useMemo(
    () => rows.find((r) => r.key === scheduleModalRowKey) || null,
    [rows, scheduleModalRowKey]
  );

  const studentModalRow = useMemo(
    () => rows.find((r) => r.key === studentModalRowKey) || null,
    [rows, studentModalRowKey]
  );

  const lecturerCheckSignature = useMemo(
    () =>
      rows
        .map((r) => `${r.key}|${r.lecturerId}|${r.name}|${JSON.stringify(r.lessons)}`)
        .join(';;'),
    [rows]
  );

  const studentScheduleCheckSignature = useMemo(
    () =>
      rows
        .map(
          (r) =>
            `${r.key}|${r.subjectId}|${r.name}|${JSON.stringify(r.lessons)}|${JSON.stringify(
              r.students.map((s) => `${s.studentId}|${s.email}|${s.name}`)
            )}`
        )
        .join(';;'),
    [rows]
  );

  const conflictDraftClassesForModal = useMemo(() => {
    if (!studentModalRowKey) return undefined;
    return rowsRef.current.map((r) => ({
      rowKey: r.key,
      className: r.name.trim() || 'Lớp chưa đặt tên',
      subjectName:
        subjects.find((s) => String(s.id) === String(r.subjectId))?.name ||
        r.name.trim() ||
        'Môn học',
      lessons: r.lessons,
      students: r.students,
    }));
  }, [studentModalRowKey, studentScheduleCheckSignature, subjects]);

  // Kiểm tra trùng lịch giảng viên với DB và giữa các lớp trong bảng (debounce 350ms)
  useEffect(() => {
    const seq = ++lecturerCheckSeqRef.current;
    const currentRows = rowsRef.current;
    const classesPayload = currentRows
      .filter((r) => r.lecturerId && r.lessons.length > 0)
      .map((r) => ({
        rowKey: r.key,
        className: r.name.trim() || 'Lớp chưa đặt tên',
        lecturerId: Number(r.lecturerId),
        lessons: r.lessons.filter((l) => Boolean(l.lessonDate) && l.startPeriod >= 1 && l.numPeriods >= 1),
      }))
      .filter((c) => c.lessons.length > 0);

    if (classesPayload.length === 0) {
      setRows((prev) =>
        prev.map((r) =>
          r.checkingLecturerConflicts ||
          r.lecturerConflictCheckError ||
          (r.lecturerScheduleConflicts && r.lecturerScheduleConflicts.length > 0)
            ? {
                ...r,
                checkingLecturerConflicts: false,
                lecturerConflictCheckError: undefined,
                lecturerScheduleConflicts: undefined,
                lecturerScheduleRowErrors: undefined,
              }
            : r
        )
      );
      return;
    }

    const activeKeys = new Set(classesPayload.map((c) => c.rowKey));
    const timer = setTimeout(async () => {
      setRows((prev) =>
        prev.map((r) =>
          activeKeys.has(r.key)
            ? { ...r, checkingLecturerConflicts: true, lecturerConflictCheckError: undefined }
            : {
                ...r,
                checkingLecturerConflicts: false,
                lecturerConflictCheckError: undefined,
                lecturerScheduleConflicts: undefined,
                lecturerScheduleRowErrors: undefined,
              }
        )
      );

      try {
        const res = await classService.checkLecturerScheduleConflicts(classesPayload);
        if (lecturerCheckSeqRef.current !== seq) return;

        const msgsByRow = new Map<string, string[]>();
        const rowLessonErrs = new Map<string, Record<number, string>>();
        (res.conflicts || []).forEach((c) => {
          const list = msgsByRow.get(c.rowKey) || [];
          if (!list.includes(c.message)) list.push(c.message);
          msgsByRow.set(c.rowKey, list);

          const lMap = rowLessonErrs.get(c.rowKey) || {};
          lMap[c.lessonIndex] = lMap[c.lessonIndex] ? `${lMap[c.lessonIndex]}; ${c.message}` : c.message;
          rowLessonErrs.set(c.rowKey, lMap);
        });

        setRows((prev) =>
          prev.map((r) => ({
            ...r,
            checkingLecturerConflicts: false,
            lecturerConflictCheckError: undefined,
            lecturerScheduleConflicts: msgsByRow.get(r.key) || undefined,
            lecturerScheduleRowErrors: rowLessonErrs.get(r.key) || undefined,
          }))
        );
      } catch (err) {
        if (lecturerCheckSeqRef.current !== seq) return;
        console.error('Lỗi kiểm tra trùng lịch giảng viên:', err);
        setRows((prev) =>
          prev.map((r) =>
            activeKeys.has(r.key)
              ? {
                  ...r,
                  checkingLecturerConflicts: false,
                  lecturerConflictCheckError: 'Không thể kiểm tra trùng lịch giảng viên với máy chủ.',
                }
              : r
          )
        );
      }
    }, 350);

    return () => {
      clearTimeout(timer);
    };
  }, [lecturerCheckSignature]);

  // Kiểm tra trùng lịch học của sinh viên trên toàn bộ các lớp có danh sách SV (debounce 350ms)
  useEffect(() => {
    const seq = ++studentScheduleSeqRef.current;
    setAcceptStudentScheduleConflicts(false);
    setStudentScheduleCheckError('');

    const currentRows = rowsRef.current;
    const subjectNameMap = new Map(subjects.map((s) => [String(s.id), s.name]));
    const classesPayload = currentRows
      .filter((r) => r.lessons.length > 0 && r.students.length > 0)
      .map((r) => ({
        rowKey: r.key,
        className: r.name.trim() || 'Lớp chưa đặt tên',
        subjectName: (r.subjectId && subjectNameMap.get(String(r.subjectId))) || r.name.trim(),
        lessons: r.lessons.filter((l) => Boolean(l.lessonDate) && l.startPeriod >= 1 && l.numPeriods >= 1),
        students: r.students,
      }))
      .filter((c) => c.lessons.length > 0);

    if (classesPayload.length === 0) {
      setRows((prev) =>
        prev.map((r) =>
          r.checkingStudentScheduleConflicts ||
          r.studentScheduleConflictError ||
          (r.studentScheduleConflicts && Object.keys(r.studentScheduleConflicts).length > 0)
            ? {
                ...r,
                checkingStudentScheduleConflicts: false,
                studentScheduleConflictError: undefined,
                studentScheduleConflicts: undefined,
              }
            : r
        )
      );
      return;
    }

    const activeKeys = new Set(classesPayload.map((c) => c.rowKey));
    const timer = setTimeout(async () => {
      setRows((prev) =>
        prev.map((r) =>
          activeKeys.has(r.key)
            ? { ...r, checkingStudentScheduleConflicts: true, studentScheduleConflictError: undefined }
            : {
                ...r,
                checkingStudentScheduleConflicts: false,
                studentScheduleConflictError: undefined,
                studentScheduleConflicts: undefined,
              }
        )
      );

      try {
        const res = await classService.checkStudentScheduleConflicts({ classes: classesPayload });
        if (studentScheduleSeqRef.current !== seq) return;

        const mapByRow = new Map<string, Record<number, StudentScheduleConflictDto>>();
        (res.conflicts || []).forEach((c) => {
          const rowMap = mapByRow.get(c.rowKey) || {};
          rowMap[c.studentIndex] = c;
          mapByRow.set(c.rowKey, rowMap);
        });

        setRows((prev) =>
          prev.map((r) => ({
            ...r,
            checkingStudentScheduleConflicts: false,
            studentScheduleConflictError: undefined,
            studentScheduleConflicts: mapByRow.get(r.key) || undefined,
          }))
        );
      } catch (err) {
        if (studentScheduleSeqRef.current !== seq) return;
        console.error('Lỗi kiểm tra trùng lịch học sinh viên:', err);
        setStudentScheduleCheckError('Không thể kiểm tra trùng lịch học sinh viên với máy chủ.');
        setRows((prev) =>
          prev.map((r) =>
            activeKeys.has(r.key)
              ? {
                  ...r,
                  checkingStudentScheduleConflicts: false,
                  studentScheduleConflictError: 'Không thể kiểm tra trùng lịch học sinh viên.',
                }
              : r
          )
        );
      }
    }, 350);

    return () => {
      clearTimeout(timer);
    };
  }, [studentScheduleCheckSignature, subjects]);

  const processClassListFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls') && !lowerName.endsWith('.csv')) {
      alert('Vui lòng chọn tệp định dạng .xlsx, .xls hoặc .csv!');
      return;
    }
    if (rows.length > 0 && !window.confirm('Tải file mới sẽ thay thế toàn bộ danh sách lớp đang có trên bảng. Tiếp tục?')) {
      return;
    }

    setParsingClassList(true);
    setServerBannerError('');
    try {
      const parsed = await parseClassListFile(file, subjects, lecturers);
      if (parsed.length === 0) {
        alert('Tệp không có dữ liệu lớp học hợp lệ! Vui lòng tải file mẫu để xem đúng định dạng.');
      } else {
        setClassListFileName(file.name);
        setRows(parsed);
      }
    } catch (err: any) {
      console.error('Lỗi đọc file danh sách lớp:', err);
      alert(err?.message || 'Không thể đọc tệp Excel/CSV danh sách lớp học!');
    } finally {
      setParsingClassList(false);
    }
  };

  const handleClassListFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await processClassListFile(file);
    } finally {
      if (classListInputRef.current) classListInputRef.current.value = '';
    }
  };

  const handleClassListDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingClassFile(false);
    if (loadingMeta || parsingClassList) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processClassListFile(file);
    }
  };

  const handleAddEmptyRow = () => {
    setServerBannerError('');
    setRows((prev) => [
      ...prev,
      {
        key: createDraftRowKey(),
        subjectCode: subjects[0]?.code || '',
        subjectId: subjects[0] ? String(subjects[0].id) : '',
        name: '',
        lecturerEmail: lecturers[0]?.email || '',
        lecturerId: lecturers[0] ? String(lecturers[0].id) : '',
        totalSessions: 15,
        totalPeriods: 45,
        lessons: [],
        students: [],
      },
    ]);
  };

  const handleRemoveRow = (rowKey: string) => {
    setServerBannerError('');
    setRows((prev) => prev.filter((r) => r.key !== rowKey));
  };

  const updateRow = (rowKey: string, patch: Partial<DraftClassRow>) => {
    setServerBannerError('');
    setRows((prev) =>
      prev.map((r) => (r.key === rowKey ? { ...r, ...patch, serverError: undefined } : r))
    );
  };

  const handleRowScheduleUpload = async (rowKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const inputEl = rowScheduleInputRefs.current[rowKey];
    if (!file) return;
    try {
      const parsed = await parseScheduleFile(file);
      if (parsed.length === 0) {
        alert('File lịch học không có dữ liệu hợp lệ! Vui lòng tải file mẫu để kiểm tra lại.');
      } else {
        updateRow(rowKey, { lessons: parsed, scheduleFileName: file.name });
      }
    } catch (err: any) {
      console.error('Lỗi đọc file lịch học:', err);
      alert(err?.message || 'Không thể đọc file lịch học!');
    } finally {
      if (inputEl) inputEl.value = '';
    }
  };

  const checkRowStudentsExistence = async (rowKey: string, studentList: ParsedStudent[]) => {
    const seq = (studentCheckSeqRef.current[rowKey] || 0) + 1;
    studentCheckSeqRef.current[rowKey] = seq;

    if (studentList.length === 0) {
      setRows((prev) =>
        prev.map((r) =>
          r.key === rowKey
            ? {
                ...r,
                checkingStudentExistence: false,
                nonExistentStudentCount: 0,
                studentExistenceError: undefined,
              }
            : r
        )
      );
      return;
    }

    setRows((prev) =>
      prev.map((r) =>
        r.key === rowKey
          ? {
              ...r,
              checkingStudentExistence: true,
              studentExistenceError: undefined,
            }
          : r
      )
    );

    try {
      const res = await classService.checkStudentsExistence(studentList);
      if (studentCheckSeqRef.current[rowKey] !== seq) return;

      const nonExistentKeys = new Set<string>(
        (res.nonExistent || []).map((item: { studentId?: string; email?: string }) =>
          studentIdentityKey(item)
        )
      );
      const nonExistentCount = studentList.filter((st) =>
        nonExistentKeys.has(studentIdentityKey(st))
      ).length;

      setRows((prev) =>
        prev.map((r) =>
          r.key === rowKey
            ? {
                ...r,
                checkingStudentExistence: false,
                nonExistentStudentCount: nonExistentCount,
                studentExistenceError: undefined,
              }
            : r
        )
      );
    } catch (err) {
      if (studentCheckSeqRef.current[rowKey] !== seq) return;
      console.error('Lỗi kiểm tra sinh viên tồn tại:', err);
      setRows((prev) =>
        prev.map((r) =>
          r.key === rowKey
            ? {
                ...r,
                checkingStudentExistence: false,
                studentExistenceError: 'Không thể kiểm tra danh sách sinh viên với máy chủ.',
              }
            : r
        )
      );
    }
  };

  const handleRowStudentsUpload = async (rowKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const inputEl = rowStudentInputRefs.current[rowKey];
    if (!file) return;
    try {
      const parsed = await parseStudentFile(file);
      if (parsed.length === 0) {
        alert('File danh sách sinh viên không có dữ liệu hợp lệ!');
      } else {
        updateRow(rowKey, {
          students: parsed,
          studentsFileName: file.name,
          checkingStudentExistence: true,
          nonExistentStudentCount: 0,
          studentExistenceError: undefined,
        });
        void checkRowStudentsExistence(rowKey, parsed);
      }
    } catch (err: any) {
      console.error('Lỗi đọc file sinh viên:', err);
      alert(err?.message || 'Không thể đọc file danh sách sinh viên!');
    } finally {
      if (inputEl) inputEl.value = '';
    }
  };

  const handleSaveScheduleModal = (lessons: ParsedLessonRow[], fileName?: string) => {
    if (!scheduleModalRowKey) return;
    updateRow(scheduleModalRowKey, {
      lessons: sortLessonsChronologically(lessons),
      scheduleFileName: fileName,
    });
  };

  const handleUpdateStudentsModal = (students: ParsedStudent[], fileName?: string) => {
    if (!studentModalRowKey) return;
    if (students.length === 0) {
      studentCheckSeqRef.current[studentModalRowKey] =
        (studentCheckSeqRef.current[studentModalRowKey] || 0) + 1;
      updateRow(studentModalRowKey, {
        students: [],
        studentsFileName: undefined,
        checkingStudentExistence: false,
        nonExistentStudentCount: 0,
        studentExistenceError: undefined,
      });
      return;
    }
    updateRow(studentModalRowKey, {
      students,
      studentsFileName: fileName,
      checkingStudentExistence: true,
      studentExistenceError: undefined,
    });
  };

  const handleCloseStudentModal = () => {
    const closingKey = studentModalRowKey;
    setStudentModalRowKey(null);
    if (!closingKey) return;
    const targetRow = rowsRef.current.find((r) => r.key === closingKey);
    if (
      targetRow &&
      targetRow.students.length > 0 &&
      (targetRow.checkingStudentExistence || targetRow.nonExistentStudentCount === undefined)
    ) {
      void checkRowStudentsExistence(targetRow.key, targetRow.students);
    }
  };

  const handleSubmitAll = async () => {
    if (!selectedSemesterId) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Chưa Chọn Học Kỳ',
        message: 'Vui lòng chọn học kỳ áp dụng trước khi khởi tạo danh sách lớp học!',
      });
      return;
    }
    if (!validation.isAllValid) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Dữ Liệu Chưa Hợp Lệ',
        message: 'Vui lòng hoàn tất và sửa các lỗi trên bảng trước khi khởi tạo toàn bộ lớp học!',
      });
      return;
    }
    if (checkingAnyLecturerConflicts || checkingAnyStudentConflicts) {
      setModalNotification({
        isOpen: true,
        type: 'info',
        title: 'Đang Kiểm Tra Lịch Học',
        message: 'Hệ thống đang kiểm tra trùng lịch giảng viên và sinh viên, vui lòng đợi giây lát!',
      });
      return;
    }
    if (hasAnyStudentScheduleConflict && !acceptStudentScheduleConflicts) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Phát Hiện Sinh Viên Trùng Lịch Học',
        message: 'Có sinh viên bị trùng lịch học. Vui lòng tích chọn "Chấp nhận cho sinh viên trùng lịch học" để tiếp tục!',
      });
      return;
    }

    setSubmitting(true);
    setServerBannerError('');
    try {
      const payload = {
        semesterId: Number(selectedSemesterId),
        acceptStudentScheduleConflicts,
        classes: rows.map((r) => ({
          name: r.name.trim(),
          subjectId: Number(r.subjectId),
          lecturerId: Number(r.lecturerId),
          totalSessions: r.totalSessions,
          totalPeriods: r.totalPeriods,
          lessons: sortLessonsChronologically(r.lessons),
          students: r.students.length > 0 ? r.students : undefined,
        })),
      };

      const res = await classService.createCourseSectionsBulk(payload);
      const stuSub =
        res.totalStudentsEnrolled > 0
          ? `Đã ghi danh ${res.totalStudentsEnrolled} lượt sinh viên (tạo mới ${res.totalAccountsCreated} tài khoản).`
          : 'Tất cả lớp học phần và lịch học đã được lưu vào hệ thống.';
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Nhập Danh Sách Lớp Học Thành Công',
        message: `Khởi tạo thành công ${res.createdCount} lớp học phần (${res.totalLessons} buổi học).`,
        subMessage: stuSub,
        confirmText: 'Về Trang Tổng Quan',
        redirectHomeOnClose: true,
      });
    } catch (err: any) {
      console.error('Lỗi khởi tạo hàng loạt lớp học:', err);
      const data = err?.response?.data;
      const rowErrs: Array<{ index: number; message: string }> | undefined = data?.rowErrors;
      if (Array.isArray(rowErrs) && rowErrs.length > 0) {
        const errByIndex = new Map<number, string>();
        rowErrs.forEach((re) => errByIndex.set(re.index, re.message));
        setRows((prev) =>
          prev.map((r, idx) => ({
            ...r,
            serverError: errByIndex.get(idx),
          }))
        );
      }
      setServerBannerError(
        data?.message || 'Không thể khởi tạo danh sách lớp học. Toàn bộ thao tác đã được hoàn tác.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const todayStr = getLocalTodayISO();
  const totalStudentsAttached = useMemo(
    () => rows.reduce((sum, r) => sum + r.students.length, 0),
    [rows]
  );
  const invalidRowNumbers = useMemo(
    () =>
      Object.keys(validation.rowErrors)
        .map((k) => Number(k) + 1)
        .sort((a, b) => a - b),
    [validation.rowErrors]
  );

  const checkingAnyLecturerConflicts = useMemo(
    () => rows.some((r) => Boolean(r.checkingLecturerConflicts)),
    [rows]
  );

  const checkingAnyStudentConflicts = useMemo(
    () => rows.some((r) => Boolean(r.checkingStudentScheduleConflicts)),
    [rows]
  );

  const allStudentConflicts = useMemo(() => {
    const items: Array<{ className: string; rowKey: string; conflict: StudentScheduleConflictDto }> = [];
    rows.forEach((r, idx) => {
      if (!r.studentScheduleConflicts) return;
      const classLabel = r.name.trim() || `Lớp thứ ${idx + 1}`;
      Object.values(r.studentScheduleConflicts).forEach((conflict) => {
        items.push({ className: classLabel, rowKey: r.key, conflict });
      });
    });
    return items;
  }, [rows]);

  const hasAnyStudentScheduleConflict = allStudentConflicts.length > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-[#022448]">
      {/* Page Header */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-iuh-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-extrabold text-[#0055c9] hover:underline flex items-center gap-1 mb-2 cursor-pointer"
          >
            ← Quay lại Tổng quan
          </button>
          <span className="text-[10px] font-extrabold text-[#0055c9] uppercase tracking-wider bg-[#e5eeff] px-2 py-0.5 rounded border border-[#adc8f5]">
            Quản Trị Viên · Nhập Hàng Loạt
          </span>
          <h1 className="text-2xl font-black text-[#022448] mt-1">
            Thêm Danh Sách Lớp Học Phần
          </h1>
          <p className="text-xs text-[#43474e] mt-1 font-medium">
            Bước 1: Chọn học kỳ & tải file Excel/CSV danh sách lớp · Bước 2: Tải lịch học (bắt buộc) & DS sinh viên (tùy chọn) cho từng lớp · Bước 3: Kiểm tra và khởi tạo toàn bộ.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => downloadClassListTemplate(subjects, lecturers)}
            disabled={loadingMeta}
            className="px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            ⬇ Tải File Mẫu Lớp Học (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => downloadStudentTemplate()}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            ⬇ File Mẫu DS Sinh Viên (.csv)
          </button>
          <input
            ref={classListInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleClassListFileChange}
            className="hidden"
          />
        </div>
      </div>

      {/* Semester + Summary Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#022448] whitespace-nowrap">
            Học Kỳ Áp Dụng:
          </label>
          <select
            value={selectedSemesterId}
            onChange={(e) => {
              setSelectedSemesterId(e.target.value);
              setServerBannerError('');
              setRows((prev) => prev.map((r) => (r.serverError ? { ...r, serverError: undefined } : r)));
            }}
            disabled={loadingMeta}
            className="text-xs font-bold bg-[#f0f4fc] border border-[#adc8f5] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0055c9] cursor-pointer"
          >
            {semesters.map((sem) => {
              const isFuture = sem.startDate && sem.startDate > todayStr;
              return (
                <option key={sem.id} value={String(sem.id)}>
                  📅 {sem.name} {sem.startDate ? `(${sem.startDate} → ${sem.endDate || '...'})` : ''}{' '}
                  {sem.isCurrent ? '[Hiện tại]' : isFuture ? '(Chưa diễn ra)' : ''}
                </option>
              );
            })}
          </select>
          {classListFileName && (
            <span className="text-[11px] font-mono font-bold text-[#0055c9] bg-[#e5eeff] px-2.5 py-1 rounded-lg">
              📄 {classListFileName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold text-[#022448]">
            Tổng lớp: {rows.length}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg font-bold ${
              rows.length > 0 && validation.validScheduleCount === rows.length
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            Đủ lịch hợp lệ: {validation.validScheduleCount}/{rows.length}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#0055c9] font-bold border border-blue-200">
            Sinh viên đính kèm: {totalStudentsAttached}
          </span>
          {validation.errorRowCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold border border-rose-200">
              Cần sửa: {validation.errorRowCount} lớp
            </span>
          )}
          <button
            type="button"
            onClick={handleAddEmptyRow}
            disabled={loadingMeta}
            className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0055c9] font-extrabold border border-blue-200 cursor-pointer"
          >
            + Thêm lớp
          </button>
        </div>
      </div>

      {/* Global Validation Errors (e.g. > 200 classes) */}
      {validation.globalErrors.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold space-y-1">
          {validation.globalErrors.map((err, i) => (
            <div key={i}>❌ {err}</div>
          ))}
        </div>
      )}

      {/* Server Error Banner */}
      {serverBannerError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
          <span>❌</span>
          <div>
            <div>{serverBannerError}</div>
            <div className="text-[11px] font-medium text-rose-600 mt-0.5">
              Vui lòng kiểm tra các dòng được tô đỏ bên dưới rồi thử lại.
            </div>
          </div>
        </div>
      )}

      {/* Editable Classes Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 overflow-hidden">
        {rows.length > 0 ? (
          <div className="overflow-auto max-h-[520px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#f0f4fc] text-[#022448] font-extrabold border-b border-slate-200">
                <tr>
                  <th className="px-2 py-2.5 text-center w-10">STT</th>
                  <th className="px-2 py-2.5 min-w-[165px]">Môn học</th>
                  <th className="px-2 py-2.5 min-w-[135px]">Tên lớp học phần</th>
                  <th className="px-2 py-2.5 min-w-[165px]">Giảng viên</th>
                  <th className="px-1.5 py-2.5 w-[74px] min-w-[74px] text-center whitespace-nowrap">Số buổi</th>
                  <th className="px-1.5 py-2.5 w-[74px] min-w-[74px] text-center whitespace-nowrap">Số tiết</th>
                  <th className="px-2 py-2.5 min-w-[155px] w-[165px]">Lịch học (Bắt buộc)</th>
                  <th className="px-2 py-2.5 min-w-[120px] w-[130px]">Danh sách SV (Tùy chọn)</th>
                  <th className="px-1.5 py-2.5 w-10 text-center">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => {
                  const errs = validation.rowErrors[idx] || [];
                  const dupNameErr = validation.duplicateNameErrors[idx];
                  const schedVal = validation.scheduleValidations[idx];
                  const stuVal = validation.studentValidations[idx];
                  const hasRowErr = errs.length > 0;
                  const missingSubject = !row.subjectId;
                  const missingLecturer = !row.lecturerId;
                  const emptyName = !row.name.trim();

                  return (
                    <tr
                      key={row.key}
                      title={hasRowErr ? errs.join('\n') : undefined}
                      className={hasRowErr ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-2 py-2.5 text-center font-black text-[#0055c9] align-top">
                        {idx + 1}
                      </td>

                      {/* Môn học */}
                      <td className="px-2 py-2.5 align-top space-y-1">
                        <select
                          value={row.subjectId}
                          onChange={(e) => {
                            const newSubId = e.target.value;
                            const subObj = subjects.find((s) => String(s.id) === newSubId);
                            updateRow(row.key, {
                              subjectId: newSubId,
                              subjectCode: newSubId ? (subObj?.code || row.subjectCode) : '',
                            });
                          }}
                          className={`w-full px-2 py-1.5 rounded-lg border text-xs font-bold bg-white cursor-pointer focus:outline-none focus:border-[#0055c9] ${
                            missingSubject || dupNameErr ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-200'
                          }`}
                        >
                          <option value="">-- Chọn môn học --</option>
                          {subjects.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                              {s.code} - {s.name}
                            </option>
                          ))}
                        </select>
                        {missingSubject && row.subjectCode && (
                          <div className="text-[10px] text-rose-600 font-semibold">
                            Mã trong file: "{row.subjectCode}"
                          </div>
                        )}
                      </td>

                      {/* Tên lớp học phần */}
                      <td className="px-2 py-2.5 align-top space-y-1">
                        <input
                          type="text"
                          placeholder="VD: DHKTPM18A - Nhóm 1"
                          value={row.name}
                          onChange={(e) => updateRow(row.key, { name: e.target.value })}
                          className={`w-full px-2 py-1.5 rounded-lg border text-xs font-bold bg-white focus:outline-none focus:border-[#0055c9] ${
                            emptyName || dupNameErr || row.serverError
                              ? 'border-rose-400 bg-rose-50 text-rose-700'
                              : 'border-slate-200'
                          }`}
                        />
                        {dupNameErr && (
                          <div className="text-[10px] text-rose-600 font-semibold leading-tight">
                            {dupNameErr}
                          </div>
                        )}
                      </td>

                      {/* Giảng viên */}
                      <td className="px-2 py-2.5 align-top space-y-1">
                        <select
                          value={row.lecturerId}
                          onChange={(e) => {
                            const newLecId = e.target.value;
                            const lecObj = lecturers.find((l) => String(l.id) === newLecId);
                            updateRow(row.key, {
                              lecturerId: newLecId,
                              lecturerEmail: newLecId ? (lecObj?.email || row.lecturerEmail) : '',
                            });
                          }}
                          className={`w-full px-2 py-1.5 rounded-lg border text-xs font-bold bg-white cursor-pointer focus:outline-none focus:border-[#0055c9] ${
                            missingLecturer ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-200'
                          }`}
                        >
                          <option value="">-- Chọn giảng viên --</option>
                          {lecturers.map((l) => (
                            <option key={l.id} value={String(l.id)}>
                              {l.name} ({l.email})
                            </option>
                          ))}
                        </select>
                        {missingLecturer && row.lecturerEmail && (
                          <div className="text-[10px] text-rose-600 font-semibold">
                            Email trong file: "{row.lecturerEmail}"
                          </div>
                        )}
                      </td>

                      {/* Số buổi */}
                      <td className="px-1.5 py-2.5 align-top text-center">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={row.totalSessions}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            updateRow(row.key, {
                              totalSessions: val,
                              ...(row.lessons.length === 0 ? { totalPeriods: val * 3 } : {}),
                            });
                          }}
                          className="w-16 min-w-[60px] px-1.5 py-1.5 rounded-lg border border-slate-200 bg-white text-center font-bold focus:outline-none focus:border-[#0055c9]"
                        />
                      </td>

                      {/* Số tiết */}
                      <td className="px-1.5 py-2.5 align-top text-center">
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={row.totalPeriods}
                          onChange={(e) =>
                            updateRow(row.key, { totalPeriods: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-16 min-w-[60px] px-1.5 py-1.5 rounded-lg border border-slate-200 bg-white text-center font-bold focus:outline-none focus:border-[#0055c9]"
                        />
                      </td>

                      {/* Lịch các buổi học */}
                      <td className="px-2 py-2.5 align-top space-y-1">
                        <div className="flex items-center gap-1 flex-wrap">
                          <input
                            ref={(el) => {
                              rowScheduleInputRefs.current[row.key] = el;
                            }}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => handleRowScheduleUpload(row.key, e)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => rowScheduleInputRefs.current[row.key]?.click()}
                            className="px-2 py-1 rounded-lg bg-[#0055c9] hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            📤 {row.lessons.length > 0 ? 'Tải lại' : 'Tải lịch'}
                          </button>
                          {row.lessons.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setScheduleModalRowKey(row.key)}
                              className="px-2 py-1 rounded-lg bg-[#e5eeff] hover:bg-blue-200/70 text-[#0055c9] text-[11px] font-bold border border-[#adc8f5] cursor-pointer whitespace-nowrap"
                            >
                              👁 Xem chi tiết
                            </button>
                          )}
                        </div>
                        <div>
                          {row.lessons.length === 0 ? (
                            <span
                              title={hasRowErr ? errs.join('\n') : undefined}
                              className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700"
                            >
                              Chưa có lịch học
                            </span>
                          ) : row.checkingLecturerConflicts ? (
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0055c9] animate-pulse">
                              Đang kiểm tra lịch GV...
                            </span>
                          ) : (row.lecturerScheduleConflicts && row.lecturerScheduleConflicts.length > 0) ||
                            errs.some((e) => e.includes('Trùng lịch giảng viên') || e.includes('trùng lịch dạy')) ? (
                            <span
                              title={[...(row.lecturerScheduleConflicts || []), ...errs].join('\n')}
                              className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700"
                            >
                              ⛔ Trùng lịch GV
                            </span>
                          ) : schedVal?.isValid ? (
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
                              ✓ {schedVal.totalRows}/{row.totalSessions} buổi · {schedVal.sumPeriods}/{row.totalPeriods} tiết
                            </span>
                          ) : (
                            <span
                              title={hasRowErr ? errs.join('\n') : undefined}
                              className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700"
                            >
                              ⚠ Lỗi ({schedVal?.totalRows || 0}/{row.totalSessions}B · {schedVal?.sumPeriods || 0}/{row.totalPeriods}T)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Danh sách sinh viên */}
                      <td className="px-2 py-2.5 align-top space-y-1">
                        {(() => {
                          const nonExistentCount = row.nonExistentStudentCount ?? 0;
                          return (
                            <>
                              <div className="flex items-center gap-1 flex-wrap">
                                <input
                                  ref={(el) => {
                                    rowStudentInputRefs.current[row.key] = el;
                                  }}
                                  type="file"
                                  accept=".csv,.xlsx,.xls"
                                  onChange={(e) => handleRowStudentsUpload(row.key, e)}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => rowStudentInputRefs.current[row.key]?.click()}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#022448] text-[11px] font-bold border border-slate-200 cursor-pointer whitespace-nowrap"
                                >
                                  📤 {row.students.length > 0 ? 'Đổi SV' : 'Tải DS SV'}
                                </button>
                                {row.students.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setStudentModalRowKey(row.key)}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                                      nonExistentCount > 0
                                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                    }`}
                                  >
                                    👁 {row.students.length} SV
                                  </button>
                                )}
                              </div>
                              {row.students.length > 0 && (
                                <div className="flex flex-col items-start gap-1">
                                  {row.checkingStudentExistence ? (
                                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0055c9] animate-pulse">
                                      Đang kiểm tra SV...
                                    </span>
                                  ) : row.studentExistenceError ? (
                                    <button
                                      type="button"
                                      onClick={() => void checkRowStudentsExistence(row.key, row.students)}
                                      title={`${row.studentExistenceError} (Bấm để thử lại)`}
                                      className="inline-block text-left text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 cursor-pointer"
                                    >
                                      ❌ Lỗi kiểm tra SV
                                    </button>
                                  ) : nonExistentCount > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setStudentModalRowKey(row.key)}
                                      title="Bấm để xem và thêm các sinh viên chưa tồn tại vào hệ thống"
                                      className="inline-block text-left text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200/80 text-amber-800 border border-amber-300 cursor-pointer transition-colors"
                                    >
                                      ⚠ {nonExistentCount} SV chưa tồn tại
                                    </button>
                                  ) : null}

                                  {!stuVal?.isValid ? (
                                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700">
                                      ❌ Lỗi email SV
                                    </span>
                                  ) : !row.checkingStudentExistence &&
                                    !row.studentExistenceError &&
                                    nonExistentCount === 0 &&
                                    stuVal.warnings.length > 0 ? (
                                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                      ⚠ Trùng MSSV/Email
                                    </span>
                                  ) : !row.checkingStudentExistence &&
                                    !row.studentExistenceError &&
                                    nonExistentCount === 0 ? (
                                    <span className="inline-block text-[10px] font-mono text-slate-500 truncate max-w-[115px]">
                                      {row.studentsFileName || `${row.students.length} sinh viên`}
                                    </span>
                                  ) : null}

                                  {row.checkingStudentScheduleConflicts ? (
                                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0055c9] animate-pulse">
                                      Kiểm tra trùng lịch SV...
                                    </span>
                                  ) : row.studentScheduleConflicts &&
                                    Object.keys(row.studentScheduleConflicts).length > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setStudentModalRowKey(row.key)}
                                      title={Object.values(row.studentScheduleConflicts)
                                        .map((c) => `${c.studentName || c.studentId || c.email}: ${c.message}`)
                                        .join('\n')}
                                      className="inline-block text-left text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200/80 text-amber-900 border border-amber-300 cursor-pointer"
                                    >
                                       {Object.keys(row.studentScheduleConflicts).length} SV trùng lịch học
                                    </button>
                                  ) : null}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </td>

                      {/* Xóa lớp */}
                      <td className="px-1.5 py-2.5 text-center align-top">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.key)}
                          className="p-1.5 text-rose-500 hover:bg-rose-100 rounded-lg cursor-pointer font-bold"
                          title="Xóa lớp này khỏi danh sách"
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
          <div className="p-6">
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!loadingMeta && !parsingClassList) {
                  classListInputRef.current?.click();
                }
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !loadingMeta && !parsingClassList) {
                  e.preventDefault();
                  classListInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!loadingMeta && !parsingClassList) setIsDraggingClassFile(true);
              }}
              onDragLeave={() => setIsDraggingClassFile(false)}
              onDrop={handleClassListDrop}
              className={`border-2 border-dashed rounded-2xl py-12 px-6 text-center transition-all duration-200 cursor-pointer select-none ${
                isDraggingClassFile
                  ? 'border-[#0055c9] bg-[#e5eeff] scale-[1.005]'
                  : 'border-[#adc8f5] bg-[#f8fbff] hover:border-[#0055c9] hover:bg-[#f0f4fc]'
              } ${loadingMeta || parsingClassList ? 'opacity-60 cursor-wait' : ''}`}
            >
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#e5eeff] border border-[#adc8f5] text-[#0055c9] flex items-center justify-center">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
              </div>
              <p className="text-sm font-black text-[#022448]">
                {parsingClassList
                  ? 'Đang đọc và phân tích file danh sách lớp...'
                  : 'Kéo & thả file danh sách lớp vào đây hoặc bấm để chọn file'}
              </p>
              <p className="text-xs text-slate-500 mt-1.5 max-w-xl mx-auto">
                Hỗ trợ <strong className="text-[#022448]">.xlsx, .xls, .csv</strong> (tối đa 5MB) gồm Mã môn học, Tên lớp HP, Email giảng viên, Tổng số buổi, Tổng số tiết. Hoặc nhấn <strong>"+ Thêm lớp"</strong> ở trên để nhập thủ công.
              </p>
              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 btn-primary px-5 py-2 text-xs font-bold shadow-sm">
                  📤 Chọn File Từ Máy Tính
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Student Schedule Conflicts Banner + Acceptance Checkbox (Only when conflicts exist) */}
      {studentScheduleCheckError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {studentScheduleCheckError}
        </div>
      )}
      {hasAnyStudentScheduleConflict && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs space-y-3 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div>
              <div className="font-black text-sm flex items-center gap-2">
                <span>Phát Hiện {allStudentConflicts.length} Trường Hợp Sinh Viên Bị Trùng Lịch Học</span>
              </div>
              <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                Hệ thống đã đối chiếu lịch học của toàn bộ sinh viên với các lớp hiện có và các lớp trong danh sách.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-amber-400 text-[#022448] text-xs font-extrabold cursor-pointer select-none shadow-sm shrink-0">
              <input
                type="checkbox"
                checked={acceptStudentScheduleConflicts}
                onChange={(e) => setAcceptStudentScheduleConflicts(e.target.checked)}
                className="w-4 h-4 accent-[#0055c9] cursor-pointer"
              />
              <span>Chấp nhận cho sinh viên trùng lịch học</span>
            </label>
          </div>
          <div className="max-h-40 overflow-y-auto bg-white/80 rounded-xl border border-amber-200 p-2.5 space-y-1 text-[11px]">
            {allStudentConflicts.map((item, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[#0055c9]">[{item.className}]</span>
                <span className="font-bold text-[#022448]">
                  {item.conflict.studentName || item.conflict.studentId || item.conflict.email}:
                </span>
                <span className="text-amber-900 font-semibold">{item.conflict.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Submit Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs font-medium text-slate-600">
          {rows.length === 0 ? (
            'Hãy tải lên file danh sách lớp hoặc thêm lớp mới để bắt đầu.'
          ) : checkingAnyLecturerConflicts || checkingAnyStudentConflicts ? (
            <span className="text-[#0055c9] font-bold animate-pulse">
              Đang kiểm tra trùng lịch giảng viên và sinh viên...
            </span>
          ) : validation.isAllValid ? (
            hasAnyStudentScheduleConflict && !acceptStudentScheduleConflicts ? (
              <span className="text-amber-700 font-bold">
                Có sinh viên bị trùng lịch học. Hãy tích chọn "Chấp nhận cho sinh viên trùng lịch học" để tiếp tục.
              </span>
            ) : (
              <span className="text-emerald-700 font-bold">
                ✓ Tất cả {rows.length} lớp học đã đủ lịch hợp lệ và sẵn sàng khởi tạo!
              </span>
            )
          ) : (
            <span className="text-rose-600 font-bold">
              {invalidRowNumbers.length > 0
                ? `Còn lớp thứ ${invalidRowNumbers.join(', ')} chưa hợp lệ.`
                : validation.globalErrors[0] || 'Danh sách lớp học chưa hợp lệ.'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Xóa toàn bộ bảng danh sách lớp hiện tại?')) {
                  setRows([]);
                  setClassListFileName('');
                  setServerBannerError('');
                  setAcceptStudentScheduleConflicts(false);
                }
              }}
              disabled={submitting}
              className="btn-secondary px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              Xóa Bảng
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmitAll}
            disabled={
              submitting ||
              rows.length === 0 ||
              !validation.isAllValid ||
              !selectedSemesterId ||
              checkingAnyLecturerConflicts ||
              checkingAnyStudentConflicts ||
              Boolean(studentScheduleCheckError) ||
              (hasAnyStudentScheduleConflict && !acceptStudentScheduleConflicts)
            }
            className="btn-primary px-6 py-2.5 text-xs font-extrabold shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting
              ? 'Đang Khởi Tạo Toàn Bộ...'
              : `Thêm Toàn Bộ Lớp Học (${rows.length})`}
          </button>
        </div>
      </div>

      {/* Modal Xem Chi Tiết & Chỉnh Sửa Lịch Học */}
      <ClassScheduleModal
        isOpen={Boolean(scheduleModalRow)}
        classNameLabel={scheduleModalRow?.name || ''}
        lessons={scheduleModalRow?.lessons || []}
        fileName={scheduleModalRow?.scheduleFileName}
        totalSessions={scheduleModalRow?.totalSessions || 15}
        totalPeriods={scheduleModalRow?.totalPeriods || 45}
        semesterStartDate={activeSemester?.startDate}
        semesterEndDate={activeSemester?.endDate}
        lecturerId={scheduleModalRow?.lecturerId}
        peerClassesSameLecturer={
          scheduleModalRow?.lecturerId
            ? rows
                .filter(
                  (r) =>
                    r.key !== scheduleModalRow.key &&
                    String(r.lecturerId) === String(scheduleModalRow.lecturerId) &&
                    r.lessons.length > 0
                )
                .map((r) => ({
                  rowKey: r.key,
                  className: r.name.trim() || 'Lớp khác trong danh sách',
                  lessons: r.lessons,
                }))
            : []
        }
        onSave={handleSaveScheduleModal}
        onClose={() => setScheduleModalRowKey(null)}
      />

      {/* Modal Xem Trước Danh Sách Sinh Viên */}
      <StudentListPreviewModal
        isOpen={Boolean(studentModalRow)}
        classNameLabel={studentModalRow?.name || ''}
        students={studentModalRow?.students || []}
        fileName={studentModalRow?.studentsFileName}
        requireExistingAccounts={true}
        currentRowKey={studentModalRow?.key}
        conflictDraftClasses={conflictDraftClassesForModal}
        onChange={handleUpdateStudentsModal}
        onExistenceStatusChange={(status) => {
          if (!studentModalRowKey) return;
          if (!status.checking) {
            studentCheckSeqRef.current[studentModalRowKey] =
              (studentCheckSeqRef.current[studentModalRowKey] || 0) + 1;
          }
          setRows((prev) =>
            prev.map((r) => {
              if (r.key !== studentModalRowKey) return r;
              const nextNonExistent =
                !status.checking && !status.error ? status.nonExistentCount : r.nonExistentStudentCount;
              if (
                r.checkingStudentExistence === status.checking &&
                r.studentExistenceError === status.error &&
                r.nonExistentStudentCount === nextNonExistent
              ) {
                return r;
              }
              return {
                ...r,
                checkingStudentExistence: status.checking,
                studentExistenceError: status.error,
                nonExistentStudentCount: nextNonExistent,
              };
            })
          );
        }}
        onAccountsRegistered={() => {
          rowsRef.current.forEach((r) => {
            if (r.students.length > 0 && r.key !== studentModalRowKey) {
              void checkRowStudentsExistence(r.key, r.students);
            }
          });
        }}
        onClose={handleCloseStudentModal}
      />

      <NotificationModal
        isOpen={modalNotification.isOpen}
        onClose={() => {
          const shouldRedirect = modalNotification.redirectHomeOnClose;
          setModalNotification((prev) => ({ ...prev, isOpen: false, redirectHomeOnClose: false }));
          if (shouldRedirect) {
            navigate('/');
          }
        }}
        type={modalNotification.type}
        title={modalNotification.title}
        message={modalNotification.message}
        subMessage={modalNotification.subMessage}
        confirmText={modalNotification.confirmText}
      />
    </div>
  );
}
