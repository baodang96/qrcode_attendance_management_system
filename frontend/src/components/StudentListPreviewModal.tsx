import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ParsedStudent,
  downloadStudentTemplate,
  parseStudentFile,
} from '../utils/fileUtils';
import { validateStudentsForRow } from '../utils/classListUtils';

interface StudentListPreviewModalProps {
  isOpen: boolean;
  classNameLabel: string;
  students: ParsedStudent[];
  fileName?: string;
  onChange: (students: ParsedStudent[], fileName?: string) => void;
  onClose: () => void;
}

/**
 * Modal xem trước danh sách sinh viên đính kèm cho một lớp học trong bảng tạo hàng loạt.
 * Hỗ trợ tải lại file (.csv/.xlsx/.xls), tải file mẫu, xóa từng dòng hoặc xóa toàn bộ danh sách sinh viên của lớp.
 */
export default function StudentListPreviewModal({
  isOpen,
  classNameLabel,
  students,
  fileName,
  onChange,
  onClose,
}: StudentListPreviewModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);

  const validation = useMemo(() => validateStudentsForRow(students), [students]);
  const invalidSet = useMemo(() => new Set(validation.invalidEmailIndices), [validation.invalidEmailIndices]);
  const dupSet = useMemo(() => new Set(validation.duplicateIndices), [validation.duplicateIndices]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const parsed = await parseStudentFile(file);
      if (parsed.length === 0) {
        alert('Tệp không có dữ liệu sinh viên hợp lệ!');
      } else {
        onChange(parsed, file.name);
      }
    } catch (err: any) {
      console.error('Lỗi đọc file sinh viên:', err);
      alert(err?.message || 'Không thể đọc tệp danh sách sinh viên!');
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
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

  return createPortal(
    <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[10000] p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-4xl w-full shadow-2xl border border-iuh-200 my-auto animate-scale-up text-[#022448] space-y-4 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-iuh-100">
          <div>
            <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Danh Sách Sinh Viên (Tùy Chọn)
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
            Sinh viên chưa có tài khoản sẽ được hệ thống tự động tạo (mật khẩu mặc định <code className="font-mono font-bold">1111</code>) và ghi danh vào lớp.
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
        {validation.errors.length > 0 && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold space-y-0.5">
            {validation.errors.map((err, i) => (
              <div key={i}>❌ {err}</div>
            ))}
          </div>
        )}
        {validation.warnings.length > 0 && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium space-y-0.5">
            {validation.warnings.slice(0, 3).map((w, i) => (
              <div key={i}>⚠️ {w}</div>
            ))}
            {validation.warnings.length > 3 && (
              <div className="text-[10px] italic">... và {validation.warnings.length - 3} cảnh báo trùng lặp khác.</div>
            )}
          </div>
        )}

        {/* Table */}
        <div className="overflow-y-auto flex-1 border border-slate-200 rounded-xl bg-white">
          {students.length > 0 ? (
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="sticky top-0 bg-[#f0f4fc] text-[#022448] font-extrabold border-b border-slate-200 z-10">
                <tr>
                  <th className="px-3 py-2 text-center w-12">STT</th>
                  <th className="px-3 py-2">MSSV</th>
                  <th className="px-3 py-2">Họ và Tên</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2 text-center">Giới tính</th>
                  <th className="px-3 py-2">SĐT</th>
                  <th className="px-3 py-2">Ngày sinh</th>
                  <th className="px-3 py-2">Lớp DN</th>
                  <th className="px-3 py-2 text-center w-12">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((st, idx) => {
                  const isBad = invalidSet.has(idx);
                  const isDup = dupSet.has(idx);
                  return (
                    <tr
                      key={`${st.studentId}-${st.email}-${idx}`}
                      className={isBad ? 'bg-rose-50/70' : isDup ? 'bg-amber-50/70' : 'hover:bg-slate-50'}
                    >
                      <td className="px-3 py-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-1.5 font-mono font-bold text-[#0055c9]">{st.studentId}</td>
                      <td className="px-3 py-1.5 font-semibold">{st.name}</td>
                      <td className={`px-3 py-1.5 font-mono ${isBad ? 'text-rose-600 font-bold' : ''}`}>
                        {st.email || '(trống)'}
                      </td>
                      <td className="px-3 py-1.5 text-center">{st.gender || 'Nam'}</td>
                      <td className="px-3 py-1.5 font-mono">{st.phone || ''}</td>
                      <td className="px-3 py-1.5 font-mono">{st.dob || ''}</td>
                      <td className="px-3 py-1.5">{st.classGroupName || ''}</td>
                      <td className="px-3 py-1.5 text-center">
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
            <div className="py-10 text-center text-xs text-slate-400 font-medium">
              Chưa có sinh viên nào được đính kèm cho lớp này.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-iuh-100">
          <button
            type="button"
            onClick={onClose}
            className="btn-primary px-6 py-2.5 text-xs font-bold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
