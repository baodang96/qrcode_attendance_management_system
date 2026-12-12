import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../services/api';
import { DepartmentDto, NominalClassDto } from '../services/classService';

export interface EditableImportUserRow {
  studentCode: string;
  name: string;
  email: string;
  password: string;
  role: 'STUDENT' | 'LECTURER' | 'ADMIN' | string;
  gender: 'Nam' | 'Nữ' | string;
  phone: string;
  dob: string;
  classGroupId: string;
  departmentId: string;
}

interface UserImportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: () => void;
  departments: DepartmentDto[];
  nominalClasses: NominalClassDto[];
  existingEmails: string[];
  existingStudentCodes: string[];
}

const EMAIL_REGEX = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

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

function isValidDobInput(raw?: string): boolean {
  const str = (raw || '').trim();
  if (!str) return true;
  let d = 0, m = 0, y = 0;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    [d, m, y] = str.split('/').map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    [y, m, d] = str.split('-').map(Number);
  } else {
    return false;
  }
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() + 1 === m && dt.getDate() === d;
}

export default function UserImportPreviewModal({
  isOpen,
  onClose,
  onImported,
  departments,
  nominalClasses,
  existingEmails,
  existingStudentCodes,
}: UserImportPreviewModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rows, setRows] = useState<EditableImportUserRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [serverResult, setServerResult] = useState<{
    importedCount: number;
    failedCount: number;
    totalRows: number;
    errors: string[];
    message: string;
  } | null>(null);

  const existingEmailSet = useMemo(
    () => new Set(existingEmails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
    [existingEmails]
  );
  const existingCodeSet = useMemo(
    () => new Set(existingStudentCodes.map((c) => c.trim().toLowerCase()).filter(Boolean)),
    [existingStudentCodes]
  );

  // Per-row live validation
  const rowErrors = useMemo(() => {
    const emailCounts = new Map<string, number>();
    const codeCounts = new Map<string, number>();
    rows.forEach((r) => {
      const em = r.email.trim().toLowerCase();
      if (em) emailCounts.set(em, (emailCounts.get(em) || 0) + 1);
      const sc = r.studentCode.trim().toLowerCase();
      if (sc) codeCounts.set(sc, (codeCounts.get(sc) || 0) + 1);
    });

    return rows.map((r) => {
      const errs: string[] = [];
      const name = r.name.trim();
      const email = r.email.trim();
      const emailLower = email.toLowerCase();
      const code = r.studentCode.trim();
      const codeLower = code.toLowerCase();
      const pwd = (r.password || '1111').trim();

      if (!name) errs.push('Thiếu họ tên');
      if (!email || !EMAIL_REGEX.test(email)) {
        errs.push('Email không hợp lệ');
      } else if (existingEmailSet.has(emailLower)) {
        errs.push('Email đã tồn tại trong hệ thống');
      } else if ((emailCounts.get(emailLower) || 0) > 1) {
        errs.push('Email bị trùng trong danh sách');
      }

      if (code) {
        if (existingCodeSet.has(codeLower)) {
          errs.push('Mã ND đã tồn tại trong hệ thống');
        } else if ((codeCounts.get(codeLower) || 0) > 1) {
          errs.push('Mã ND bị trùng trong danh sách');
        }
      }

      if (pwd.length < 4) errs.push('Mật khẩu < 4 ký tự');
      if (!['STUDENT', 'LECTURER', 'ADMIN'].includes(r.role)) errs.push('Vai trò không hợp lệ');
      if (!isValidDobInput(r.dob)) errs.push('Ngày sinh sai định dạng');

      return errs;
    });
  }, [rows, existingEmailSet, existingCodeSet]);

  const invalidRowCount = useMemo(
    () => rowErrors.filter((errs) => errs.length > 0).length,
    [rowErrors]
  );

  const handleClose = () => {
    setErrorMsg('');
    setServerResult(null);
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    setErrorMsg('');
    try {
      const response = await api.get('/admin/users/import-template', {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'mau_nhap_danh_sach_nguoi_dung.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể tải tệp Excel mẫu!');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleParseFile = async (file: File) => {
    setParsing(true);
    setErrorMsg('');
    setServerResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{ rows: EditableImportUserRow[] }>(
        '/admin/users/import-excel/preview',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      const parsed = (res.data?.rows || []).map((r) => ({
        studentCode: r.studentCode || '',
        name: r.name || '',
        email: r.email || '',
        password: r.password || '1111',
        role: (['STUDENT', 'LECTURER', 'ADMIN'].includes(r.role) ? r.role : 'STUDENT') as EditableImportUserRow['role'],
        gender: r.gender === 'Nữ' ? 'Nữ' : 'Nam',
        phone: r.phone || '',
        dob: formatDobToDDMMYYYY(r.dob),
        classGroupId: r.classGroupId || '',
        departmentId: r.departmentId || '',
      }));
      setRows(parsed);
      setFileName(file.name);
      if (parsed.length === 0) {
        setErrorMsg('Không tìm thấy dòng dữ liệu người dùng nào trong tệp Excel.');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể đọc tệp Excel. Vui lòng kiểm tra định dạng .xlsx/.xls.');
    } finally {
      setParsing(false);
    }
  };

  const handleFieldChange = (index: number, field: keyof EditableImportUserRow, value: string) => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const updated = { ...row, [field]: value };
        if (field === 'role' && value !== 'STUDENT') {
          updated.classGroupId = '';
        }
        if (field === 'classGroupId' && value && !updated.departmentId) {
          const matched = nominalClasses.find((nc) => String(nc.id) === value);
          if (matched?.departmentId) {
            updated.departmentId = String(matched.departmentId);
          }
        }
        return updated;
      })
    );
    setServerResult(null);
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        studentCode: '',
        name: '',
        email: '',
        password: '1111',
        role: 'STUDENT',
        gender: 'Nam',
        phone: '',
        dob: '',
        classGroupId: '',
        departmentId: '',
      },
    ]);
    setServerResult(null);
  };

  const handleRemoveRow = (index: number) => {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
    setServerResult(null);
  };

  const handleClearAll = () => {
    setRows([]);
    setFileName('');
    setErrorMsg('');
    setServerResult(null);
  };

  const handleConfirmImport = async () => {
    if (rows.length === 0 || invalidRowCount > 0) return;
    setSubmitting(true);
    setErrorMsg('');
    setServerResult(null);
    try {
      const res = await api.post('/admin/users/import-batch', rows);
      const data = res.data;
      setServerResult(data);
      if (data?.importedCount > 0) {
        onImported();
      }
      if (data?.failedCount === 0) {
        alert(data.message || `Đã nhập thành công ${data.importedCount} người dùng!`);
        handleClearAll();
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể nhập danh sách người dùng!');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-5 animate-fade-in">
      <div className="bg-white rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl border border-iuh-200 animate-scale-up text-[#022448] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wider mb-1.5">
              Nhập Danh Sách Người Dùng
            </span>
            <h2 className="text-lg sm:text-xl font-black text-[#022448]">
              Xem trước & chỉnh sửa danh sách ({rows.length} người dùng)
            </h2>
            {fileName ? (
              <p className="text-xs text-slate-500 font-mono mt-0.5">📄 {fileName}</p>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                Tải lên tệp Excel (.xlsx/.xls) theo file mẫu hoặc thêm dòng trực tiếp để nhập hàng loạt vào bảng users.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-[#022448] text-lg font-bold p-1 cursor-pointer"
            title="Đóng"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-hidden flex flex-col gap-3.5">
          {/* Toolbar */}
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
            <p className="text-xs text-slate-600 font-medium">
              Bạn có thể chỉnh sửa trực tiếp từng ô dữ liệu trên bảng (ngày sinh định dạng <span className="font-mono font-bold">dd/MM/yyyy</span>, mật khẩu mặc định <span className="font-mono font-bold">1111</span>).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                disabled={downloadingTemplate}
                className="px-3.5 py-1.5 rounded-full bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>↓</span>
                {downloadingTemplate ? 'Đang tải...' : 'Tải File Mẫu (.xlsx)'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={parsing}
                className="px-3.5 py-1.5 rounded-full bg-[#0055c9] hover:bg-[#00419e] text-white text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
              >
                <span>📄</span>
                {parsing ? 'Đang đọc file...' : 'Tải / Thay File Excel'}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleParseFile(f);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={handleAddRow}
                className="px-3.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-[#0055c9] border border-blue-200 text-xs font-bold transition-all cursor-pointer"
              >
                + Thêm dòng
              </button>

              {rows.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition-all cursor-pointer"
                >
                  🗑 Xóa DS
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {serverResult && serverResult.errors && serverResult.errors.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
              <p className="font-extrabold">{serverResult.message}</p>
              <div className="max-h-24 overflow-y-auto space-y-0.5 pl-2">
                {serverResult.errors.map((err, i) => (
                  <p key={i} className="text-[11px] text-rose-700">• {err}</p>
                ))}
              </div>
            </div>
          )}

          {/* Editable Table or Empty Dropzone */}
          <div className="overflow-auto max-h-[460px] border border-slate-200 rounded-2xl bg-white">
            {rows.length > 0 ? (
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 bg-[#dfeaff] text-[#022448] font-extrabold border-b border-blue-200 z-10">
                  <tr>
                    <th className="px-2 py-2.5 text-center w-10">STT</th>
                    <th className="px-2 py-2.5 min-w-[105px]">Mã ND</th>
                    <th className="px-2 py-2.5 min-w-[155px]">Họ và Tên (*)</th>
                    <th className="px-2 py-2.5 min-w-[200px]">Email (*)</th>
                    <th className="px-2 py-2.5 min-w-[95px]">Mật khẩu</th>
                    <th className="px-2 py-2.5 min-w-[110px]">Vai trò</th>
                    <th className="px-2 py-2.5 w-20 text-center">Giới tính</th>
                    <th className="px-2 py-2.5 min-w-[110px]">SĐT</th>
                    <th className="px-2 py-2.5 min-w-[115px]">Ngày sinh (dd/MM/yyyy)</th>
                    <th className="px-2 py-2.5 min-w-[135px]">Lớp DN</th>
                    <th className="px-2 py-2.5 min-w-[155px]">Khoa / Viện</th>
                    <th className="px-2 py-2.5 text-center w-10">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, idx) => {
                    const errs = rowErrors[idx] || [];
                    const hasErr = errs.length > 0;
                    const emailErr = errs.some((e) => e.includes('Email'));
                    const codeErr = errs.some((e) => e.includes('Mã ND'));
                    const nameErr = errs.some((e) => e.includes('họ tên'));
                    const pwdErr = errs.some((e) => e.includes('Mật khẩu'));
                    const dobErr = errs.some((e) => e.includes('Ngày sinh'));

                    return (
                      <tr
                        key={idx}
                        title={hasErr ? errs.join(' • ') : undefined}
                        className={hasErr ? 'bg-rose-50/70 hover:bg-rose-100/60' : 'hover:bg-slate-50'}
                      >
                        <td className="px-2 py-1.5 text-center font-bold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={row.studentCode}
                            onChange={(e) => handleFieldChange(idx, 'studentCode', e.target.value)}
                            placeholder="VD: SV001"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-mono font-bold text-[#0055c9] focus:outline-none focus:border-[#0055c9] ${
                              codeErr ? 'border-rose-400 text-rose-600' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                            placeholder="Họ và tên"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-semibold text-[#022448] focus:outline-none focus:border-[#0055c9] ${
                              nameErr ? 'border-rose-400' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="email"
                            value={row.email}
                            onChange={(e) => handleFieldChange(idx, 'email', e.target.value)}
                            placeholder="email@iuh.edu.vn"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-mono focus:outline-none focus:border-[#0055c9] ${
                              emailErr ? 'border-rose-400 text-rose-600 font-bold' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={row.password}
                            onChange={(e) => handleFieldChange(idx, 'password', e.target.value)}
                            placeholder="1111"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-mono focus:outline-none focus:border-[#0055c9] ${
                              pwdErr ? 'border-rose-400 text-rose-600 font-bold' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <select
                            value={row.role}
                            onChange={(e) => handleFieldChange(idx, 'role', e.target.value)}
                            className="w-full px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-bold cursor-pointer focus:outline-none focus:border-[#0055c9]"
                          >
                            <option value="STUDENT">STUDENT</option>
                            <option value="LECTURER">LECTURER</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                        <td className="px-1.5 py-1.5">
                          <select
                            value={row.gender === 'Nữ' ? 'Nữ' : 'Nam'}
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
                            value={row.phone}
                            onChange={(e) => handleFieldChange(idx, 'phone', e.target.value)}
                            placeholder="090..."
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono focus:outline-none focus:border-[#0055c9]"
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={row.dob}
                            onChange={(e) => handleFieldChange(idx, 'dob', e.target.value)}
                            placeholder="dd/MM/yyyy"
                            className={`w-full px-2 py-1 rounded-lg border bg-white font-mono text-center focus:outline-none focus:border-[#0055c9] ${
                              dobErr ? 'border-rose-400 text-rose-600 font-bold' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          {row.role === 'STUDENT' ? (
                            <select
                              value={row.classGroupId}
                              onChange={(e) => handleFieldChange(idx, 'classGroupId', e.target.value)}
                              className="w-full px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold cursor-pointer focus:outline-none focus:border-[#0055c9]"
                            >
                              <option value="">-- Để trống --</option>
                              {nominalClasses.map((nc) => (
                                <option key={nc.id} value={String(nc.id)}>
                                  {nc.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="text-center text-slate-300 font-bold">-</div>
                          )}
                        </td>
                        <td className="px-1.5 py-1.5">
                          <select
                            value={row.departmentId}
                            onChange={(e) => handleFieldChange(idx, 'departmentId', e.target.value)}
                            className="w-full px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold cursor-pointer focus:outline-none focus:border-[#0055c9]"
                          >
                            <option value="">-- Để trống --</option>
                            {departments.map((d) => (
                              <option key={d.id} value={String(d.id)}>
                                {d.name} ({d.code})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-1.5 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(idx)}
                            className="p-1 text-rose-500 hover:bg-rose-100 rounded-lg cursor-pointer"
                            title="Xóa dòng này"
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
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleParseFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`h-full min-h-[240px] flex flex-col items-center justify-center p-8 text-center cursor-pointer transition-colors ${
                  isDragging ? 'bg-blue-50' : 'bg-white hover:bg-slate-50/70'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0055c9] flex items-center justify-center mb-3 text-xl">
                  📄
                </div>
                <p className="text-sm font-extrabold text-[#022448]">
                  Kéo thả tệp Excel (.xlsx, .xls) vào đây hoặc nhấn để chọn tệp
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-md">
                  Sau khi tải tệp lên, toàn bộ dữ liệu sẽ hiển thị tại đây để bạn kiểm tra và chỉnh sửa từng ô trước khi lưu vào hệ thống.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
          <div>
            {rows.length > 0 && invalidRowCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                 Có {invalidRowCount} dòng lỗi (di chuột vào dòng đỏ để xem chi tiết)
              </span>
            ) : rows.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                ✓ {rows.length} người dùng hợp lệ, sẵn sàng nhập vào hệ thống
              </span>
            ) : (
              <span className="text-xs text-slate-400 font-medium">
                Chưa có dữ liệu người dùng nào
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="btn-secondary px-5 py-2 text-xs font-bold"
            >
              Hủy Bỏ
            </button>
            <button
              type="button"
              disabled={submitting || rows.length === 0 || invalidRowCount > 0}
              onClick={handleConfirmImport}
              className="btn-primary px-5 py-2 text-xs font-bold shadow-md disabled:opacity-50"
            >
              {submitting ? 'Đang Nhập...' : `Nhập Vào Hệ Thống (${rows.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
