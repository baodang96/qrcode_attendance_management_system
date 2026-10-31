import { useEffect, useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAuth } from '../contexts/AuthContext';
import { sessionService, SessionResponse } from '../services/sessionService';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';
import { classService, ClassGroupDto, StudentDto, SemesterDto, CourseDto, DepartmentDto, SubjectDto } from '../services/classService';
import { scoreService, ScoreConfig, StudentScoreSummary, ClassScoreStatistics } from '../services/scoreService';
import { downloadStudentTemplate, parseStudentCSV } from '../utils/fileUtils';

export default function Dashboard() {
  const { user } = useAuth();

  if (user?.role === 'STUDENT') return <StudentDashboard />;
  return <AdminDashboard />;
}

function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';

  // Primary Data States
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  const [classSearchQuery, setClassSearchQuery] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  // Detail Data States for Selected Class Group
  const [selectedClassStudents, setSelectedClassStudents] = useState<StudentDto[]>([]);
  const [selectedClassSessions, setSelectedClassSessions] = useState<SessionResponse[]>([]);
  const [scoreConfig, setScoreConfig] = useState<ScoreConfig | null>(null);
  const [scoreStats, setScoreStats] = useState<ClassScoreStatistics | null>(null);

  // UI Loading & File States
  const [loading, setLoading] = useState(true);
  const [loadingClassDetail, setLoadingClassDetail] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Admin Create Class Group Modal States
  const [showCreateClassModal, setShowCreateClassModal] = useState(false);
  const [departmentsList, setDepartmentsList] = useState<DepartmentDto[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [newDepartmentCode, setNewDepartmentCode] = useState<string>('');
  const [newDepartmentName, setNewDepartmentName] = useState<string>('');

  const [subjectsList, setSubjectsList] = useState<SubjectDto[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [newSubjectCode, setNewSubjectCode] = useState<string>('');
  const [newSubjectName, setNewSubjectName] = useState<string>('');
  const [newSubjectCredits, setNewSubjectCredits] = useState<number>(3);

  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemesterOption, setSelectedSemesterOption] = useState<string>('');
  const [newSemesterName, setNewSemesterName] = useState<string>('');
  const [newSemesterStartDate, setNewSemesterStartDate] = useState<string>('');
  const [newSemesterEndDate, setNewSemesterEndDate] = useState<string>('');

  const [newClassGroupName, setNewClassGroupName] = useState<string>('');
  const [newTotalSessions, setNewTotalSessions] = useState<number>(15);

  const [lecturersList, setLecturersList] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [selectedLecturerId, setSelectedLecturerId] = useState<string>('');
  const [lecturerSearchQuery, setLecturerSearchQuery] = useState<string>('');
  const [isLecturerDropdownOpen, setIsLecturerDropdownOpen] = useState(false);
  const [creatingClass, setCreatingClass] = useState(false);

  // 1. Fetch Class Groups & Build Semester List on Mount
  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [groups, semsData] = await Promise.all([
        classService.getClassGroups(),
        classService.getSemesters().catch(() => []),
      ]);
      setClassGroups(groups);
      setSemestersList(semsData);

      // Extract & sort unique semesters
      const groupSemesters = groups.map((cg) => cg.semester).filter((s): s is string => !!s);
      let extractedSemesters: string[];
      if (isAdmin) {
        const apiSemesters = semsData.map((s) => s.name);
        extractedSemesters = Array.from(new Set([...apiSemesters, ...groupSemesters]));
      } else {
        // Giảng viên: chỉ load học kì mà bản thân có dữ liệu học phần
        extractedSemesters = Array.from(new Set(groupSemesters));
      }

      // Sort semesters chronologically by start date
      extractedSemesters.sort((a, b) => {
        const semA = semsData.find((s) => s.name === a);
        const semB = semsData.find((s) => s.name === b);
        if (semA?.startDate && semB?.startDate) {
          return semA.startDate.localeCompare(semB.startDate);
        }
        return a.localeCompare(b);
      });

      if (extractedSemesters.length === 0 && semsData.length > 0 && isAdmin) {
        extractedSemesters = semsData.map((s) => s.name);
      }

      setSemesters(extractedSemesters);

      // Default to current semester if found in extractedSemesters, else latest or first
      const currentSem = semsData.find((s) => s.isCurrent);
      const defaultSemester = (currentSem && extractedSemesters.includes(currentSem.name))
        ? currentSem.name
        : (extractedSemesters[extractedSemesters.length - 1] || extractedSemesters[0] || '');
      setSelectedSemester(defaultSemester);

      // Preselect the first class in that current semester
      const defaultGroup = groups.find(
        (cg) => (cg.semester || '') === defaultSemester
      );
      if (defaultGroup) {
        setSelectedClassId(defaultGroup.id);
      } else if (groups.length > 0) {
        setSelectedClassId(groups[0].id);
      }
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu lớp học phần:', err);
    } finally {
      setLoading(false);
    }
  };

  // 2. Fetch Selected Class Group Detail Data whenever selectedClassId changes
  useEffect(() => {
    if (!selectedClassId) {
      setSelectedClassStudents([]);
      setSelectedClassSessions([]);
      setScoreConfig(null);
      setScoreStats(null);
      return;
    }

    setLoadingClassDetail(true);
    Promise.all([
      classService.getClassGroupStudents(selectedClassId).catch(() => []),
      sessionService.getSessionsByClassGroup(selectedClassId).catch(() => []),
      scoreService.getScoreConfig(selectedClassId).catch(() => null),
      scoreService.getClassStatistics(selectedClassId).catch(() => null),
    ])
      .then(([studentsData, sessionsData, configData, statsData]) => {
        const studentsList = studentsData || [];
        const formattedSessions = (sessionsData || []).map((s) => sessionService.checkAndUpdateStatus(s));
        setSelectedClassStudents(studentsList);
        setSelectedClassSessions(formattedSessions);
        setScoreConfig(configData);
        setScoreStats(statsData);
      })
      .finally(() => setLoadingClassDetail(false));
  }, [selectedClassId]);

  // 30-second periodic check for active sessions expiration on Dashboard
  useEffect(() => {
    if (!selectedClassId) return;

    const checkExpiry30s = () => {
      setSelectedClassSessions((prev) => {
        let hasChanges = false;
        const updated = prev.map((s) => {
          if ((s.status === 'ACTIVE' || s.status === 'REOPENED') && sessionService.isExpired(s)) {
            hasChanges = true;
            const newStatus = s.status === 'REOPENED' ? ('CLOSED' as const) : ('EXPIRED' as const);
            return { ...s, status: newStatus, endedAt: s.qrExpiresAt };
          }
          return s;
        });
        return hasChanges ? updated : prev;
      });
    };

    checkExpiry30s();
    const interval30s = setInterval(checkExpiry30s, 30000);
    return () => clearInterval(interval30s);
  }, [selectedClassId]);

  const handleSemesterChange = (newSemester: string) => {
    setSelectedSemester(newSemester);
    const groupsInNewSemester = classGroups.filter(
      (cg) => (cg.semester || 'HK2 (2025-2026)') === newSemester
    );
    if (groupsInNewSemester.length > 0) {
      setSelectedClassId(groupsInNewSemester[0].id);
    } else {
      setSelectedClassId(null);
    }
  };

  const filteredLecturers = useMemo(() => {
    const q = lecturerSearchQuery.toLowerCase().trim();
    if (!q) return lecturersList;
    return lecturersList.filter(
      (l) => l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q)
    );
  }, [lecturersList, lecturerSearchQuery]);

  const openCreateClassModal = async () => {
    setShowCreateClassModal(true);
    try {
      const [depts, sbjs, sems, lecs] = await Promise.all([
        classService.getDepartments().catch(() => []),
        classService.getSubjects().catch(() => []),
        classService.getSemesters().catch(() => []),
        classService.getLecturers().catch(() => []),
      ]);

      setDepartmentsList(depts);
      setSubjectsList(sbjs);
      setSemestersList(sems);
      setLecturersList(lecs);

      if (depts.length > 0) {
        setSelectedDepartmentId(depts[0].id);
        const filteredSubs = sbjs.filter((s) => s.departmentId === depts[0].id);
        if (filteredSubs.length > 0) {
          setSelectedSubjectId(filteredSubs[0].id);
        } else {
          setSelectedSubjectId('__NEW__');
        }
      } else {
        setSelectedDepartmentId('__NEW__');
        setSelectedSubjectId('__NEW__');
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const futureSems = sems.filter(
        (s) => s.startDate && s.startDate > todayStr
      );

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
    } catch (e) {
      console.error('Lỗi khi tải dữ liệu cho modal tạo lớp:', e);
    }
  };

  const handleCreateClassGroupSubmit = async () => {
    if (!newClassGroupName.trim()) {
      alert('Vui lòng nhập Tên Lớp Học Phần!');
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

      const createdClassGroup = await classService.createCourseSection({
        name: newClassGroupName.trim(),
        subjectId: targetSubjectId,
        semesterId: targetSemesterId,
        lecturerId: selectedLecturerId || undefined,
        totalSessions: newTotalSessions || 15,
      });

      alert(`Khởi tạo thành công Lớp Học Phần: ${createdClassGroup.name}!`);
      setShowCreateClassModal(false);
      setNewClassGroupName('');
      setNewSubjectCode('');
      setNewSubjectName('');
      setNewDepartmentCode('');
      setNewDepartmentName('');
      setNewSemesterName('');

      const groups = await classService.getClassGroups();
      setClassGroups(groups);
      setSelectedClassId(createdClassGroup.id);
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || 'Không thể tạo lớp học phần mới! (Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau)');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!selectedFile) return;
    setUploading(true);

    try {
      const text = await selectedFile.text();
      const parsedStudents = parseStudentCSV(text);

      if (parsedStudents.length === 0) {
        alert('Tệp không có dữ liệu hợp lệ hoặc không đúng định dạng mẫu!');
        setUploading(false);
        return;
      }

      navigate('/import-review', {
        state: {
          students: parsedStudents,
          fileName: selectedFile.name,
        },
      });
    } catch (error) {
      console.error('Lỗi khi đọc tệp:', error);
      alert('Không thể đọc dữ liệu từ tệp đã chọn!');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải tổng quan hệ thống...
        </div>
      </div>
    );
  }

  // Filtering classes by selected semester & search query (search by courseCode, name, or courseName)
  const classGroupsInSemester = classGroups.filter(
    (cg) => (cg.semester || 'HK2 (2025-2026)') === selectedSemester
  );

  const filteredClassGroups = classGroupsInSemester.filter(
    (cg) =>
      cg.name.toLowerCase().includes(classSearchQuery.toLowerCase()) ||
      cg.courseCode.toLowerCase().includes(classSearchQuery.toLowerCase()) ||
      cg.courseName.toLowerCase().includes(classSearchQuery.toLowerCase())
  );

  const selectedClassGroup = classGroups.find((cg) => cg.id === selectedClassId);

  // Statistics calculation for selected class
  const totalStudentsCount = selectedClassStudents.length;

  let averageAttendanceRate = '100';
  if (selectedClassSessions.length > 0) {
    const totalAttended = selectedClassSessions.reduce((sum, s) => sum + (s.attendanceCount || 0), 0);
    const totalExpected = selectedClassSessions.reduce((sum, s) => sum + (s.enrolledCount || 0), 0);
    if (totalExpected > 0) {
      averageAttendanceRate = ((totalAttended / totalExpected) * 100).toFixed(1);
    }
  } else if (selectedClassStudents.length > 0) {
    const sumRate = selectedClassStudents.reduce((acc, st) => {
      const attended = st.attendedCount ?? 0;
      const total = st.totalSessions ?? 0;
      return acc + (total > 0 ? (attended / total) * 100 : 100);
    }, 0);
    averageAttendanceRate = (sumRate / selectedClassStudents.length).toFixed(1);
  }

  const isScoringEnabled = scoreConfig?.enabled === true;
  let averageScoreText = 'Chưa bật tính điểm tự động';
  if (isScoringEnabled) {
    if (scoreStats?.overallAverageScore != null) {
      averageScoreText = `${scoreStats.overallAverageScore.toFixed(1)} / 10`;
    } else {
      averageScoreText = '10.0 / 10';
    }
  }

  const courseTotal = selectedClassGroup?.totalSessions || 15;
  const atRiskStudents = selectedClassStudents.filter((st) => {
    const sessionsHeld = st.totalSessions ?? 0;
    const attended = st.attendedCount ?? 0;
    const missedCount = Math.max(0, sessionsHeld - attended);
    const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));
    return safetyRate < 80 || st.examBanned === true;
  });
  const riskCount = atRiskStudents.length;

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            CỔNG HỌC VỤ IUH · {isAdmin ? 'QUẢN TRỊ VIÊN HỆ THỐNG' : 'BÀN LÀM VIỆC GIẢNG VIÊN'}
          </div>
          <h1 className="page-title text-2xl font-black text-[#022448]">Tổng Quan Lớp Học Phần & Điểm Danh</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Chọn học kỳ và lớp học phần để xem chỉ số thống kê, sĩ số sinh viên, điểm chuyên cần và lịch sử phiên điểm danh.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => alert('Đã bắt đầu đồng bộ dữ liệu ERP IUH...')}
            className="btn-secondary text-xs py-2.5 px-3.5 flex items-center gap-1.5"
          >
            <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Đồng Bộ ERP
          </button>

          {isAdmin && (
            <>
              <button
                onClick={openCreateClassModal}
                className="btn-accent text-xs py-2.5 px-3.5 flex items-center gap-1.5 shadow-md"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Tạo Lớp Học Mới
              </button>

              <button
                onClick={() => downloadStudentTemplate()}
                className="btn-secondary text-xs py-2.5 px-3.5 flex items-center gap-1.5"
              >
                <svg className="w-4 h-4 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                File Mẫu (.csv/.xlsx)
              </button>
            </>
          )}

          <button
            onClick={() => navigate('/sessions')}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2 shadow-md"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Tạo Phiên Điểm Danh QR
          </button>
        </div>
      </div>

      {/* Main Grid: Left Column (Semester Dropdown & Class Search List) + Right Section (Stats Cards & Sessions List) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* COLUMN 1: Semester Selector & Class List Sidebar */}
        <div className="space-y-4">
          {/* Semester Selector */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Chọn Học Kỳ
            </label>
            <div className="relative">
              <select
                value={selectedSemester}
                onChange={(e) => handleSemesterChange(e.target.value)}
                className="w-full text-xs font-black text-[#022448] bg-[#f0f4fc] border border-iuh-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0055c9] cursor-pointer appearance-none pr-8"
              >
                {semesters.map((sem) => {
                  const semInfo = semestersList.find((s) => s.name === sem);
                  const isCurrent = semInfo?.isCurrent;
                  const todayStr = new Date().toISOString().split('T')[0];
                  const isFuture = !!(semInfo?.startDate && semInfo.startDate > todayStr);
                  return (
                    <option key={sem} value={sem}>
                      📅 {sem} {isCurrent ? ' [Hiện tại]' : isFuture ? ' (Chưa diễn ra)' : ''}
                    </option>
                  );
                })}
              </select>
              <svg className="w-4 h-4 text-[#0055c9] absolute right-2.5 top-3 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>

          {/* Search Bar for Class List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Lớp Học Phần ({filteredClassGroups.length})
              </h2>
              {isAdmin && (
                <button
                  onClick={openCreateClassModal}
                  className="text-[11px] font-extrabold text-[#0055c9] hover:underline flex items-center gap-1"
                >
                  + Tạo lớp mới
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Tìm mã HP, tên lớp..."
                value={classSearchQuery}
                onChange={(e) => setClassSearchQuery(e.target.value)}
                className="w-full text-xs font-medium pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0055c9] bg-white shadow-sm"
              />
              <svg className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Class List */}
          <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-2 space-y-2 max-h-[520px] overflow-y-auto">
            {filteredClassGroups.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 font-medium">
                Không tìm thấy lớp học phần nào thuộc {selectedSemester} phù hợp.
              </div>
            ) : (
              filteredClassGroups.map((cg) => {
                const isSelected = cg.id === selectedClassId;

                return (
                  <button
                    key={cg.id}
                    onClick={() => setSelectedClassId(cg.id)}
                    className={`w-full text-left p-3.5 rounded-xl transition-all flex flex-col gap-1.5 relative overflow-hidden border ${
                      isSelected
                        ? 'bg-[#0055c9] text-white border-[#0055c9] shadow-md'
                        : 'bg-white hover:bg-slate-50 text-[#022448] border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#0055c9]'
                      }`}>
                        {cg.courseCode}
                      </span>
                      {(() => {
                        const semInfo = semestersList.find(s => s.name === cg.semester);
                        const todayStr = new Date().toISOString().split('T')[0];
                        const isFuture = !!(semInfo?.startDate && semInfo.startDate > todayStr);
                        if (isFuture) {
                          return (
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              isSelected ? 'bg-sky-400 text-slate-900' : 'bg-sky-100 text-sky-800 border border-sky-300'
                            }`}>
                              Chưa diễn ra
                            </span>
                          );
                        }
                        if (cg.isActive === false) {
                          return (
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              isSelected ? 'bg-amber-400 text-slate-900' : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}>
                              Hết hạn
                            </span>
                          );
                        }
                        return (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            isSelected ? 'bg-emerald-400 text-slate-900' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}>
                            Đang mở
                          </span>
                        );
                      })()}
                    </div>

                    <h3 className={`text-xs font-black leading-tight ${isSelected ? 'text-white' : 'text-[#022448]'}`}>
                      {cg.name}
                    </h3>

                    <p className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                      {cg.courseName}
                    </p>

                    <div className="pt-1 flex items-center justify-between border-t border-white/10 text-[10px] font-semibold">
                      <span className={isSelected ? 'text-blue-100' : 'text-slate-400'}>
                        GV: {cg.lecturerName || 'IUH'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT SECTION: Selected Class Stats & Sessions List */}
        <div className="lg:col-span-3 space-y-6">
          {/* Excel Import Dropzone Section (For Admin User Role - Placed at Top of Class Info) */}
          {isAdmin && (
            <div className="glass-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
                    <svg className="w-5 h-5 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 01-2-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Nhập Danh Sách Sinh Viên Bằng File Excel (Quyền Quản Trị)
                  </h2>
                  <p className="text-xs text-[#43474e] mt-0.5 font-medium">Chấp nhận file định dạng Microsoft Excel (.xlsx, .xls) hoặc CSV chuẩn UTF-8</p>
                </div>
              </div>

              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleFileDrop}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200 ${
                  dragActive
                    ? 'border-[#0055c9] bg-[#e5eeff]'
                    : selectedFile
                      ? 'border-[#10b981] bg-[#d1fae5]/30'
                      : 'border-[#c5d8f7] hover:border-[#0055c9] bg-[#f0f4fc]/60'
                }`}
              >
                <input
                  type="file"
                  id="excel-upload"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#d1fae5] border border-[#10b981] text-xs font-bold text-[#065f46] font-mono">
                      📄 {selectedFile.name}
                    </div>
                    <div>
                      <button
                        onClick={handleImport}
                        disabled={uploading}
                        className="btn-accent text-xs py-2 px-5 font-bold shadow-md"
                      >
                        {uploading ? 'Đang Phân Tích...' : 'Tiến Hành Phân Tích & Import Lớp'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-black text-[#022448]">Kéo và thả tệp danh sách sinh viên vào đây</p>
                    <label
                      htmlFor="excel-upload"
                      className="mt-3 inline-flex items-center gap-2 btn-primary text-xs cursor-pointer py-2 px-4 shadow-sm"
                    >
                      Chọn File Từ Máy Tính
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}

          {!selectedClassGroup ? (
            <div className="bg-white p-12 rounded-2xl shadow-sm border border-iuh-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-[#022448]">Vui lòng chọn lớp học phần</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Chọn một lớp từ cột danh sách bên trái để theo dõi chi tiết thống kê và lịch sử phiên điểm danh.
              </p>
            </div>
          ) : (
            <>
              {/* Future or Expired Class Notice */}
              {(() => {
                const semInfo = semestersList.find(s => s.name === selectedClassGroup.semester);
                const todayStr = new Date().toISOString().split('T')[0];
                const isFuture = !!(semInfo?.startDate && semInfo.startDate > todayStr);
                if (isFuture) {
                  return (
                    <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300 text-sky-900 text-xs flex items-center gap-3 shadow-sm">
                      <div className="w-8 h-8 rounded-xl bg-sky-100 flex items-center justify-center flex-shrink-0 text-sky-600 font-bold">
                        📅
                      </div>
                      <div>
                        <p className="font-extrabold text-sky-900 text-sm">Học phần thuộc học kỳ chưa diễn ra</p>
                        <p className="text-sky-800 font-medium mt-0.5">
                          Học kỳ này dự kiến bắt đầu từ ngày <strong>{semInfo?.startDate}</strong>. Quản trị viên và giảng viên có thể xem, chuẩn bị danh sách sinh viên trước ngày bắt đầu.
                        </p>
                      </div>
                    </div>
                  );
                }
                if (selectedClassGroup.isActive === false) {
                  return (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-3 shadow-sm">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0 text-amber-600 font-bold">
                        ⚠️
                      </div>
                      <div>
                        <p className="font-extrabold text-amber-900 text-sm">Học phần đã kết thúc (Học kỳ đã qua thời gian đào tạo)</p>
                        <p className="text-amber-800 font-medium mt-0.5">
                          Lớp học phần này đang ở chế độ <strong>Chỉ Xem (Read-only)</strong>. Bạn chỉ có thể tra cứu danh sách sinh viên, điểm số và phiên đã học; không thể tạo thêm phiên điểm danh mới hay chỉnh sửa danh sách lớp.
                        </p>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Selected Class Header Info */}
              <div className="bg-[#f0f4fc] p-4 rounded-2xl border border-iuh-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#0055c9] text-white">
                      {selectedClassGroup.courseCode}
                    </span>
                    <h2 className="text-lg font-black text-[#022448]">{selectedClassGroup.name}</h2>
                  </div>
                  <p className="text-xs text-[#43474e] mt-1 font-medium">
                    {selectedClassGroup.courseName} · Giảng viên: <strong className="text-[#022448]">{selectedClassGroup.lecturerName || 'IUH'}</strong> · Học kỳ: <strong>{selectedClassGroup.semester || selectedSemester}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => navigate(`/classes/${selectedClassGroup.id}/students`)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-[#0055c9] hover:bg-blue-50 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                    Danh Sách Sinh Viên
                  </button>

                  <button
                    onClick={() => navigate(`/classes/${selectedClassGroup.id}/scores`)}
                    className="px-3 py-2 rounded-xl bg-[#0055c9] text-white hover:bg-blue-700 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    Cấu Hình Điểm
                  </button>
                </div>
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Stat 1: Total Enrolled Students */}
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-iuh-200 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">TỔNG SỐ SINH VIÊN</p>
                    <p className="text-3xl font-black text-[#022448] font-display mt-1">
                      {loadingClassDetail ? '...' : totalStudentsCount} <span className="text-xs font-normal text-slate-400">SV</span>
                    </p>
                    <p className="text-[11px] text-[#065f46] font-bold mt-1">Đã chốt danh sách lớp</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#e5eeff] border border-[#adc8f5] flex items-center justify-center text-[#0055c9] mt-3 self-end">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                </div>

                {/* Stat 2: Class Attendance Rate */}
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-iuh-200 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">TỶ LỆ ĐIỂM DANH LỚP</p>
                    <p className="text-3xl font-black text-[#10b981] font-display mt-1">
                      {loadingClassDetail ? '...' : `${averageAttendanceRate}%`}
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-1">
                      Tính theo {selectedClassSessions.length} buổi học
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#d1fae5] border border-[#a7f3d0] flex items-center justify-center text-[#10b981] mt-3 self-end">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>

                {/* Stat 3: Average Score or Disabled Message */}
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-iuh-200 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">ĐIỂM CHUYÊN CẦN TBC</p>
                    {loadingClassDetail ? (
                      <p className="text-3xl font-black text-slate-400 mt-1">...</p>
                    ) : isScoringEnabled ? (
                      <p className="text-3xl font-black text-[#0055c9] font-display mt-1">{averageScoreText}</p>
                    ) : (
                      <p className="text-xs font-extrabold text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200 mt-2">
                        Chưa bật tính điểm tự động
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400 font-medium mt-1.5">
                      {isScoringEnabled ? 'Quy chế cộng trừ theo buổi' : 'Nhấn cấu hình để kích hoạt'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0055c9] mt-3 self-end">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                </div>

                {/* Stat 4: Students at Risk of Exam Ban (<80% Attendance) - Clickable */}
                <button
                  onClick={() => {
                    if (selectedClassGroup) {
                      navigate(`/classes/${selectedClassGroup.id}/students`, {
                        state: { rateFilter: 'LT80' },
                      });
                    }
                  }}
                  className="bg-white p-5 rounded-2xl shadow-sm border border-rose-200 hover:border-rose-400 hover:shadow-md transition-all text-left flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase text-rose-600 tracking-wider">NGUY CƠ CẤM THI</p>
                    </div>
                    <p className="text-3xl font-black text-rose-600 font-display mt-1">
                      {loadingClassDetail ? '...' : riskCount} <span className="text-xs font-normal text-slate-400">SV (&lt;80% an toàn)</span>
                    </p>
                    <p className="text-[11px] text-rose-700 font-medium mt-1">
                      {riskCount > 0 ? 'Nhấp để lọc danh sách sinh viên' : 'Lớp không có SV rủi ro'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mt-3 self-end">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                </button>
              </div>

              {/* Sessions List for Selected Class */}
              <div className="bg-[#ffffff] rounded-2xl shadow-sm border border-iuh-200 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black text-[#022448]">
                      Danh Sách Phiên Điểm Danh — Lớp {selectedClassGroup.name}
                    </h2>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Tổng số {selectedClassSessions.length} phiên đã được tạo cho lớp này
                    </p>
                  </div>

                  <button
                    onClick={() => navigate('/sessions')}
                    disabled={selectedClassGroup.isActive === false}
                    title={selectedClassGroup.isActive === false ? 'Học phần đã kết thúc, không thể tạo phiên mới' : ''}
                    className={`text-xs py-2 px-3.5 flex items-center gap-1.5 self-start sm:self-auto rounded-xl font-bold transition-all shadow-sm ${
                      selectedClassGroup.isActive === false
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300'
                        : 'btn-primary'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Tạo Phiên Mới
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f0f4fc] text-[#022448] font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3">Mã Phiên / Môn Học</th>
                        <th className="p-3">Thời Gian Bắt Đầu</th>
                        <th className="p-3 text-center">Trạng Thái Phiên</th>
                        <th className="p-3 text-center">Tỷ Lệ Tham Gia</th>
                        <th className="p-3 text-right">Thao Tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {selectedClassSessions.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-slate-400">
                            Chưa có phiên điểm danh nào được khởi tạo cho lớp học phần này.
                          </td>
                        </tr>
                      ) : (
                        selectedClassSessions.map((session) => (
                          <tr key={session.id} className="hover:bg-blue-50/40 transition-colors">
                            <td className="p-3 font-bold text-[#022448]">
                              <p>{session.courseCode} · {session.classGroupName}</p>
                              <p className="text-[11px] font-normal text-slate-500 font-mono">ID: {session.id.substring(0, 8)}...</p>
                            </td>
                            <td className="p-3 text-slate-600">
                              {new Date(session.startedAt).toLocaleString('vi-VN', {
                                weekday: 'short',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="p-3 text-center">
                              <span className={
                                session.status === 'ACTIVE'
                                  ? 'badge-active'
                                  : session.status === 'REOPENED'
                                  ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300'
                                  : session.status === 'EXPIRED'
                                  ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'badge-closed'
                              }>
                                {session.status === 'ACTIVE' ? '🟢 Đang mở (LIVE)' : session.status === 'REOPENED' ? '🟡 Mở lại (Muộn)' : session.status === 'EXPIRED' ? 'Hết hạn QR' : 'Đã đóng'}
                              </span>
                            </td>
                            <td className="p-3 text-center font-bold">
                              <span className="text-[#0055c9] font-mono">{session.attendanceCount}</span> / {session.enrolledCount} SV
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => navigate(`/sessions/${session.id}/attendance`)}
                                className="px-3 py-1.5 bg-white border border-[#adc8f5] hover:bg-[#0055c9] text-[#0055c9] hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm inline-flex items-center gap-1.5"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                Chi Tiết Phiên
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ADMIN MODAL: TẠO LỚP HỌC PHẦN MỚI */}
      {showCreateClassModal && createPortal(
        <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-iuh-200 my-auto animate-scale-up text-[#022448] space-y-5">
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
                onClick={() => setShowCreateClassModal(false)}
                className="text-slate-400 hover:text-[#022448] p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4 text-xs font-medium">
              {/* 1. SELECTION: KHOA (DEPARTMENT) */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  1. Chọn Khoa / Viện (hoặc Tạo mới)
                </label>
                <select
                  value={selectedDepartmentId}
                  onChange={(e) => {
                    const deptId = e.target.value;
                    setSelectedDepartmentId(deptId);
                    if (deptId === '__NEW__') {
                      // Không ép tạo môn học mới nếu danh sách môn học đã có sẵn môn học cũ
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
                      if (subs.length > 0) {
                        setSelectedSubjectId(subs[0].id);
                      } else {
                        setSelectedSubjectId('__NEW__');
                      }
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

                {/* Sub-form: Create New Department */}
                {selectedDepartmentId === '__NEW__' && (
                  <div className="p-3.5 bg-[#e5eeff]/60 border border-[#adc8f5] rounded-xl space-y-3 mt-2 animate-fade-in">
                    <div className="text-[11px] font-bold text-[#0055c9]">
                      <span>➕ Thông tin Khoa mới</span>
                    </div>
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

              {/* 2. SELECTION: MÔN HỌC (SUBJECT) */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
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

                {/* Sub-form: Create New Subject */}
                {selectedSubjectId === '__NEW__' && (
                  <div className="p-3.5 bg-[#e5eeff]/60 border border-[#adc8f5] rounded-xl space-y-3 mt-2 animate-fade-in">
                    <div className="text-[11px] font-bold text-[#0055c9]">
                      <span>➕ Thông tin Môn học mới</span>
                    </div>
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

              {/* 3. SELECTION: HỌC KỲ */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  3. Chọn Học Kỳ (hoặc Tạo mới)
                </label>
                <select
                  value={selectedSemesterOption}
                  onChange={(e) => setSelectedSemesterOption(e.target.value)}
                  className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
                >
                  <optgroup label="-- Danh sách Học Kỳ --">
                    {semestersList.map((sem) => {
                      const isFuture = sem.startDate && sem.startDate > new Date().toISOString().split('T')[0];
                      return (
                        <option key={sem.id} value={sem.id}>
                          📅 {sem.name} {sem.startDate ? `(Từ ${sem.startDate})` : ''} {sem.isCurrent ? ' [Hiện tại]' : isFuture ? ' (Chưa diễn ra)' : ''}
                        </option>
                      );
                    })}
                  </optgroup>
                  <option value="__NEW__" className="text-[#0055c9] font-black">
                    ➕ TẠO HỌC KỲ MỚI KHÁC...
                  </option>
                </select>

                {/* Sub-form: Create New Semester */}
                {selectedSemesterOption === '__NEW__' && (
                  <div className="p-3.5 bg-[#e5eeff]/60 border border-[#adc8f5] rounded-xl space-y-3 mt-2 animate-fade-in">
                    <div className="text-[11px] font-bold text-[#0055c9] flex items-center gap-1">
                      <span>➕ Thông tin Học kỳ mới</span>
                    </div>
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
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  4. Tên Lớp Học Phần (Nhập tuỳ ý - không trùng nhau trong cùng môn & học kỳ)
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: DHKTPM18A - Nhóm 1, Lớp Thứ 2 Ca 1..."
                  value={newClassGroupName}
                  onChange={(e) => setNewClassGroupName(e.target.value)}
                  className="input-field font-bold"
                  required
                />
                <p className="text-[11px] text-slate-500 font-medium">Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau.</p>
              </div>

              {/* 5. TỔNG SỐ BUỔI HỌC */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  5. Tổng Số Buổi Học (Mặc định 15 buổi)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={newTotalSessions}
                  onChange={(e) => setNewTotalSessions(Number(e.target.value) || 15)}
                  className="input-field font-bold bg-[#f8fafc]"
                />
              </div>

              {/* 6. CHỌN GIẢNG VIÊN */}
              <div className="space-y-1.5 relative">
                <label className="block font-extrabold text-[#022448] uppercase tracking-wider flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  6. Chọn Giảng Viên Phụ Trách
                </label>

                {/* Simulated Select Input Trigger Box */}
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
                  <svg className={`w-4 h-4 text-[#0055c9] transition-transform duration-200 ${isLecturerDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>

                {/* Dropdown Menu Container with Filter Box & Items */}
                {isLecturerDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-iuh-200 rounded-2xl shadow-2xl z-[1000] p-2 space-y-2 animate-scale-up">
                    {/* Search Input Filter */}
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="🔍 Nhập từ khóa tên/email để lọc..."
                        value={lecturerSearchQuery}
                        onChange={(e) => setLecturerSearchQuery(e.target.value)}
                        autoFocus
                        className="w-full text-xs font-bold bg-[#f8fafc] border border-slate-200 rounded-xl px-3 py-2 pl-8 pr-7 focus:outline-none focus:border-[#0055c9] focus:bg-white transition-colors"
                      />
                      <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      {lecturerSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setLecturerSearchQuery('')}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 text-[10px] font-bold bg-slate-200 rounded-full w-4 h-4 flex items-center justify-center"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Filtered Item Options */}
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 pr-1">
                      {filteredLecturers.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400 font-medium">
                          Không tìm thấy giảng viên nào phù hợp từ khóa "{lecturerSearchQuery}"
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
                                isSelected
                                  ? 'bg-[#e5eeff] font-extrabold text-[#0055c9]'
                                  : 'hover:bg-slate-50 text-[#022448] font-medium'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-base">👨‍🏫</span>
                                <div>
                                  <p className="font-bold">{lec.name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono">{lec.email}</p>
                                </div>
                              </div>
                              {isSelected && (
                                <span className="text-[11px] font-black text-[#0055c9] bg-white px-2 py-0.5 rounded-full border border-blue-200 shadow-sm">
                                  ✓ Đã chọn
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3 pt-4 border-t border-iuh-100">
              <button
                onClick={() => setShowCreateClassModal(false)}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold"
              >
                Hủy Bỏ
              </button>
              <button
                onClick={handleCreateClassGroupSubmit}
                disabled={creatingClass}
                className="btn-primary flex-1 py-2.5 text-xs font-bold shadow-md"
              >
                {creatingClass ? 'Đang Khởi Tạo...' : 'Khởi Tạo Lớp Học Mới'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

interface StudentClassDetail {
  classGroup: ClassGroupDto;
  sessions: SessionResponse[];
  myRecords: AttendanceResponse[];
  scoreConfig: ScoreConfig;
  scoreSummary?: StudentScoreSummary;
  totalSessions: number;
  attendedCount: number;
  attendancePercent: number;
  riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED';
}

function StudentDashboard() {
  const { user } = useAuth();
  const [classDetails, setClassDetails] = useState<StudentClassDetail[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [classSearchQuery, setClassSearchQuery] = useState('');
  const [semesters, setSemesters] = useState<string[]>([]);
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<string>('');

  useEffect(() => {
    loadStudentDashboardData();

    // Auto-refresh periodically to detect active sessions live
    const interval = setInterval(() => {
      loadStudentDashboardData(true);
    }, 12000);

    const onFocus = () => loadStudentDashboardData(true);
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const loadStudentDashboardData = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      // 1. Fetch student's enrolled classes, attendance history, and semesters (only past and current)
      const [enrolledClasses, myAttendanceRecords, semsData] = await Promise.all([
        classService.getClassGroups(),
        attendanceService.getMyAttendance().catch(() => []),
        classService.getSemesters().catch(() => []),
      ]);

      const today = new Date().toISOString().split('T')[0];
      const validSemsData = semsData.filter((s) => !s.startDate || s.startDate <= today);
      setSemestersList(validSemsData);

      // Sinh viên: chỉ load học kì mà bản thân có dữ liệu học phần
      const groupSemesters = enrolledClasses
        .map((cg) => cg.semester)
        .filter((s): s is string => !!s);
      const extractedSemesters = Array.from(new Set(groupSemesters));

      // Sort semesters chronologically by start date
      extractedSemesters.sort((a, b) => {
        const semA = validSemsData.find((s) => s.name === a);
        const semB = validSemsData.find((s) => s.name === b);
        if (semA?.startDate && semB?.startDate) {
          return semA.startDate.localeCompare(semB.startDate);
        }
        return a.localeCompare(b);
      });

      setSemesters(extractedSemesters);

      const currentSem = validSemsData.find((s) => s.isCurrent);
      const defaultSemester = (currentSem && extractedSemesters.includes(currentSem.name))
        ? currentSem.name
        : (extractedSemesters[extractedSemesters.length - 1] || extractedSemesters[0] || '');
      setSelectedSemester((prev) => (prev && extractedSemesters.includes(prev)) ? prev : defaultSemester);

      const details: StudentClassDetail[] = [];

      // 2. Fetch details for each enrolled class
      for (const cg of enrolledClasses) {
        let sessions: SessionResponse[] = [];
        let scoreConfig: ScoreConfig = { classGroupId: cg.id, enabled: false, defaultScore: 10, absentPenalty: 1, latePenalty: 0.5 };
        let scoreSummary: StudentScoreSummary | undefined = undefined;

        try {
          sessions = await sessionService.getSessionsByClassGroup(cg.id);
        } catch (e) {
          console.error(`Error fetching sessions for class ${cg.id}:`, e);
        }

        try {
          scoreConfig = await scoreService.getScoreConfig(cg.id);
          if (scoreConfig.enabled) {
            scoreSummary = await scoreService.getMyScoreInClass(cg.id);
          }
        } catch (e) {
          console.error(`Error fetching score config/summary for class ${cg.id}:`, e);
        }

        // Calculate statistics based on total sessions of the course (default 15)
        const courseTotalSessions = cg.totalSessions || 15;
        const totalSessions = sessions.length;
        // Count attended sessions (verified records for this class sessions)
        const sessionIds = new Set(sessions.map((s) => String(s.id)));
        const classRecords = myAttendanceRecords.filter((r) => sessionIds.has(String(r.sessionId)));

        const attendedCount = classRecords.filter((r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'LATE' || r.verificationStatus === 'EXCUSED').length;
        const attendancePercent = totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : 100;
        const missedCount = totalSessions - attendedCount;
        // Tính điều kiện cấm thi: số buổi vắng / tổng số buổi học của môn học * 100
        const banCondition = courseTotalSessions > 0 ? Math.round((missedCount / courseTotalSessions) * 100) : 0;

        let riskStatus: 'SAFE' | 'WARNING' | 'ELIGIBLE_BAN' | 'EXAM_BANNED' = 'SAFE';
        if (cg.examBanned === true) {
          riskStatus = 'EXAM_BANNED'; // Đã bị cấm thi bởi giảng viên
        } else if (banCondition > 20) {
          riskStatus = 'ELIGIBLE_BAN'; // Đủ điều kiện cấm thi (vắng > 20% dựa trên tổng số buổi môn học)
        } else if (banCondition > 15 || (totalSessions >= 2 && missedCount >= 2)) {
          riskStatus = 'WARNING'; // Nguy cơ cấm thi (vắng > 15% hoặc vắng >2 buổi)
        }

        details.push({
          classGroup: cg,
          sessions: sessions.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
          myRecords: classRecords,
          scoreConfig,
          scoreSummary,
          totalSessions,
          attendedCount,
          attendancePercent,
          riskStatus,
        });
      }

      setClassDetails(details);
      if (details.length > 0) {
        setSelectedClassId((prev) => {
          if (prev && details.some((d) => d.classGroup.id === prev)) return prev;
          const targetSem = selectedSemester || defaultSemester;
          const matchSemClass = details.find((d) => (d.classGroup.semester || '') === targetSem);
          return matchSemClass ? matchSemClass.classGroup.id : details[0].classGroup.id;
        });
      }
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu tổng quan sinh viên:', err);
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  const handleSemesterChange = (newSem: string) => {
    setSelectedSemester(newSem);
    const classesInNewSem = classDetails.filter(
      (d) => !newSem || newSem === 'Tất cả' || (d.classGroup.semester || '') === newSem
    );
    if (classesInNewSem.length > 0) {
      setSelectedClassId(classesInNewSem[0].classGroup.id);
    } else {
      setSelectedClassId(null);
    }
  };

  const activeSessionsForStudent = useMemo(() => {
    const list: Array<{ session: SessionResponse; classGroup: ClassGroupDto }> = [];
    classDetails.forEach((cd) => {
      cd.sessions.forEach((s) => {
        if (s.status === 'ACTIVE' && !sessionService.isExpired(s)) {
          const hasAttended = cd.myRecords.some((r) => r.sessionId === s.id && r.verificationStatus === 'VERIFIED');
          if (!hasAttended) {
            list.push({ session: s, classGroup: cd.classGroup });
          }
        }
      });
    });
    return list;
  }, [classDetails]);

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang tải dữ liệu tổng quan sinh viên...
        </div>
      </div>
    );
  }

  const filteredClassDetails = classDetails.filter((d) => {
    const matchSemester =
      !selectedSemester ||
      selectedSemester === 'Tất cả' ||
      (d.classGroup.semester || '') === selectedSemester;
    const matchSearch =
      d.classGroup.name.toLowerCase().includes(classSearchQuery.toLowerCase()) ||
      d.classGroup.courseCode.toLowerCase().includes(classSearchQuery.toLowerCase()) ||
      d.classGroup.courseName.toLowerCase().includes(classSearchQuery.toLowerCase());
    return matchSemester && matchSearch;
  });

  const selectedClass =
    filteredClassDetails.find((d) => d.classGroup.id === selectedClassId) ||
    filteredClassDetails[0] ||
    classDetails.find((d) => d.classGroup.id === selectedClassId);

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            Xin Chào, {user?.name}
          </div>
          <h1 className="page-title text-2xl font-black text-[#022448]">Tổng Quan Điểm Danh & Chuyên Cần</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Chọn lớp học phần để theo dõi chi tiết lượt điểm danh, tỷ lệ hiện tại và điểm chuyên cần.
          </p>
        </div>

        <Link
          to="/scan"
          className="btn-primary text-xs py-2.5 px-5 flex items-center gap-2 shadow-md hover:bg-blue-700 transition-all shrink-0"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          </svg>
          Quét QR Ngay
        </Link>
      </div>

      {/* Active Live Session Alert Banner for Student */}
      {activeSessionsForStudent.length > 0 && (
        <div className="space-y-3">
          {activeSessionsForStudent.map(({ session, classGroup }) => (
            <div
              key={session.id}
              className="relative overflow-hidden bg-gradient-to-r from-emerald-600 via-teal-600 to-[#0055c9] text-white p-5 rounded-2xl shadow-xl shadow-emerald-600/20 border-2 border-emerald-400 animate-pulse-soft"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30 text-2xl">
                    📢
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-white text-emerald-800 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        ĐANG MỞ ĐIỂM DANH TRỰC TIẾP (LIVE)
                      </span>
                      {session.geofencingEnabled && (
                        <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold border border-white/30">
                          📍 Yêu cầu GPS ({session.maxRadiusMeters || 100}m)
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-black font-display text-white">
                      {classGroup.name} — {classGroup.courseName}
                    </h3>
                    <p className="text-xs text-white/90 font-medium mt-0.5">
                      Giảng viên: <strong className="text-white">{classGroup.lecturerName}</strong> · Bắt đầu lúc: {new Date(session.startedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · Vui lòng quét mã QR để ghi nhận có mặt!
                    </p>
                  </div>
                </div>

                <Link
                  to="/scan"
                  className="btn-accent text-xs py-3 px-6 flex items-center justify-center gap-2 font-black shadow-lg hover:scale-105 transition-transform self-start sm:self-auto shrink-0 bg-white text-emerald-800 hover:bg-emerald-50 border-0"
                >
                  <svg className="w-5 h-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  </svg>
                  Quét QR Điểm Danh Ngay
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {classDetails.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl shadow-sm border border-iuh-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-[#022448]">Bạn chưa tham gia lớp học phần nào</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Vui lòng liên hệ Văn phòng Khoa hoặc Giảng viên để được ghi danh vào lớp học phần trên hệ thống IUH Smart Campus.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* COLUMN 1: Semester Selector & Class List Sidebar with Search Bar & Exam Ban Risk Badges */}
          <div className="space-y-4">
            {/* Semester Selector */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Chọn Học Kỳ
              </label>
              <div className="relative">
                <select
                  value={selectedSemester}
                  onChange={(e) => handleSemesterChange(e.target.value)}
                  className="w-full text-xs font-black text-[#022448] bg-[#f0f4fc] border border-iuh-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0055c9] cursor-pointer appearance-none pr-8"
                >
                  <option value="Tất cả">📅 Tất cả học kỳ</option>
                  {semesters.map((sem) => {
                    const semInfo = semestersList.find((s) => s.name === sem);
                    const isCurrent = semInfo?.isCurrent;
                    return (
                      <option key={sem} value={sem}>
                        📅 {sem} {isCurrent ? ' [Hiện tại]' : ''}
                      </option>
                    );
                  })}
                </select>
                <svg
                  className="w-4 h-4 text-[#0055c9] absolute right-2.5 top-3 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Class List & Search */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                Danh sách lớp học phần ({filteredClassDetails.length})
              </h2>

              {/* Search Bar for Class List */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Tìm mã HP, tên môn..."
                  value={classSearchQuery}
                  onChange={(e) => setClassSearchQuery(e.target.value)}
                  className="w-full text-xs font-medium pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0055c9] bg-white shadow-sm"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-2 space-y-2 max-h-[520px] overflow-y-auto">
              {filteredClassDetails.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">Không tìm thấy lớp nào trong học kỳ này.</div>
              ) : (
                filteredClassDetails.map((detail) => {
                  const isSelected = detail.classGroup.id === selectedClassId;

                  return (
                    <button
                      key={detail.classGroup.id}
                      onClick={() => setSelectedClassId(detail.classGroup.id)}
                      className={`w-full text-left p-3.5 rounded-xl transition-all flex flex-col gap-2 relative overflow-hidden border ${
                        isSelected
                          ? 'bg-[#0055c9] text-white border-[#0055c9] shadow-md'
                          : 'bg-white hover:bg-slate-50 text-[#022448] border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#0055c9]'
                          }`}>
                            {detail.classGroup.courseCode}
                          </span>
                          <h3 className={`text-xs font-black mt-1 leading-tight ${isSelected ? 'text-white' : 'text-[#022448]'}`}>
                            {detail.classGroup.name}
                          </h3>
                        </div>
                      </div>

                      <p className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                        {detail.classGroup.courseName}
                      </p>

                      {/* Exam Ban Warning Badge */}
                      <div className="pt-1 flex items-center justify-between border-t border-white/10 text-[10px] font-bold">
                        <span className={isSelected ? 'text-blue-100' : 'text-slate-400'}>
                          {/* Số ngày vắng / tổng số tiết học của môn học */}
                          Vắng {detail.totalSessions - detail.attendedCount}/{detail.classGroup.totalSessions || 15} buổi ({((Number(detail.totalSessions - detail.attendedCount) / Number(detail.classGroup.totalSessions || 15)) * 100).toFixed(1)}%)
                        </span>

                        {detail.riskStatus === 'EXAM_BANNED' && (
                          <span className="px-2 py-0.5 rounded bg-rose-700 text-white font-black animate-pulse shadow-sm">
                            🛑 ĐÃ BỊ CẤM THI
                          </span>
                        )}
                        {detail.riskStatus === 'ELIGIBLE_BAN' && (
                          <span className="px-2 py-0.5 rounded bg-rose-500 text-white font-black shadow-sm">
                            🚨 ĐỦ ĐIỀU KIỆN CẤM THI
                          </span>
                        )}
                        {detail.riskStatus === 'WARNING' && (
                          <span className={`px-2 py-0.5 rounded font-black ${
                            isSelected ? 'bg-amber-300 text-amber-950' : 'bg-amber-100 text-amber-800'
                          }`}>
                            ⚠️ NGUY CƠ CẤM THI
                          </span>
                        )}
                        {detail.riskStatus === 'SAFE' && (
                          <span className={`px-2 py-0.5 rounded font-bold ${
                            isSelected ? 'bg-emerald-400 text-[#022448]' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            ✓ An Toàn
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* COLUMN 2 & 3: Selected Class Details & Attendance Logs */}
          <div className="lg:col-span-3 space-y-6">
            {selectedClass && (
              <>
                {/* Exam Ban Warning Alert (If Risk or Banned) */}
                {selectedClass.riskStatus === 'EXAM_BANNED' && (
                  <div className="bg-rose-100 border-2 border-rose-500 p-4 rounded-2xl text-rose-950 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-700 text-white flex items-center justify-center font-black shrink-0 text-lg">
                      🛑
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-rose-950">THÔNG BÁO: BẠN ĐÃ BỊ CẤM THI MÔN NÀY</h3>
                      <p className="text-xs text-rose-800 mt-0.5">
                        Học phần này đã bị giảng viên chuyển sang trạng thái <strong>"Đã bị cấm thi"</strong>. Vui lòng liên hệ Giảng viên phụ trách hoặc Phòng Giáo vụ để biết thêm chi tiết.
                      </p>
                    </div>
                  </div>
                )}

                {selectedClass.riskStatus === 'ELIGIBLE_BAN' && (
                  <div className="bg-rose-50 border-2 border-rose-300 p-4 rounded-2xl text-rose-900 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center font-black shrink-0 text-lg">
                      🚨
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-rose-900">CẢNH BÁO: BẠN ĐÃ ĐỦ ĐIỀU KIỆN CẤM THI MÔN NÀY</h3>
                      <p className="text-xs text-rose-700 mt-0.5">
                        Tỷ lệ điểm danh hiện tại ({selectedClass.attendancePercent}%) dưới mức 80% quy định. Hiện tại giảng viên chưa cấm thi nhưng bạn đã <strong>đủ điều kiện cấm thi</strong>. Vui lòng liên hệ giảng viên môn học ngay lập tức để được hỗ trợ.
                      </p>
                    </div>
                  </div>
                )}

                {selectedClass.riskStatus === 'WARNING' && (
                  <div className="bg-amber-50 border-2 border-amber-300 p-4 rounded-2xl text-amber-900 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black shrink-0 text-lg">
                      ⚠️
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-amber-900">CẢNH BÁO: NGUY CƠ CẤM THI LỚP {selectedClass.classGroup.name}</h3>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Bạn đã vắng {selectedClass.totalSessions - selectedClass.attendedCount} buổi. Tỷ lệ điểm danh đang ở mức rủi ro ({selectedClass.attendancePercent}%). Hãy chú ý đi học đầy đủ các buổi còn lại!
                      </p>
                    </div>
                  </div>
                )}

                {/* Class Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Card 1: Attendance Rate */}
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-iuh-200">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Tỷ Lệ Điểm Danh Đúng Giờ</span>
                    <div className="flex items-baseline justify-between mt-2">
                      <p className="text-3xl font-black text-[#0055c9] font-display">{selectedClass.attendancePercent}%</p>
                      <span className="text-xs font-bold text-slate-500">
                        {selectedClass.attendedCount}/{selectedClass.totalSessions} buổi
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 mt-3 overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          selectedClass.attendancePercent >= 85
                            ? 'bg-emerald-500'
                            : selectedClass.attendancePercent >= 80
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, selectedClass.attendancePercent)}%` }}
                      />
                    </div>
                  </div>

                  {/* Card 2: Exam Ban Status */}
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-iuh-200">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Trạng Thái Dự Thi</span>
                    <p className="text-xl font-black mt-2">
                      {selectedClass.riskStatus === 'EXAM_BANNED' && (
                        <span className="text-rose-700 font-extrabold">Đã bị cấm thi</span>
                      )}
                      {selectedClass.riskStatus === 'ELIGIBLE_BAN' && (
                        <span className="text-rose-600 font-extrabold">Đủ điều kiện cấm thi</span>
                      )}
                      {selectedClass.riskStatus === 'WARNING' && (
                        <span className="text-amber-600 font-extrabold">Nguy cơ cấm thi</span>
                      )}
                      {selectedClass.riskStatus === 'SAFE' && (
                        <span className="text-emerald-600 font-extrabold">An Toàn Dự Thi</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-400 font-medium mt-1">
                      Giảng viên: <strong className="text-[#022448]">{selectedClass.classGroup.lecturerName}</strong>
                    </p>
                  </div>

                  {/* Card 3: Overall Attendance Score */}
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-iuh-200">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Điểm Chuyên Cần Trung Bình</span>
                    <p className="text-3xl font-black mt-2">
                      {selectedClass.scoreConfig.enabled && selectedClass.scoreSummary ? (
                        <span className="text-[#0055c9]">{selectedClass.scoreSummary.averageScore} <span className="text-xs font-bold text-slate-400">/ 10</span></span>
                      ) : (
                        <span className="text-slate-400 text-lg font-bold">Không có</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-400 font-medium mt-1">
                      {selectedClass.scoreConfig.enabled ? 'Đã bật tính điểm theo buổi' : 'Chưa áp dụng tính điểm'}
                    </p>
                  </div>
                </div>

                {/* Session Attendance Logs & Scores Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h2 className="text-base font-black text-[#022448]">
                      Lịch Sử Điểm Danh & Điểm Chuyên Cần — {selectedClass.classGroup.name}
                    </h2>
                    <span className="text-xs text-slate-500 font-semibold">
                      Tổng số {selectedClass.sessions.length} buổi học đã diễn ra
                    </span>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#f0f4fc] text-[#022448] font-bold border-b border-slate-200">
                        <tr>
                          <th className="p-3">Buổi</th>
                          <th className="p-3">Thời Gian Diễn Ra</th>
                          <th className="p-3 text-center">Trạng Thái Điểm Danh</th>
                          <th className="p-3 text-center">Thời Gian Quét QR</th>
                          <th className="p-3 text-center font-black bg-blue-100/50 text-[#0055c9]">
                            Điểm Chuyên Cần Buổi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {selectedClass.sessions.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-8 text-center text-slate-400">
                              Chưa có buổi học nào được khởi tạo cho lớp này.
                            </td>
                          </tr>
                        ) : (
                          selectedClass.sessions.map((session, idx) => {
                            const record = selectedClass.myRecords.find((r) => String(r.sessionId) === String(session.id));
                            
                            // Find score item for this session if scoring is enabled
                            const scoreItem = selectedClass.scoreConfig.enabled && selectedClass.scoreSummary
                              ? selectedClass.scoreSummary.sessionScores.find((ss) => String(ss.sessionId) === String(session.id))
                              : null;

                            const isAttended = record && record.verificationStatus === 'VERIFIED';
                            const isLate = record && record.verificationStatus === 'LATE';
                            const isExcused = record && record.verificationStatus === 'EXCUSED';
                            const isDuplicate = record && record.verificationStatus === 'DUPLICATE';
                            const isAbsent = !record || record.verificationStatus === 'ABSENT' || record.verificationStatus === 'REJECTED';

                            return (
                              <tr key={session.id} className="hover:bg-blue-50/40 transition-colors">
                                <td className="p-3 font-bold text-[#022448]">
                                  Buổi {selectedClass.sessions.length - idx}
                                </td>
                                <td className="p-3 text-slate-600">
                                  {new Date(session.startedAt).toLocaleString('vi-VN', {
                                    weekday: 'short',
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="p-3 text-center">
                                  {isAttended && (
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#d1fae5] text-[#065f46] border border-[#a7f3d0]">
                                      ✓ Có mặt đúng giờ
                                    </span>
                                  )}
                                  {isLate && (
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                      ⚠ Đi học muộn
                                    </span>
                                  )}
                                  {isExcused && (
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-blue-50 text-[#0055c9] border border-blue-200">
                                      Vắng có phép
                                    </span>
                                  )}
                                  {isDuplicate && (
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                                      Nghi vấn quét trùng
                                    </span>
                                  )}
                                  {isAbsent && !isExcused && !isLate && (
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#ffdad6] text-[#ba1a1a] border border-[#ffb4ab]">
                                      ✕ Vắng mặt
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 text-center text-slate-500 font-mono">
                                  {record?.scannedAt ? (
                                    new Date(record.scannedAt).toLocaleTimeString('vi-VN')
                                  ) : (
                                    <span className="text-slate-400 italic">Chưa quét</span>
                                  )}
                                </td>
                                <td className="p-3 text-center bg-blue-50/30">
                                  {selectedClass.scoreConfig.enabled ? (
                                    scoreItem ? (
                                      <span className={`px-2.5 py-1 rounded-lg text-xs font-black border ${
                                        scoreItem.score >= 8
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : scoreItem.score >= 5
                                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                                          : 'bg-rose-50 text-rose-700 border-rose-200'
                                      }`}>
                                        {scoreItem.score}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400 font-semibold">Chưa tính</span>
                                    )
                                  ) : (
                                    <span className="text-slate-400 font-semibold italic">Không có</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
