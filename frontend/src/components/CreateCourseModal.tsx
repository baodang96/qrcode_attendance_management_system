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
import { NotificationModal } from './NotificationModal';
import {
  ParsedLessonRow,
  getLocalTodayISO,
  sortLessonsChronologically,
  validateScheduleLessons,
} from '../utils/scheduleUtils';

/**
 * Định nghĩa các thuộc tính đầu vào (props) cho component CreateCourseModal.
 * @author baodang96
 */
interface CreateCourseModalProps {
  // Cờ điều khiển việc hiển thị hoặc ẩn cửa sổ modal tạo lớp học phần
  isOpen: boolean;
  // Hàm callback được gọi khi người dùng đóng modal hoặc hủy thao tác
  onClose: () => void;
  // Hàm callback được gọi sau khi khởi tạo lớp học phần thành công, truyền về dữ liệu lớp vừa tạo
  onCreated: (created: ClassGroupDto) => void;
  // Nhãn văn bản tùy chỉnh cho nút xác nhận gửi form khởi tạo lớp (tùy chọn)
  submitLabel?: string;
}

/**
 * Component Modal dành cho Quản trị viên để khởi tạo mới một Lớp Học Phần hoàn chỉnh.
 * Cách hoạt động:
 * - Khi mở modal (`isOpen = true`), tự động tải đồng thời danh sách Khoa, Môn học, Học kỳ và Giảng viên từ API.
 * - Cho phép chọn Khoa, Môn học, Học kỳ có sẵn hoặc khởi tạo nhanh Khoa/Môn học/Học kỳ mới ngay trong cùng một luồng thao tác.
 * - Hỗ trợ tìm kiếm và phân công Giảng viên phụ trách, cấu hình tổng số buổi/tổng số tiết và nhập/duyệt lịch buổi học qua `ScheduleReviewEditor`.
 * - Khi xác nhận, kiểm tra hợp lệ toàn bộ thông tin và lịch học trước khi gọi API tạo lớp học phần mới và thông báo kết quả qua `onCreated`.
 * @author baodang96
 */
