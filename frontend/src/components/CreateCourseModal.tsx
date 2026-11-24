import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  classService,
  ClassGroupDto,
  DepartmentDto,
  SemesterDto,
  SubjectDto,
} from '../services/classService';
import ScheduleReviewEditor from './ScheduleReviewEditor';
import {
  ParsedLessonRow,
  getLocalTodayISO,
  sortLessonsChronologically,
  validateScheduleLessons,
} from '../utils/scheduleUtils';

interface CreateCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (created: ClassGroupDto) => void;
  submitLabel?: string;
}

export default function CreateCourseModal({
  isOpen,
  onClose,
  onCreated,
  submitLabel = 'Khởi Tạo Lớp Học Mới',
}: CreateCourseModalProps) {
  const [departmentsList, setDepartmentsList] = useState<DepartmentDto[]>([]);
  const [subjectsList, setSubjectsList] = useState<SubjectDto[]>([]);
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [lecturersList, setLecturersList] = useState<Array<{ id: string; name: string; email: string }>>([]);

  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [newDepartmentCode, setNewDepartmentCode] = useState<string>('');
  const [newDepartmentName, setNewDepartmentName] = useState<string>('');

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [newSubjectCode, setNewSubjectCode] = useState<string>('');
  const [newSubjectName, setNewSubjectName] = useState<string>('');
  const [newSubjectCredits, setNewSubjectCredits] = useState<number>(3);

  const [selectedSemesterOption, setSelectedSemesterOption] = useState<string>('');
  const [newSemesterName, setNewSemesterName] = useState<string>('');
  const [newSemesterStartDate, setNewSemesterStartDate] = useState<string>('');
  const [newSemesterEndDate, setNewSemesterEndDate] = useState<string>('');

  const [newClassGroupName, setNewClassGroupName] = useState<string>('');
  const [newTotalSessions, setNewTotalSessions] = useState<number>(15);
  const [newTotalPeriods, setNewTotalPeriods] = useState<number>(45);
  const [scheduleLessons, setScheduleLessons] = useState<ParsedLessonRow[]>([]);

  const [selectedLecturerId, setSelectedLecturerId] = useState<string>('');
  const [lecturerSearchQuery, setLecturerSearchQuery] = useState<string>('');
  const [isLecturerDropdownOpen, setIsLecturerDropdownOpen] = useState(false);
  const [creatingClass, setCreatingClass] = useState(false);

  const filteredLecturers = useMemo(() => {
    const q = lecturerSearchQuery.toLowerCase().trim();
    if (!q) return lecturersList;
    return lecturersList.filter(
      (l) => l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q)
    );
  }, [lecturersList, lecturerSearchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    Promise.all([
      classService.getDepartments().catch(() => []),
      classService.getSubjects().catch(() => []),
      classService.getSemesters(true).catch(() => []),
      classService.getLecturers().catch(() => []),
    ])
      .then(([depts, sbjs, sems, lecs]) => {
        if (cancelled) return;
        setDepartmentsList(depts);
        setSubjectsList(sbjs);
        setSemestersList(sems);
        setLecturersList(lecs);

        if (depts.length > 0) {
          setSelectedDepartmentId(depts[0].id);
          const filteredSubs = sbjs.filter((s) => s.departmentId === depts[0].id);
          setSelectedSubjectId(filteredSubs.length > 0 ? filteredSubs[0].id : '__NEW__');
        } else {
          setSelectedDepartmentId('__NEW__');
          setSelectedSubjectId('__NEW__');
        }

        const todayStr = getLocalTodayISO();
        const futureSems = sems.filter((s) => s.startDate && s.startDate > todayStr);
        const currentSem = sems.find((s) => s.isCurrent);
        if (currentSem) {
          setSelectedSemesterOption(String(currentSem.id));
        } else if (futureSems.length > 0) {
          setSelectedSemesterOption(String(futureSems[0].id));
        } else if (sems.length > 0) {
          setSelectedSemesterOption(String(sems[0].id));
        } else {
          setSelectedSemesterOption('__NEW__');
        }

        if (lecs.length > 0) {
          setSelectedLecturerId(lecs[0].id);
          setLecturerSearchQuery('');
        }
      })
      .catch((e) => console.error('Lỗi khi tải dữ liệu cho modal tạo lớp:', e));

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!newClassGroupName.trim()) {
      alert('Vui lòng nhập Tên Lớp Học Phần!');
      return;
    }

    const selectedSemObj = semestersList.find((s) => String(s.id) === String(selectedSemesterOption));
    const semStart = selectedSemesterOption === '__NEW__' ? newSemesterStartDate : selectedSemObj?.startDate;
    const semEnd = selectedSemesterOption === '__NEW__' ? newSemesterEndDate : selectedSemObj?.endDate;

    const scheduleValidation = validateScheduleLessons(
      scheduleLessons,
      newTotalSessions || 15,
      newTotalPeriods || (newTotalSessions || 15) * 3,
      semStart,
      semEnd
    );
    if (!scheduleValidation.isValid) {
      alert('Lịch các buổi học chưa hợp lệ:\n- ' + scheduleValidation.errors.join('\n- '));
      return;
    }

    setCreatingClass(true);
    try {
      let targetDeptId = selectedDepartmentId;
      if (selectedDepartmentId === '__NEW__') {
        if (!newDepartmentCode.trim() || !newDepartmentName.trim()) {
          alert('Vui lòng nhập Mã khoa và Tên khoa mới!');
          setCreatingClass(false);
          return;
        }
        const createdDept = await classService.createDepartment(newDepartmentCode.trim(), newDepartmentName.trim());
        targetDeptId = createdDept.id;
      }

      let targetSubjectId = selectedSubjectId;
      if (selectedSubjectId === '__NEW__') {
        if (!newSubjectCode.trim() || !newSubjectName.trim()) {
          alert('Vui lòng nhập Mã môn học và Tên môn học mới!');
          setCreatingClass(false);
          return;
        }
        const createdSub = await classService.createSubject(
          newSubjectCode.trim(),
          newSubjectName.trim(),
          targetDeptId,
          newSubjectCredits || 3
        );
        targetSubjectId = createdSub.id;
      }

      let targetSemesterId: number | undefined;
      if (selectedSemesterOption === '__NEW__') {
        if (!newSemesterName.trim()) {
          alert('Vui lòng nhập Tên Học Kỳ Mới!');
          setCreatingClass(false);
          return;
        }
        const createdSem = await classService.createSemester(
          newSemesterName.trim(),
          newSemesterStartDate || undefined,
          newSemesterEndDate || undefined
        );
        targetSemesterId = createdSem.id;
      } else if (selectedSemesterOption) {
        targetSemesterId = Number(selectedSemesterOption);
      }

      const sortedLessons = sortLessonsChronologically(scheduleLessons);

      const createdClassGroup = await classService.createCourseSection({
        name: newClassGroupName.trim(),
        subjectId: targetSubjectId,
        semesterId: targetSemesterId,
        lecturerId: selectedLecturerId || undefined,
        totalSessions: newTotalSessions || 15,
        totalPeriods: newTotalPeriods || (newTotalSessions || 15) * 3,
        lessons: sortedLessons,
      });

      alert(`Khởi tạo thành công Lớp Học Phần: ${createdClassGroup.name} (${sortedLessons.length} buổi học)!`);
      setNewClassGroupName('');
      setNewSubjectCode('');
      setNewSubjectName('');
      setNewDepartmentCode('');
      setNewDepartmentName('');
      setNewSemesterName('');
      setScheduleLessons([]);
      onCreated(createdClassGroup);
      onClose();
    } catch (err: any) {
      console.error('Lỗi tạo lớp học phần:', err);
      alert(
        err.response?.data?.message ||
          'Không thể tạo lớp học phần mới! (Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau)'
      );
    } finally {
      setCreatingClass(false);
    }
  };

  if (!isOpen) return null;

  const todayStr = getLocalTodayISO();
  const activeSemesterStart =
    selectedSemesterOption === '__NEW__'
      ? newSemesterStartDate
      : semestersList.find((s) => String(s.id) === String(selectedSemesterOption))?.startDate;
  const activeSemesterEnd =
    selectedSemesterOption === '__NEW__'
      ? newSemesterEndDate
      : semestersList.find((s) => String(s.id) === String(selectedSemesterOption))?.endDate;

  return createPortal(
    <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-3xl w-full shadow-2xl border border-iuh-200 my-auto animate-scale-up text-[#022448] space-y-5 max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-iuh-100">
          <div>
            <span className="text-[10px] font-extrabold text-[#0055c9] uppercase tracking-wider bg-[#e5eeff] px-2 py-0.5 rounded border border-[#adc8f5]">
              Quản Trị Viên · Khởi Tạo Học Vụ
            </span>
            <h2 className="text-xl font-black text-[#022448] mt-1 flex items-center gap-2">
              <svg className="w-6 h-6 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Tạo Lớp Học Phần Mới
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-[#022448] p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4 text-xs font-medium overflow-y-auto pr-1 flex-1">
          {/* 1. KHOA */}
          <div className="space-y-1.5">
            <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
              1. Chọn Khoa / Viện (hoặc Tạo mới)
            </label>
            <select
              value={selectedDepartmentId}
              onChange={(e) => {
                const deptId = e.target.value;
                setSelectedDepartmentId(deptId);
                if (deptId === '__NEW__') {
                  if (subjectsList.length > 0) {
                    const exists = subjectsList.some((s) => s.id === selectedSubjectId);
                    if (!exists && selectedSubjectId !== '__NEW__') {
                      setSelectedSubjectId(subjectsList[0].id);
                    }
                  } else {
                    setSelectedSubjectId('__NEW__');
                  }
                } else {
                  const subs = subjectsList.filter((s) => s.departmentId === deptId);
                  setSelectedSubjectId(subs.length > 0 ? subs[0].id : '__NEW__');
                }
              }}
              className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
            >
              {departmentsList.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  🏛️ {dept.name} ({dept.code})
                </option>
              ))}
              <option value="__NEW__" className="text-[#0055c9] font-black">
                ➕ TẠO KHOA MỚI KHÁC...
              </option>
            </select>

            {selectedDepartmentId === '__NEW__' && (
              <div className="p-3.5 bg-[#e5eeff]/60 border border-[#adc8f5] rounded-xl space-y-3 mt-2">
                <div className="text-[11px] font-bold text-[#0055c9]">➕ Thông tin Khoa mới</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã Khoa:</label>
                    <input
                      type="text"
                      placeholder="VD: CNTT, DTVT..."
                      value={newDepartmentCode}
                      onChange={(e) => setNewDepartmentCode(e.target.value)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên Khoa:</label>
                    <input
                      type="text"
                      placeholder="VD: Khoa Công Nghệ Thông Tin"
                      value={newDepartmentName}
                      onChange={(e) => setNewDepartmentName(e.target.value)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. MÔN HỌC */}
          <div className="space-y-1.5">
            <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
              2. Chọn Môn Học Thuộc Khoa (hoặc Tạo mới)
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
            >
              {subjectsList
                .filter((s) => selectedDepartmentId === '__NEW__' || s.departmentId === selectedDepartmentId)
                .map((sbj) => (
                  <option key={sbj.id} value={sbj.id}>
                    📘 {sbj.code} - {sbj.name} ({sbj.credits} tín chỉ)
                  </option>
                ))}
              <option value="__NEW__" className="text-[#0055c9] font-black">
                ➕ TẠO MÔN HỌC MỚI KHÁC...
              </option>
            </select>

            {selectedSubjectId === '__NEW__' && (
              <div className="p-3.5 bg-[#e5eeff]/60 border border-[#adc8f5] rounded-xl space-y-3 mt-2">
                <div className="text-[11px] font-bold text-[#0055c9]">➕ Thông tin Môn học mới</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã Môn Học:</label>
                    <input
                      type="text"
                      placeholder="VD: CS205"
                      value={newSubjectCode}
                      onChange={(e) => setNewSubjectCode(e.target.value)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên Môn Học:</label>
                    <input
                      type="text"
                      placeholder="VD: Công Nghệ Phần Mềm"
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Số Tín Chỉ:</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={newSubjectCredits}
                      onChange={(e) => setNewSubjectCredits(Number(e.target.value) || 3)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3. HỌC KỲ */}
          <div className="space-y-1.5">
            <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
              3. Chọn Học Kỳ (hoặc Tạo mới)
            </label>
            <select
              value={selectedSemesterOption}
              onChange={(e) => setSelectedSemesterOption(e.target.value)}
              className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
            >
              <optgroup label="-- Danh sách Học Kỳ --">
                {semestersList.map((sem) => {
                  const isFuture = sem.startDate && sem.startDate > todayStr;
                  return (
                    <option key={sem.id} value={sem.id}>
                      📅 {sem.name} {sem.startDate ? `(Từ ${sem.startDate})` : ''}{' '}
                      {sem.isCurrent ? ' [Hiện tại]' : isFuture ? ' (Chưa diễn ra)' : ''}
                    </option>
                  );
                })}
              </optgroup>
              <option value="__NEW__" className="text-[#0055c9] font-black">
                ➕ TẠO HỌC KỲ MỚI KHÁC...
              </option>
            </select>

            {selectedSemesterOption === '__NEW__' && (
              <div className="p-3.5 bg-[#e5eeff]/60 border border-[#adc8f5] rounded-xl space-y-3 mt-2">
                <div className="text-[11px] font-bold text-[#0055c9]">➕ Thông tin Học kỳ mới</div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên Học Kỳ mới:</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: HK1-2027"
                    value={newSemesterName}
                    onChange={(e) => setNewSemesterName(e.target.value)}
                    className="input-field bg-white font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Ngày bắt đầu:</label>
                    <input
                      type="date"
                      value={newSemesterStartDate}
                      onChange={(e) => setNewSemesterStartDate(e.target.value)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Ngày kết thúc:</label>
                    <input
                      type="date"
                      value={newSemesterEndDate}
                      onChange={(e) => setNewSemesterEndDate(e.target.value)}
                      className="input-field bg-white font-bold"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4. TÊN LỚP HỌC PHẦN */}
          <div className="space-y-1.5">
            <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
              4. Tên Lớp Học Phần (Không trùng trong cùng môn & học kỳ)
            </label>
            <input
              type="text"
              placeholder="Ví dụ: DHKTPM18A - Nhóm 1, Lớp Thứ 2 Ca 1..."
              value={newClassGroupName}
              onChange={(e) => setNewClassGroupName(e.target.value)}
              className="input-field font-bold"
              required
            />
          </div>

          {/* 5. TỔNG SỐ BUỔI HỌC & TỔNG SỐ TIẾT HỌC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
                5a. Tổng Số Buổi Học
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={newTotalSessions}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  setNewTotalSessions(val);
                  setNewTotalPeriods(val * 3);
                }}
                className="input-field font-bold bg-[#f8fafc]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
                5b. Tổng Số Tiết Học (VD: 10 buổi → 30 tiết)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={newTotalPeriods}
                onChange={(e) => setNewTotalPeriods(Math.max(1, Number(e.target.value) || 1))}
                className="input-field font-bold bg-[#f8fafc]"
              />
            </div>
          </div>

          {/* 6. CHỌN GIẢNG VIÊN */}
          <div className="space-y-1.5 relative">
            <label className="block font-extrabold text-[#022448] uppercase tracking-wider">
              6. Chọn Giảng Viên Phụ Trách
            </label>
            <div
              onClick={() => setIsLecturerDropdownOpen(!isLecturerDropdownOpen)}
              className="input-field font-bold bg-[#f0f4fc] cursor-pointer flex items-center justify-between py-2.5 px-3 border border-[#adc8f5] hover:border-[#0055c9] transition-all rounded-xl shadow-sm"
            >
              {(() => {
                const selectedLec = lecturersList.find((l) => l.id === selectedLecturerId);
                return selectedLec ? (
                  <div className="flex items-center gap-2 overflow-hidden text-[#022448]">
                    <span className="text-sm">👨‍🏫</span>
                    <span className="font-bold truncate">{selectedLec.name}</span>
                    <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">({selectedLec.email})</span>
                  </div>
                ) : (
                  <span className="text-slate-400 font-medium">-- Click để chọn giảng viên --</span>
                );
              })()}
              <svg
                className={`w-4 h-4 text-[#0055c9] transition-transform duration-200 ${
                  isLecturerDropdownOpen ? 'rotate-180' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </div>

            {isLecturerDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-iuh-200 rounded-2xl shadow-2xl z-[1000] p-2 space-y-2">
                <input
                  type="text"
                  placeholder="🔍 Nhập từ khóa tên/email để lọc..."
                  value={lecturerSearchQuery}
                  onChange={(e) => setLecturerSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full text-xs font-bold bg-[#f8fafc] border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#0055c9]"
                />
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 pr-1">
                  {filteredLecturers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 font-medium">
                      Không tìm thấy giảng viên phù hợp
                    </div>
                  ) : (
                    filteredLecturers.map((lec) => {
                      const isSelected = lec.id === selectedLecturerId;
                      return (
                        <button
                          key={lec.id}
                          type="button"
                          onClick={() => {
                            setSelectedLecturerId(lec.id);
                            setIsLecturerDropdownOpen(false);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between transition-colors ${
                            isSelected ? 'bg-[#e5eeff] font-extrabold text-[#0055c9]' : 'hover:bg-slate-50 text-[#022448]'
                          }`}
                        >
                          <div>
                            <p className="font-bold">{lec.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{lec.email}</p>
                          </div>
                          {isSelected && <span className="text-[11px] font-black text-[#0055c9]">✓</span>}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 7. UPLOAD & REVIEW EXCEL LỊCH BUỔI HỌC */}
          <ScheduleReviewEditor
            lessons={scheduleLessons}
            onChange={setScheduleLessons}
            totalSessions={newTotalSessions}
            totalPeriods={newTotalPeriods}
            semesterStartDate={activeSemesterStart}
            semesterEndDate={activeSemesterEnd}
          />
        </div>

        {/* Modal Actions */}
        <div className="flex gap-3 pt-4 border-t border-iuh-100">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5 text-xs font-bold">
            Hủy Bỏ
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={creatingClass}
            className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
          >
            {creatingClass ? 'Đang Khởi Tạo...' : submitLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
