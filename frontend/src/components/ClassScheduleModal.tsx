import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { classService } from '../services/classService';
import ScheduleReviewEditor from './ScheduleReviewEditor';
import { ParsedLessonRow, sortLessonsChronologically } from '../utils/scheduleUtils';

interface ClassScheduleModalProps {
  isOpen: boolean;
  classNameLabel: string;
  lessons: ParsedLessonRow[];
  fileName?: string;
  totalSessions: number;
  totalPeriods: number;
  semesterStartDate?: string;
  semesterEndDate?: string;
  lecturerId?: string;
  peerClassesSameLecturer?: Array<{ rowKey: string; className: string; lessons: ParsedLessonRow[] }>;
  onSave: (lessons: ParsedLessonRow[], fileName?: string) => void;
  onClose: () => void;
}

/**
 * Modal xem chi tiết và chỉnh sửa trực tiếp lịch các buổi học của một lớp trong danh sách import hàng loạt.
 * Tái sử dụng hoàn toàn component `ScheduleReviewEditor`.
 */
export default function ClassScheduleModal({
  isOpen,
  classNameLabel,
  lessons,
  fileName,
  totalSessions,
  totalPeriods,
  semesterStartDate,
  semesterEndDate,
  lecturerId,
  peerClassesSameLecturer = [],
  onSave,
  onClose,
}: ClassScheduleModalProps) {
  const [draftLessons, setDraftLessons] = useState<ParsedLessonRow[]>([]);
  const [draftFileName, setDraftFileName] = useState<string>('');
  const [checkingLecturerConflicts, setCheckingLecturerConflicts] = useState(false);
  const [lecturerConflictErrors, setLecturerConflictErrors] = useState<string[]>([]);
  const [lecturerConflictRowErrors, setLecturerConflictRowErrors] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setDraftLessons(lessons.map((l) => ({ ...l })));
    setDraftFileName(fileName || '');
  }, [isOpen, lessons, fileName]);

  useEffect(() => {
    if (!isOpen || !lecturerId || draftLessons.length === 0) {
      setCheckingLecturerConflicts(false);
      setLecturerConflictErrors([]);
      setLecturerConflictRowErrors({});
      return;
    }
    const validWithIdx = draftLessons
      .map((l, origIdx) => ({ l, origIdx }))
      .filter(({ l }) => Boolean(l.lessonDate) && l.startPeriod >= 1 && l.numPeriods >= 1);

    if (validWithIdx.length === 0) {
      setCheckingLecturerConflicts(false);
      setLecturerConflictErrors([]);
      setLecturerConflictRowErrors({});
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheckingLecturerConflicts(true);
      try {
        const classesPayload = [
          {
            rowKey: 'modal-current',
            className: classNameLabel || 'Lớp hiện tại',
            lecturerId: Number(lecturerId),
            lessons: validWithIdx.map((x) => x.l),
          },
          ...peerClassesSameLecturer
            .map((p) => ({
              rowKey: p.rowKey,
              className: p.className,
              lecturerId: Number(lecturerId),
              lessons: p.lessons.filter((l) => Boolean(l.lessonDate) && l.startPeriod >= 1 && l.numPeriods >= 1),
            }))
            .filter((p) => p.lessons.length > 0),
        ];
        const res = await classService.checkLecturerScheduleConflicts(classesPayload);
        if (cancelled) return;
        const errs: string[] = [];
        const rowMap: Record<number, string> = {};
        (res.conflicts || [])
          .filter((c) => c.rowKey === 'modal-current')
          .forEach((c) => {
            if (!errs.includes(c.message)) errs.push(c.message);
            const origIdx = validWithIdx[c.lessonIndex]?.origIdx;
            if (origIdx !== undefined) {
              rowMap[origIdx] = rowMap[origIdx] ? `${rowMap[origIdx]}; ${c.message}` : c.message;
            }
          });
        setLecturerConflictErrors(errs);
        setLecturerConflictRowErrors(rowMap);
      } catch (err) {
        if (cancelled) return;
        console.error('Lỗi kiểm tra trùng lịch giảng viên:', err);
      } finally {
        if (!cancelled) setCheckingLecturerConflicts(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, lecturerId, draftLessons, classNameLabel, peerClassesSameLecturer]);

  if (!isOpen) return null;

  const handleConfirmSave = () => {
    onSave(sortLessonsChronologically(draftLessons), draftFileName || undefined);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[10000] p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-4xl w-full shadow-2xl border border-iuh-200 my-auto animate-scale-up text-[#022448] space-y-4 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
          <div>
            <span className="text-[10px] font-extrabold text-[#0055c9] uppercase tracking-wider bg-[#e5eeff] px-2 py-0.5 rounded border border-[#adc8f5]">
              Chi Tiết Lịch Các Buổi Học
            </span>
            <h3 className="text-lg font-black text-[#022448] mt-1">
              Lớp: {classNameLabel || 'Chưa đặt tên lớp'}
            </h3>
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

        {/* Body */}
        <div className="overflow-y-auto pr-1 flex-1">
          <ScheduleReviewEditor
            title="File Lịch Các Buổi Học (Excel / CSV) — Xem Trước & Chỉnh Sửa Trực Tiếp"
            lessons={draftLessons}
            onChange={setDraftLessons}
            totalSessions={totalSessions}
            totalPeriods={totalPeriods}
            semesterStartDate={semesterStartDate}
            semesterEndDate={semesterEndDate}
            initialFileName={draftFileName}
            onFileNameChange={setDraftFileName}
            externalErrors={lecturerConflictErrors}
            externalRowErrors={lecturerConflictRowErrors}
            checkingExternal={checkingLecturerConflicts}
          />
        </div>

        {/* Footer */}
        <div className="flex gap-3 pt-3 border-t border-iuh-100">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary flex-1 py-2.5 text-xs font-bold cursor-pointer"
          >
            Hủy Bỏ
          </button>
          <button
            type="button"
            onClick={handleConfirmSave}
            className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md cursor-pointer"
          >
            Lưu Lịch Học ({draftLessons.length} buổi)
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