export default function CreateCourseModal({
  isOpen,
  onClose,
  onCreated,
  submitLabel = 'Khởi Tạo Lớp Học Mới',
}: CreateCourseModalProps) {
  // Danh sách các Khoa/Viện hiện có được tải từ máy chủ
  const [departmentsList, setDepartmentsList] = useState<DepartmentDto[]>([]);
  // Danh sách các Môn học hiện có được tải từ máy chủ
  const [subjectsList, setSubjectsList] = useState<SubjectDto[]>([]);
  // Danh sách các Học kỳ hiện có được tải từ máy chủ
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  // Danh sách các Giảng viên dùng để chọn người phụ trách lớp học phần
  const [lecturersList, setLecturersList] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [modalNotification, setModalNotification] = useState<{
    isOpen: boolean;
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
    subMessage?: string;
    closeParentOnConfirm?: boolean;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  // Lưu mã ID của Khoa đang được chọn (hoặc '__NEW__' nếu người dùng chọn tạo Khoa mới)
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  // Lưu mã Khoa mới do người dùng nhập khi chọn tùy chọn tạo Khoa mới
  const [newDepartmentCode, setNewDepartmentCode] = useState<string>('');
  // Lưu tên Khoa mới do người dùng nhập khi chọn tùy chọn tạo Khoa mới
  const [newDepartmentName, setNewDepartmentName] = useState<string>('');

  // Lưu mã ID của Môn học đang được chọn (hoặc '__NEW__' nếu người dùng chọn tạo Môn học mới)
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  // Lưu mã Môn học mới do người dùng nhập khi chọn tạo Môn học mới
  const [newSubjectCode, setNewSubjectCode] = useState<string>('');
  // Lưu tên Môn học mới do người dùng nhập khi chọn tạo Môn học mới
  const [newSubjectName, setNewSubjectName] = useState<string>('');
  // Lưu số tín chỉ của Môn học mới khi chọn tạo Môn học mới (mặc định là 3 tín chỉ)
  const [newSubjectCredits, setNewSubjectCredits] = useState<number>(3);

  // Lưu tùy chọn Học kỳ đang được chọn (chuỗi ID của học kỳ hoặc '__NEW__' để tạo mới)
  const [selectedSemesterOption, setSelectedSemesterOption] = useState<string>('');
  // Lưu tên Học kỳ mới do người dùng nhập khi chọn tạo Học kỳ mới
  const [newSemesterName, setNewSemesterName] = useState<string>('');
  // Lưu ngày bắt đầu của Học kỳ mới khi chọn tạo Học kỳ mới
  const [newSemesterStartDate, setNewSemesterStartDate] = useState<string>('');
  // Lưu ngày kết thúc của Học kỳ mới khi chọn tạo Học kỳ mới
  const [newSemesterEndDate, setNewSemesterEndDate] = useState<string>('');

  // Lưu tên Lớp Học Phần mới do người dùng nhập
  const [newClassGroupName, setNewClassGroupName] = useState<string>('');
  // Lưu tổng số buổi học dự kiến của lớp học phần (mặc định 15 buổi)
  const [newTotalSessions, setNewTotalSessions] = useState<number>(15);
  // Lưu tổng số tiết học dự kiến của lớp học phần (mặc định 45 tiết)
  const [newTotalPeriods, setNewTotalPeriods] = useState<number>(45);
  // Lưu danh sách các dòng lịch buổi học chi tiết đã được tải từ file Excel hoặc thêm thủ công
  const [scheduleLessons, setScheduleLessons] = useState<ParsedLessonRow[]>([]);

  // Lưu mã ID của Giảng viên được phân công phụ trách lớp học phần
  const [selectedLecturerId, setSelectedLecturerId] = useState<string>('');
  // Lưu chuỗi từ khóa tìm kiếm giảng viên theo họ tên hoặc địa chỉ email
  const [lecturerSearchQuery, setLecturerSearchQuery] = useState<string>('');
  // Trạng thái đóng/mở danh sách thả xuống (dropdown) chọn giảng viên
  const [isLecturerDropdownOpen, setIsLecturerDropdownOpen] = useState(false);
  // Trạng thái đánh dấu đang xử lý tiến trình gọi API khởi tạo lớp học phần mới
  const [creatingClass, setCreatingClass] = useState(false);
  // Trạng thái kiểm tra trùng lịch giảng viên với các lớp khác trong hệ thống
  const [checkingLecturerConflicts, setCheckingLecturerConflicts] = useState(false);
  const [lecturerConflictErrors, setLecturerConflictErrors] = useState<string[]>([]);
  const [lecturerConflictRowErrors, setLecturerConflictRowErrors] = useState<Record<number, string>>({});

  // Danh sách giảng viên đã được lọc theo từ khóa tìm kiếm tên hoặc email (tối ưu hiệu năng bằng useMemo)
  const filteredLecturers = useMemo(() => {
    // Chuỗi từ khóa tìm kiếm đã chuẩn hóa chữ thường và loại bỏ khoảng trắng hai đầu
    const q = lecturerSearchQuery.toLowerCase().trim();
    if (!q) return lecturersList;
    return lecturersList.filter(
      (l) => l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q)
    );
  }, [lecturersList, lecturerSearchQuery]);

  // Tải dữ liệu danh mục Khoa, Môn học, Học kỳ và Giảng viên mỗi khi modal được mở lên
  useEffect(() => {
    if (!isOpen) return;
    // Cờ kiểm soát hủy cập nhật state nếu modal bị đóng hoặc unmount trước khi các API hoàn tất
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
          const firstDeptId = String(depts[0].id);
          setSelectedDepartmentId(firstDeptId);
          // Danh sách các môn học trực thuộc khoa đầu tiên để gán giá trị mặc định ban đầu
          const filteredSubs = sbjs.filter((s) => String(s.departmentId) === firstDeptId);
          setSelectedSubjectId(filteredSubs.length > 0 ? String(filteredSubs[0].id) : '__NEW__');
        } else {
          setSelectedDepartmentId('__NEW__');
          setSelectedSubjectId('__NEW__');
        }

        // Chuỗi ngày hiện tại theo chuẩn YYYY-MM-DD dùng để xác định các học kỳ trong tương lai
        const todayStr = getLocalTodayISO();
        // Danh sách các học kỳ có ngày bắt đầu sau ngày hôm nay
        const futureSems = sems.filter((s) => s.startDate && s.startDate > todayStr);
        // Học kỳ đang được đánh dấu là học kỳ hiện hành của hệ thống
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

  useEffect(() => {
    if (!isOpen || !selectedLecturerId || scheduleLessons.length === 0) {
      setCheckingLecturerConflicts(false);
      setLecturerConflictErrors([]);
      setLecturerConflictRowErrors({});
      return;
    }
    const validWithIdx = scheduleLessons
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
        const res = await classService.checkLecturerScheduleConflicts([
          {
            rowKey: 'create-course',
            className: newClassGroupName.trim() || 'Lớp mới',
            lecturerId: Number(selectedLecturerId),
            lessons: validWithIdx.map((x) => x.l),
          },
        ]);
        if (cancelled) return;
        const errs: string[] = [];
        const rowMap: Record<number, string> = {};
        (res.conflicts || []).forEach((c) => {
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
  }, [isOpen, selectedLecturerId, scheduleLessons, newClassGroupName]);

  /**
   * Hàm xử lý kiểm tra dữ liệu đầu vào và thực thi tuần tự các API để khởi tạo Lớp Học Phần mới.
   * Cách hoạt động:
   * - Kiểm tra tên lớp học phần không được để trống.
   * - Lấy khoảng thời gian bắt đầu/kết thúc học kỳ và gọi `validateScheduleLessons` để kiểm tra toàn bộ danh sách buổi học.
   * - Nếu người dùng chọn tạo mới Khoa (`__NEW__`), Môn học (`__NEW__`) hoặc Học kỳ (`__NEW__`), lần lượt gọi các API tạo mới tương ứng để lấy ID đích.
   * - Sắp xếp danh sách các buổi học theo trình tự thời gian tăng dần bằng `sortLessonsChronologically`.
   * - Gọi `classService.createCourseSection` để tạo lớp học phần kèm toàn bộ lịch buổi học, sau đó đặt lại form, gọi `onCreated` và đóng modal.
   * @author baodang96
   */
  const handleSubmit = async () => {
    if (!newClassGroupName.trim()) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Thiếu Tên Lớp Học Phần',
        message: 'Vui lòng nhập Tên Lớp Học Phần!',
      });
      return;
    }

    // Đối tượng học kỳ hiện đang được chọn trong danh sách học kỳ có sẵn
    const selectedSemObj = semestersList.find((s) => String(s.id) === String(selectedSemesterOption));
    // Ngày bắt đầu của học kỳ áp dụng để kiểm tra giới hạn ngày học của các buổi học
    const semStart = selectedSemesterOption === '__NEW__' ? newSemesterStartDate : selectedSemObj?.startDate;
    // Ngày kết thúc của học kỳ áp dụng để kiểm tra giới hạn ngày học của các buổi học
    const semEnd = selectedSemesterOption === '__NEW__' ? newSemesterEndDate : selectedSemObj?.endDate;

    // Kết quả kiểm tra tính hợp lệ của lịch các buổi học (số buổi, tổng số tiết, trùng lịch, phạm vi học kỳ)
    const scheduleValidation = validateScheduleLessons(
      scheduleLessons,
      newTotalSessions || 15,
      newTotalPeriods || (newTotalSessions || 15) * 3,
      semStart,
      semEnd
    );
    if (!scheduleValidation.isValid) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Lịch Học Chưa Hợp Lệ',
        message: 'Lịch các buổi học chưa hợp lệ:\n- ' + scheduleValidation.errors.join('\n- '),
      });
      return;
    }
    if (checkingLecturerConflicts) {
      setModalNotification({
        isOpen: true,
        type: 'info',
        title: 'Đang Kiểm Tra Lịch Dạy',
        message: 'Hệ thống đang kiểm tra trùng lịch giảng viên, vui lòng đợi giây lát!',
      });
      return;
    }
    if (lecturerConflictErrors.length > 0) {
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Giảng Viên Trùng Lịch Dạy',
        message: 'Giảng viên bị trùng lịch dạy:\n- ' + lecturerConflictErrors.join('\n- '),
      });
      return;
    }

    setCreatingClass(true);
    try {
      // Mã ID Khoa cuối cùng sẽ dùng để liên kết cho môn học (Khoa có sẵn hoặc Khoa vừa tạo mới)
      let targetDeptId = selectedDepartmentId;
      if (selectedDepartmentId === '__NEW__') {
        if (!newDepartmentCode.trim() || !newDepartmentName.trim()) {
          setModalNotification({
            isOpen: true,
            type: 'warning',
            title: 'Thiếu Thông Tin Khoa',
            message: 'Vui lòng nhập Mã khoa và Tên khoa mới!',
          });
          setCreatingClass(false);
          return;
        }
        // Dữ liệu Khoa mới vừa được khởi tạo thành công từ API
        const createdDept = await classService.createDepartment(newDepartmentCode.trim(), newDepartmentName.trim());
        targetDeptId = String(createdDept.id);
      }

      // Mã ID Môn học cuối cùng sẽ dùng để tạo lớp học phần (Môn có sẵn hoặc Môn vừa tạo mới)
      let targetSubjectId = selectedSubjectId;
      if (selectedSubjectId === '__NEW__') {
        if (!newSubjectCode.trim() || !newSubjectName.trim()) {
          setModalNotification({
            isOpen: true,
            type: 'warning',
            title: 'Thiếu Thông Tin Môn Học',
            message: 'Vui lòng nhập Mã môn học và Tên môn học mới!',
          });
          setCreatingClass(false);
          return;
        }
        // Dữ liệu Môn học mới vừa được khởi tạo thành công từ API
        const createdSub = await classService.createSubject(
          newSubjectCode.trim(),
          newSubjectName.trim(),
          targetDeptId,
          newSubjectCredits || 3
        );
        targetSubjectId = String(createdSub.id);
      }

      // Mã ID Học kỳ cuối cùng sẽ gắn với lớp học phần (Học kỳ có sẵn hoặc Học kỳ vừa tạo mới)
      let targetSemesterId: number | undefined;
      if (selectedSemesterOption === '__NEW__') {
        if (!newSemesterName.trim()) {
          setModalNotification({
            isOpen: true,
            type: 'warning',
            title: 'Thiếu Tên Học Kỳ',
            message: 'Vui lòng nhập Tên Học Kỳ Mới!',
          });
          setCreatingClass(false);
          return;
        }
        // Dữ liệu Học kỳ mới vừa được khởi tạo thành công từ API
        const createdSem = await classService.createSemester(
          newSemesterName.trim(),
          newSemesterStartDate || undefined,
          newSemesterEndDate || undefined
        );
        targetSemesterId = createdSem.id;
      } else if (selectedSemesterOption) {
        targetSemesterId = Number(selectedSemesterOption);
      }

      // Danh sách các buổi học đã được sắp xếp lại theo thứ tự ngày và tiết học tăng dần
      const sortedLessons = sortLessonsChronologically(scheduleLessons);

      // Dữ liệu Lớp Học Phần mới vừa được tạo thành công trên hệ thống
      const createdClassGroup = await classService.createCourseSection({
        name: newClassGroupName.trim(),
        subjectId: targetSubjectId,
        semesterId: targetSemesterId,
        lecturerId: selectedLecturerId || undefined,
        totalSessions: newTotalSessions || 15,
        totalPeriods: newTotalPeriods || (newTotalSessions || 15) * 3,
        lessons: sortedLessons,
      });

      setNewClassGroupName('');
      setNewSubjectCode('');
      setNewSubjectName('');
      setNewDepartmentCode('');
      setNewDepartmentName('');
      setNewSemesterName('');
      setScheduleLessons([]);
      onCreated(createdClassGroup);
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Khởi Tạo Lớp Học Phần Thành Công',
        message: `Đã khởi tạo lớp học phần: ${createdClassGroup.name} (${sortedLessons.length} buổi học).`,
        subMessage: 'Lớp học phần và lịch học đã được lưu vào hệ thống.',
        closeParentOnConfirm: true,
      });
    } catch (err: any) {
      console.error('Lỗi tạo lớp học phần:', err);
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Không Thể Tạo Lớp Học Phần',
        message:
          err.response?.data?.message ||
          'Không thể tạo lớp học phần mới! (Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau)',
      });
    } finally {
      setCreatingClass(false);
    }
  };

  if (!isOpen) return null;

  // Chuỗi ngày hôm nay định dạng YYYY-MM-DD dùng để hiển thị nhãn học kỳ chưa diễn ra trên dropdown
  const todayStr = getLocalTodayISO();
  // Ngày bắt đầu của học kỳ đang chọn hoặc đang nhập mới dùng để truyền xuống bộ kiểm tra lịch buổi học
  const activeSemesterStart =
    selectedSemesterOption === '__NEW__'
      ? newSemesterStartDate
      : semestersList.find((s) => String(s.id) === String(selectedSemesterOption))?.startDate;
  // Ngày kết thúc của học kỳ đang chọn hoặc đang nhập mới dùng để truyền xuống bộ kiểm tra lịch buổi học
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
                // Hàm xử lý khi thay đổi Khoa/Viện: cập nhật Khoa đang chọn và tự động đồng bộ lại danh sách Môn học tương ứng (@author baodang96)
                // Mã ID của Khoa vừa được người dùng chọn trên dropdown
                const deptId = e.target.value;
                setSelectedDepartmentId(deptId);
                if (deptId === '__NEW__') {
                  if (subjectsList.length > 0) {
                    // Cờ kiểm tra xem môn học đang chọn hiện tại có nằm trong danh sách môn học hay không
                    const exists = subjectsList.some((s) => String(s.id) === String(selectedSubjectId));
                    if (!exists && selectedSubjectId !== '__NEW__') {
                      setSelectedSubjectId(String(subjectsList[0].id));
                    }
                  } else {
                    setSelectedSubjectId('__NEW__');
                  }
                } else {
                  // Danh sách các môn học thuộc Khoa vừa được chọn
                  const subs = subjectsList.filter((s) => String(s.departmentId) === String(deptId));
                  setSelectedSubjectId(subs.length > 0 ? String(subs[0].id) : '__NEW__');
                }
              }}
              className="input-field font-bold bg-[#f0f4fc] cursor-pointer"
            >
              {departmentsList.map((dept) => (
                <option key={dept.id} value={String(dept.id)}>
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
                .filter((s) => selectedDepartmentId === '__NEW__' || String(s.departmentId) === String(selectedDepartmentId))
                .map((sbj) => (
                  <option key={sbj.id} value={String(sbj.id)}>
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
                  // Cờ xác định học kỳ có ngày bắt đầu sau ngày hiện tại (chưa diễn ra)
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
                  // Hàm cập nhật tổng số buổi học và tự động gợi ý tổng số tiết theo bội số 3 tiết/buổi (@author baodang96)
                  // Giá trị số buổi học hợp lệ (đảm bảo tối thiểu là 1 buổi)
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
                // Hàm tự gọi tìm và hiển thị thông tin giảng viên đang được chọn trên ô chọn (@author baodang96)
                // Đối tượng thông tin giảng viên khớp với selectedLecturerId hiện tại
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
                      // Cờ đánh dấu giảng viên ở dòng hiện tại đang là người được chọn
                      const isSelected = lec.id === selectedLecturerId;
                      return (
                        <button
                          key={lec.id}
                          type="button"
                          onClick={() => {
                            // Hàm chọn giảng viên phụ trách và đóng menu thả xuống (@author baodang96)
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
            externalErrors={lecturerConflictErrors}
            externalRowErrors={lecturerConflictRowErrors}
            checkingExternal={checkingLecturerConflicts}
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

      <NotificationModal
        isOpen={modalNotification.isOpen}
        onClose={() => {
          const shouldCloseParent = modalNotification.closeParentOnConfirm;
          setModalNotification((prev) => ({ ...prev, isOpen: false, closeParentOnConfirm: false }));
          if (shouldCloseParent) {
            onClose();
          }
        }}
        type={modalNotification.type}
        title={modalNotification.title}
        message={modalNotification.message}
        subMessage={modalNotification.subMessage}
      />
    </div>,
    document.body
  );
}
