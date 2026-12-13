import { useEffect, useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAuth } from '../contexts/AuthContext';
import { sessionService, SessionResponse } from '../services/sessionService';
import { classService, ClassGroupDto, StudentDto, SemesterDto, CourseLessonDto } from '../services/classService';
import { scoreService, ScoreConfig, ClassScoreStatistics } from '../services/scoreService';
import { downloadStudentTemplate, parseStudentFile } from '../utils/fileUtils';
import CourseLessonsPanel from '../components/CourseLessonsPanel';
import CreateCourseModal from '../components/CreateCourseModal';
import WeeklyTimetableGrid from '../components/WeeklyTimetableGrid';
import LecturerLessonActionModal from '../components/LecturerLessonActionModal';
import { getLocalTodayISO } from '../utils/scheduleUtils';

/**
 * Component trang tổng quan chính (Dashboard) của hệ thống điểm danh QR Code.
 * Cách hoạt động: Lấy thông tin người dùng đang đăng nhập từ `AuthContext`, kiểm tra thuộc tính `role`
 * để phân luồng và trả về giao diện bảng điều khiển phù hợp (`StudentDashboard` cho sinh viên,
 * `LecturerDashboard` cho giảng viên, hoặc mặc định `AdminDashboard` cho quản trị viên).
 * @author baodang96
 */
export default function Dashboard() {
  // Biến lấy thông tin người dùng hiện tại (bao gồm id, tên, vai trò role) từ ngữ cảnh xác thực AuthContext
  const { user } = useAuth();

  if (user?.role === 'STUDENT') return <StudentDashboard />;
  if (user?.role === 'LECTURER') return <LecturerDashboard />;
  return <AdminDashboard />;
}

/**
 * Component bảng điều khiển tổng quan dành riêng cho Giảng viên (role LECTURER).
 * Cách hoạt động: Khi khởi tạo, component gọi API tải lịch giảng dạy trong tuần của giảng viên và thiết lập
 * chu kỳ tự động làm mới ngầm mỗi 30 giây; hiển thị lưới thời khóa biểu hàng tuần và mở modal thao tác
 * tạo phiên điểm danh QR hoặc xem chi tiết khi giảng viên nhấp vào một buổi dạy cụ thể.
 * @author baodang96
 */
function LecturerDashboard() {
  // Biến hàm điều hướng trang của React Router dùng để chuyển sang trang quản lý phiên điểm danh
  const navigate = useNavigate();
  // State lưu trữ danh sách các buổi giảng dạy trong lịch tuần của giảng viên
  const [scheduleLessons, setScheduleLessons] = useState<CourseLessonDto[]>([]);
  // State cờ đánh dấu trạng thái đang tải dữ liệu lịch giảng dạy lần đầu để hiển thị hiệu ứng chờ
  const [loading, setLoading] = useState(true);
  // State lưu trữ thông tin buổi dạy đang được giảng viên nhấp chọn trên thời khóa biểu để mở modal thao tác
  const [selectedScheduleLesson, setSelectedScheduleLesson] = useState<CourseLessonDto | null>(null);

  /**
   * Hàm bất đồng bộ tải danh sách lịch giảng dạy của giảng viên hiện tại từ máy chủ.
   * Cách hoạt động: Nhận tham số `isBackground` (mặc định `false`); nếu không phải tải ngầm thì bật `loading = true`,
   * sau đó gọi API `classService.getMySchedule()` để cập nhật `scheduleLessons`. Nếu xảy ra lỗi và không phải tải ngầm
   * thì đặt lại danh sách rỗng, cuối cùng tắt cờ `loading`.
   * @param isBackground Cờ xác định việc tải dữ liệu diễn ra ngầm định kỳ (không làm nháy giao diện loading)
   * @author baodang96
   */
  const loadSchedule = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      // Biến lưu trữ mảng dữ liệu các buổi giảng dạy trả về từ API lịch cá nhân
      const data = await classService.getMySchedule();
      setScheduleLessons(data || []);
    } catch (err) {
      console.error('Lỗi khi tải lịch giảng dạy:', err);
      if (!isBackground) setScheduleLessons([]);
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  // Hook hiệu ứng chạy một lần khi gắn component để tải lịch dạy ban đầu và tự động làm mới ngầm mỗi 30 giây
  useEffect(() => {
    loadSchedule();
    // Biến lưu ID của bộ đếm thời gian định kỳ 30 giây nhằm làm mới lịch giảng dạy ngầm và dọn dẹp khi unmount
    const interval = setInterval(() => loadSchedule(true), 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            CỔNG HỌC VỤ IUH · BÀN LÀM VIỆC GIẢNG VIÊN
          </div>
          <h1 className="page-title text-2xl font-black text-[#022448]">Tổng Quan Lịch Giảng Dạy</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Theo dõi toàn bộ lịch giảng dạy các lớp học phần trong tuần. Nhấp vào buổi học để tạo phiên điểm danh QR.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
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

      {/* Weekly Teaching Schedule across all courses of the Lecturer */}
      <WeeklyTimetableGrid
        role="LECTURER"
        lessons={scheduleLessons}
        loading={loading}
        onLessonClick={(lesson) => setSelectedScheduleLesson(lesson)}
      />

      {/* Modal hỏi tạo phiên QR / xem chi tiết khi ấn vào buổi dạy */}
      <LecturerLessonActionModal
        lesson={selectedScheduleLesson}
        onClose={() => setSelectedScheduleLesson(null)}
        onSessionCreated={() => loadSchedule(true)}
      />
    </div>
  );
}

/**
 * Component bảng điều khiển tổng quan dành cho Quản trị viên hệ thống (role ADMIN) và quản lý lớp học phần.
 * Cách hoạt động: Tải đồng thời danh sách lớp học phần, danh sách học kỳ và lịch giảng dạy khi khởi tạo;
 * cho phép lọc lớp theo học kỳ và từ khóa tìm kiếm, nhập danh sách sinh viên qua tệp CSV/Excel, tạo lớp mới,
 * tự động tải chi tiết sĩ số, cấu hình điểm, thống kê chuyên cần, cảnh báo cấm thi và lịch sử phiên điểm danh
 * của lớp học phần đang chọn (kèm kiểm tra hết hạn phiên QR mỗi 30 giây).
 * @author baodang96
 */
function AdminDashboard() {
  // Biến lấy thông tin tài khoản người dùng đang đăng nhập từ AuthContext
  const { user } = useAuth();
  // Biến hàm điều hướng của React Router để chuyển sang các trang chi tiết sinh viên, điểm số, phiên điểm danh hoặc import
  const navigate = useNavigate();
  // Biến boolean kiểm tra người dùng hiện tại có quyền Quản trị viên (ADMIN) hay không
  const isAdmin = user?.role === 'ADMIN';

  // Primary Data States
  // State lưu trữ toàn bộ danh sách các lớp học phần lấy từ hệ thống
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  // State lưu trữ danh sách tên các học kỳ (đã loại trùng và sắp xếp theo thời gian) để hiển thị trong ô chọn học kỳ
  const [semesters, setSemesters] = useState<string[]>([]);
  // State lưu trữ tên học kỳ đang được người dùng lựa chọn để lọc danh sách lớp học phần
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  // State lưu trữ chuỗi từ khóa tìm kiếm lớp học phần theo mã học phần, tên lớp hoặc tên môn học
  const [classSearchQuery, setClassSearchQuery] = useState('');
  // State lưu trữ ID của lớp học phần đang được chọn để hiển thị thông tin thống kê chi tiết ở cột bên phải
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  // Detail Data States for Selected Class Group
  // State lưu trữ danh sách sinh viên đã đăng ký trong lớp học phần đang được chọn
  const [selectedClassStudents, setSelectedClassStudents] = useState<StudentDto[]>([]);
  // State lưu trữ danh sách các phiên điểm danh QR đã tạo của lớp học phần đang được chọn
  const [selectedClassSessions, setSelectedClassSessions] = useState<SessionResponse[]>([]);
  // State lưu trữ thông tin cấu hình tính điểm chuyên cần tự động của lớp học phần đang chọn
  const [scoreConfig, setScoreConfig] = useState<ScoreConfig | null>(null);
  // State lưu trữ dữ liệu thống kê điểm chuyên cần trung bình của cả lớp học phần đang chọn
  const [scoreStats, setScoreStats] = useState<ClassScoreStatistics | null>(null);

  // UI Loading & File States
  // State cờ biểu thị trạng thái đang tải dữ liệu tổng quan ban đầu của trang AdminDashboard
  const [loading, setLoading] = useState(true);
  // State cờ biểu thị trạng thái đang tải dữ liệu chi tiết (sinh viên, phiên, điểm) khi chuyển đổi lớp học phần
  const [loadingClassDetail, setLoadingClassDetail] = useState(false);
  // State cờ theo dõi trạng thái người dùng đang kéo tệp (drag over) vào vùng thả file import sinh viên
  const [dragActive, setDragActive] = useState(false);
  // State lưu trữ đối tượng tệp (.csv/.xlsx/.xls) mà quản trị viên đã chọn hoặc kéo thả để chuẩn bị import
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  // State cờ biểu thị trạng thái đang đọc và phân tích nội dung tệp danh sách sinh viên trước khi chuyển trang duyệt
  const [uploading, setUploading] = useState(false);

  // Admin Create Class Group Modal State
  // State cờ điều khiển việc đóng/mở hộp thoại (modal) tạo mới lớp học phần dành cho quản trị viên
  const [showCreateClassModal, setShowCreateClassModal] = useState(false);
  // State lưu trữ danh sách đầy đủ các đối tượng học kỳ (gồm ngày bắt đầu, ngày kết thúc, cờ học kỳ hiện tại) từ API
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);

  // Weekly Schedule State (Lecturer / Admin)
  // State lưu trữ danh sách tất cả các buổi học trong lịch tuần để hiển thị trên lưới thời khóa biểu
  const [scheduleLessons, setScheduleLessons] = useState<CourseLessonDto[]>([]);
  // State cờ biểu thị trạng thái đang tải dữ liệu lịch học hàng tuần trên lưới thời khóa biểu
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  // State lưu trữ buổi học đang được nhấp chọn trên lưới thời khóa biểu để hiển thị modal chi tiết/tạo phiên QR
  const [selectedScheduleLesson, setSelectedScheduleLesson] = useState<CourseLessonDto | null>(null);

  /**
   * Hàm bất đồng bộ làm mới lại dữ liệu lịch giảng dạy/lịch học hàng tuần trên bảng điều khiển.
   * Cách hoạt động: Bật cờ `loadingSchedule`, gọi API `classService.getMySchedule()` để lấy danh sách buổi học mới nhất
   * cập nhật vào `scheduleLessons` (nếu lỗi thì gán mảng rỗng), sau đó tắt cờ `loadingSchedule`.
   * @author baodang96
   */
  const refreshSchedule = async () => {
    setLoadingSchedule(true);
    try {
      // Biến lưu trữ danh sách các buổi học trong lịch tuần trả về từ API
      const data = await classService.getMySchedule();
      setScheduleLessons(data || []);
    } catch {
      setScheduleLessons([]);
    } finally {
      setLoadingSchedule(false);
    }
  };

  // 1. Fetch Class Groups & Build Semester List on Mount
  // Hook hiệu ứng khởi chạy một lần khi component được gắn vào DOM để tải toàn bộ dữ liệu nền ban đầu
  useEffect(() => {
    fetchInitialData();
  }, []);

  /**
   * Hàm bất đồng bộ tải dữ liệu khởi tạo cho trang tổng quan quản trị (lớp học phần, học kỳ, lịch tuần).
   * Cách hoạt động: Gọi song song 3 API (`getClassGroups`, `getSemesters`, `getMySchedule`) bằng `Promise.all`,
   * tổng hợp và loại bỏ trùng lặp danh sách học kỳ tùy theo quyền Admin hay Giảng viên, sắp xếp học kỳ theo
   * ngày bắt đầu tăng dần, tự động chọn học kỳ hiện tại (hoặc học kỳ mới nhất) và chọn sẵn lớp học phần đầu tiên
   * thuộc học kỳ đó để hiển thị ngay số liệu chi tiết.
   * @author baodang96
   */
  const fetchInitialData = async () => {
    setLoading(true);
    setLoadingSchedule(true);
    try {
      // Bộ ba biến nhận kết quả trả về song song gồm: danh sách lớp học phần, danh sách học kỳ và lịch buổi học
      const [groups, semsData, scheduleData] = await Promise.all([
        classService.getClassGroups(),
        classService.getSemesters(true).catch(() => []),
        classService.getMySchedule().catch(() => []),
      ]);
      setClassGroups(groups);
      setSemestersList(semsData);
      setScheduleLessons(scheduleData || []);

      // Extract & sort unique semesters
      // Biến mảng chứa tên các học kỳ trích xuất từ danh sách lớp học phần hiện có (bỏ các giá trị rỗng)
      const groupSemesters = groups.map((cg) => cg.semester).filter((s): s is string => !!s);
      // Biến mảng lưu danh sách tên các học kỳ duy nhất sau khi gộp và lọc theo phân quyền người dùng
      let extractedSemesters: string[];
      if (isAdmin) {
        // Biến mảng chứa tên tất cả các học kỳ được khai báo từ API quản lý học kỳ
        const apiSemesters = semsData.map((s) => s.name);
        extractedSemesters = Array.from(new Set([...apiSemesters, ...groupSemesters]));
      } else {
        // Giảng viên: chỉ load học kì mà bản thân có dữ liệu học phần
        extractedSemesters = Array.from(new Set(groupSemesters));
      }

      // Sort semesters chronologically by start date
      extractedSemesters.sort((a, b) => {
        // Biến thông tin chi tiết của học kỳ thứ nhất dùng để đối chiếu ngày bắt đầu khi sắp xếp
        const semA = semsData.find((s) => s.name === a);
        // Biến thông tin chi tiết của học kỳ thứ hai dùng để đối chiếu ngày bắt đầu khi sắp xếp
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
      // Biến lưu đối tượng học kỳ đang được đánh dấu là học kỳ hiện tại (`isCurrent = true`) trong hệ thống
      const currentSem = semsData.find((s) => s.isCurrent);
      // Biến xác định tên học kỳ mặc định sẽ được chọn khi mới vào trang (ưu tiên học kỳ hiện tại, sau đó đến kỳ mới nhất)
      const defaultSemester = (currentSem && extractedSemesters.includes(currentSem.name))
        ? currentSem.name
        : (extractedSemesters[extractedSemesters.length - 1] || extractedSemesters[0] || '');
      setSelectedSemester(defaultSemester);

      // Preselect the first class in that current semester
      // Biến tìm lớp học phần đầu tiên thuộc học kỳ mặc định để tự động hiển thị thông tin chi tiết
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
      setLoadingSchedule(false);
    }
  };

  // 2. Fetch Selected Class Group Detail Data whenever selectedClassId changes
  // Hook hiệu ứng theo dõi `selectedClassId`: mỗi khi chọn lớp khác sẽ tải lại danh sách sinh viên, phiên QR và thống kê điểm
  useEffect(() => {
    if (isAdmin || !selectedClassId) {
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
        // Biến mảng danh sách sinh viên của lớp đang chọn (đảm bảo luôn là mảng hợp lệ kể cả khi API trả về rỗng)
        const studentsList = studentsData || [];
        // Biến mảng danh sách phiên điểm danh đã được kiểm tra và đồng bộ lại trạng thái hết hạn QR phía client
        const formattedSessions = (sessionsData || []).map((s) => sessionService.checkAndUpdateStatus(s));
        setSelectedClassStudents(studentsList);
        setSelectedClassSessions(formattedSessions);
        setScoreConfig(configData);
        setScoreStats(statsData);
      })
      .finally(() => setLoadingClassDetail(false));
  }, [selectedClassId, isAdmin]);

  // 30-second periodic check for active sessions expiration on Dashboard
  // Hook hiệu ứng thiết lập chu kỳ 30 giây kiểm tra các phiên đang mở của lớp được chọn để tự động chuyển trạng thái khi hết hạn QR
  useEffect(() => {
    if (isAdmin || !selectedClassId) return;

    /**
     * Hàm kiểm tra định kỳ các phiên điểm danh đang hoạt động (`ACTIVE` hoặc `REOPENED`) của lớp hiện tại.
     * Cách hoạt động: Duyệt qua danh sách `selectedClassSessions`, kiểm tra từng phiên bằng `sessionService.isExpired(s)`;
     * nếu đã quá thời hạn QR thì chuyển trạng thái `REOPENED` thành `CLOSED` hoặc `ACTIVE` thành `EXPIRED`,
     * cập nhật `endedAt` và chỉ trả về mảng mới khi thực sự có sự thay đổi để tối ưu render.
     * @author baodang96
     */
    const checkExpiry30s = () => {
      setSelectedClassSessions((prev) => {
        // Biến cờ ghi nhận có bất kỳ phiên điểm danh nào vừa chuyển sang trạng thái hết hạn trong lần quét này hay không
        let hasChanges = false;
        // Biến mảng danh sách phiên điểm danh mới sau khi rà soát và cập nhật các phiên đã quá thời gian hiệu lực QR
        const updated = prev.map((s) => {
          if ((s.status === 'ACTIVE' || s.status === 'REOPENED') && sessionService.isExpired(s)) {
            hasChanges = true;
            // Biến xác định trạng thái đích sau khi hết hạn: phiên mở lại chuyển về CLOSED, phiên mở mới chuyển về EXPIRED
            const newStatus = s.status === 'REOPENED' ? ('CLOSED' as const) : ('EXPIRED' as const);
            return { ...s, status: newStatus, endedAt: s.qrExpiresAt };
          }
          return s;
        });
        return hasChanges ? updated : prev;
      });
    };

    checkExpiry30s();
    // Biến lưu ID bộ đếm lặp lại mỗi 30 giây để kiểm tra hạn phiên điểm danh và hủy bỏ khi đổi lớp hoặc unmount
    const interval30s = setInterval(checkExpiry30s, 30000);
    return () => clearInterval(interval30s);
  }, [selectedClassId, isAdmin]);

  /**
   * Hàm xử lý sự kiện khi người dùng thay đổi học kỳ trên thanh chọn (dropdown).
   * Cách hoạt động: Nhận tên học kỳ mới `newSemester`, cập nhật state `selectedSemester`, sau đó lọc các lớp
   * thuộc học kỳ mới và tự động chọn lớp đầu tiên trong danh sách (hoặc gán `null` nếu học kỳ chưa có lớp nào).
   * @param newSemester Tên học kỳ mới vừa được người dùng chọn
   * @author baodang96
   */
  const handleSemesterChange = (newSemester: string) => {
    setSelectedSemester(newSemester);
    // Biến mảng chứa danh sách các lớp học phần thuộc học kỳ mới vừa được chọn
    const groupsInNewSemester = classGroups.filter(
      (cg) => (cg.semester || 'HK2 (2025-2026)') === newSemester
    );
    if (groupsInNewSemester.length > 0) {
      setSelectedClassId(groupsInNewSemester[0].id);
    } else {
      setSelectedClassId(null);
    }
  };

  /**
   * Hàm mở hộp thoại (modal) tạo mới lớp học phần dành cho Quản trị viên.
   * Cách hoạt động: Đặt state `showCreateClassModal` thành `true` để hiển thị component `CreateCourseModal`.
   * @author baodang96
   */
  const openCreateClassModal = () => {
    setShowCreateClassModal(true);
  };

  /**
   * Hàm callback xử lý sau khi quản trị viên tạo mới thành công một lớp học phần.
   * Cách hoạt động: Nhận thông tin lớp vừa tạo `createdClassGroup`, gọi lại API `getClassGroups()` để cập nhật
   * danh sách lớp mới nhất, chuyển lớp đang chọn sang lớp vừa tạo và làm mới lại lưới thời khóa biểu tuần.
   * @param createdClassGroup Đối tượng thông tin lớp học phần vừa được tạo thành công từ máy chủ
   * @author baodang96
   */
  const handleClassCreated = async (createdClassGroup: ClassGroupDto) => {
    // Biến lưu danh sách toàn bộ lớp học phần mới nhất tải lại từ máy chủ sau khi thêm lớp mới
    const groups = await classService.getClassGroups();
    setClassGroups(groups);
    setSelectedClassId(createdClassGroup.id);
    refreshSchedule();
  };

  /**
   * Hàm xử lý sự kiện khi quản trị viên kéo và thả tệp danh sách sinh viên vào khung upload.
   * Cách hoạt động: Ngăn hành vi mở tệp mặc định của trình duyệt, tắt hiệu ứng kéo `dragActive`,
   * kiểm tra danh sách tệp trong `e.dataTransfer.files` và lưu tệp đầu tiên vào state `selectedFile`.
   * @param e Sự kiện kéo thả `React.DragEvent` trên vùng dropzone
   * @author baodang96
   */
  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  /**
   * Hàm xử lý sự kiện khi quản trị viên chọn tệp danh sách sinh viên từ hộp thoại chọn tệp máy tính.
   * Cách hoạt động: Kiểm tra `e.target.files` từ thẻ input file, nếu có tệp được chọn thì lưu tệp đầu tiên vào `selectedFile`.
   * @param e Sự kiện thay đổi giá trị của phần tử input file `React.ChangeEvent<HTMLInputElement>`
   * @author baodang96
   */
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  /**
   * Hàm bất đồng bộ đọc, phân tích tệp danh sách sinh viên đã chọn và chuyển sang trang kiểm duyệt trước khi import.
   * Cách hoạt động: Kiểm tra `selectedFile`, bật cờ `uploading`, đọc nội dung văn bản của tệp và phân tích bằng
   * `parseStudentCSV(text)`. Nếu không có bản ghi hợp lệ thì cảnh báo người dùng; nếu hợp lệ thì điều hướng sang
   * `/import-review` kèm dữ liệu sinh viên và tên tệp qua router state, cuối cùng tắt cờ `uploading`.
   * @author baodang96
   */
  const handleImport = async () => {
    if (!selectedFile) return;
    setUploading(true);

    try {
      // Biến mảng lưu danh sách các bản ghi sinh viên sau khi phân tích cú pháp từ tệp CSV/Excel
      const parsedStudents = await parseStudentFile(selectedFile);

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
  // Biến mảng lọc ra các lớp học phần thuộc đúng học kỳ đang được chọn trên thanh lọc
  const classGroupsInSemester = classGroups.filter(
    (cg) => (cg.semester || 'HK2 (2025-2026)') === selectedSemester
  );

  // Biến mảng lọc tiếp các lớp học phần trong học kỳ theo từ khóa tìm kiếm (khớp tên lớp, mã học phần hoặc tên môn học)
  const filteredClassGroups = classGroupsInSemester.filter(
    (cg) =>
      cg.name.toLowerCase().includes(classSearchQuery.toLowerCase()) ||
      cg.courseCode.toLowerCase().includes(classSearchQuery.toLowerCase()) ||
      cg.courseName.toLowerCase().includes(classSearchQuery.toLowerCase())
  );

  // Biến lưu đối tượng thông tin chi tiết của lớp học phần đang được người dùng chọn hiện tại
  const selectedClassGroup = classGroups.find((cg) => String(cg.id) === String(selectedClassId));

  // Statistics calculation for selected class
  // Biến lưu tổng sĩ số sinh viên đã đăng ký trong lớp học phần đang được chọn
  const totalStudentsCount = selectedClassStudents.length;

  // Biến chuỗi lưu tỷ lệ phần trăm điểm danh trung bình của cả lớp (mặc định là '100' khi chưa có buổi vắng)
  let averageAttendanceRate = '100';
  if (selectedClassSessions.length > 0) {
    // Biến tổng số lượt sinh viên đã có mặt điểm danh cộng dồn qua tất cả các phiên của lớp
    const totalAttended = selectedClassSessions.reduce((sum, s) => sum + (s.attendanceCount || 0), 0);
    // Biến tổng số lượt sinh viên dự kiến phải tham gia cộng dồn theo sĩ số của từng phiên điểm danh
    const totalExpected = selectedClassSessions.reduce((sum, s) => sum + (s.enrolledCount || 0), 0);
    if (totalExpected > 0) {
      averageAttendanceRate = ((totalAttended / totalExpected) * 100).toFixed(1);
    }
  } else if (selectedClassStudents.length > 0) {
    // Biến tổng tỷ lệ chuyên cần phần trăm của từng cá nhân sinh viên dùng để tính trung bình cộng khi chưa có danh sách phiên
    const sumRate = selectedClassStudents.reduce((acc, st) => {
      // Biến số buổi sinh viên đã có mặt điểm danh
      const attended = st.attendedCount ?? 0;
      // Biến tổng số buổi học đã tổ chức đối với sinh viên đó
      const total = st.totalSessions ?? 0;
      return acc + (total > 0 ? (attended / total) * 100 : 100);
    }, 0);
    averageAttendanceRate = (sumRate / selectedClassStudents.length).toFixed(1);
  }

  // Biến boolean kiểm tra xem lớp học phần hiện tại đã kích hoạt tính năng tính điểm chuyên cần tự động hay chưa
  const isScoringEnabled = scoreConfig?.enabled === true;
  // Biến chuỗi hiển thị điểm chuyên cần trung bình chung của lớp trên thẻ thống kê (hoặc thông báo chưa bật)
  let averageScoreText = 'Chưa bật tính điểm tự động';
  if (isScoringEnabled) {
    if (scoreStats?.overallAverageScore != null) {
      averageScoreText = `${scoreStats.overallAverageScore.toFixed(1)} / 10`;
    } else {
      averageScoreText = '10.0 / 10';
    }
  }

  // Biến tổng số buổi học định mức của toàn khóa học phần (mặc định 15 buổi nếu chưa cấu hình cụ thể)
  const courseTotal = selectedClassGroup?.totalSessions || 15;
  // Biến mảng lọc danh sách các sinh viên nằm trong nhóm nguy cơ cấm thi (tỷ lệ an toàn dưới 80% hoặc đã bị đánh dấu cấm thi)
  const atRiskStudents = selectedClassStudents.filter((st) => {
    // Biến số buổi học đã diễn ra của lớp tính cho sinh viên hiện tại
    const sessionsHeld = st.totalSessions ?? 0;
    // Biến số buổi học mà sinh viên hiện tại đã điểm danh có mặt
    const attended = st.attendedCount ?? 0;
    // Biến số buổi sinh viên đã vắng mặt (không âm)
    const missedCount = Math.max(0, sessionsHeld - attended);
    // Biến tỷ lệ phần trăm chuyên cần tối đa còn lại (mức độ an toàn) tính trên tổng số buổi của toàn học phần
    const safetyRate = Math.max(0, Math.round(((courseTotal - missedCount) / courseTotal) * 100));
    return safetyRate < 80 || st.examBanned === true;
  });
  // Biến đếm tổng số lượng sinh viên thuộc diện nguy cơ cấm thi của lớp đang chọn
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
            {isAdmin
              ? 'Theo dõi lịch học toàn trường theo tuần, khởi tạo lớp học phần mới hoặc nhập danh sách lớp hàng loạt.'
              : 'Chọn học kỳ và lớp học phần để xem chỉ số thống kê, sĩ số sinh viên, điểm chuyên cần và lịch sử phiên điểm danh.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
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
                onClick={() => navigate('/classes/bulk-import')}
                className="btn-secondary text-xs py-2.5 px-3.5 flex items-center gap-1.5 border-[#adc8f5] text-[#0055c9] hover:bg-[#e5eeff]"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Thêm Danh Sách Lớp Học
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

      {/* Weekly Teaching Schedule across all courses of the Lecturer/Admin */}
      <WeeklyTimetableGrid
        role={isAdmin ? 'ADMIN' : 'LECTURER'}
        lessons={scheduleLessons}
        selectedCourseId={isAdmin ? null : selectedClassId}
        selectedCourseName={isAdmin ? undefined : selectedClassGroup?.name}
        selectedSemester={isAdmin ? 'ALL' : selectedSemester}
        loading={loadingSchedule}
        onLessonClick={(lesson) => setSelectedScheduleLesson(lesson)}
      />

      {/* Main Grid (ẩn với Quản trị viên để giao diện Tổng quan chỉ tập trung vào lịch học và thao tác tạo lớp): Left Column (Semester Dropdown & Class Search List) + Right Section (Stats Cards & Sessions List) */}
      {!isAdmin && (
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
                  // Biến lưu đối tượng thông tin học kỳ tương ứng để kiểm tra cờ hiện tại và ngày bắt đầu
                  const semInfo = semestersList.find((s) => s.name === sem);
                  // Biến cờ xác định học kỳ đang duyệt có phải là học kỳ hiện tại hay không
                  const isCurrent = semInfo?.isCurrent;
                  // Biến chuỗi lưu ngày hôm nay theo định dạng chuẩn ISO (YYYY-MM-DD) tại múi giờ cục bộ
                  const todayStr = getLocalTodayISO();
                  // Biến boolean kiểm tra xem học kỳ này có ngày bắt đầu nằm trong tương lai (chưa diễn ra) hay không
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
                // Biến boolean kiểm tra xem thẻ lớp học phần hiện tại có đang được người dùng chọn hay không
                const isSelected = String(cg.id) === String(selectedClassId);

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
                        // Biến lưu thông tin học kỳ của lớp học phần hiện tại để kiểm tra ngày bắt đầu
                        const semInfo = semestersList.find(s => s.name === cg.semester);
                        // Biến chuỗi ngày hôm nay định dạng ISO dùng để so sánh mốc thời gian bắt đầu học kỳ
                        const todayStr = getLocalTodayISO();
                        // Biến boolean xác định lớp học phần thuộc học kỳ chưa bắt đầu diễn ra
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
                // Biến lưu thông tin học kỳ của lớp học phần đang được chọn để kiểm tra thời hạn đào tạo
                const semInfo = semestersList.find(s => s.name === selectedClassGroup.semester);
                // Biến chuỗi ngày hôm nay định dạng ISO tại múi giờ máy trạm
                const todayStr = getLocalTodayISO();
                // Biến boolean kiểm tra xem lớp học phần đang chọn có thuộc học kỳ chưa bắt đầu hay không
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

              {/* Course Lessons Schedule Panel (Admin can edit upcoming lessons) */}
              <CourseLessonsPanel
                courseId={selectedClassGroup.id}
                courseName={selectedClassGroup.name}
                totalSessions={selectedClassGroup.totalSessions}
                totalPeriods={selectedClassGroup.totalPeriods}
                isAdmin={isAdmin}
              />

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
                                {session.status === 'ACTIVE' ? ' Đang mở (LIVE)' : session.status === 'REOPENED' ? ' Mở lại (Muộn)' : session.status === 'EXPIRED' ? 'Hết hạn QR' : 'Đã đóng'}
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
      )}

      {/* ADMIN MODAL: TẠO LỚP HỌC PHẦN MỚI (Shared Component) */}
      <CreateCourseModal
        isOpen={showCreateClassModal}
        onClose={() => setShowCreateClassModal(false)}
        onCreated={handleClassCreated}
      />

      {/* LECTURER / ADMIN MODAL: CHI TIẾT BUỔI DẠY & HỎI TẠO PHIÊN QR */}
      <LecturerLessonActionModal
        lesson={selectedScheduleLesson}
        onClose={() => setSelectedScheduleLesson(null)}
        onSelectCourse={(courseId) => setSelectedClassId(courseId)}
        onSessionCreated={refreshSchedule}
      />
    </div>
  );
}

/**
 * Component bảng điều khiển tổng quan dành riêng cho Sinh viên (role STUDENT).
 * Cách hoạt động: Khi gắn vào DOM, component gọi API tải lịch học tuần của sinh viên, đồng thời thiết lập
 * bộ đếm tự động làm mới ngầm mỗi 15 giây và lắng nghe sự kiện `focus` của cửa sổ trình duyệt để phát hiện
 * tức thời các phiên điểm danh QR đang mở trực tiếp; hiển thị biểu ngữ thông báo khẩn cho buổi học đang mở QR,
 * lưới lịch học tuần và hộp thoại chi tiết trạng thái điểm danh của từng buổi học.
 * @author baodang96
 */
function StudentDashboard() {
  // Biến lấy thông tin sinh viên đang đăng nhập (tên hiển thị, mã người dùng, vai trò) từ AuthContext
  const { user } = useAuth();
  // Biến hàm điều hướng trang của React Router dùng để chuyển nhanh sang màn hình quét mã QR (`/scan`)
  const navigate = useNavigate();
  // State cờ đánh dấu trạng thái đang tải dữ liệu lịch học lần đầu của sinh viên
  const [loading, setLoading] = useState(true);
  // State lưu trữ danh sách các buổi học trong tuần kèm trạng thái phiên QR và kết quả điểm danh cá nhân của sinh viên
  const [scheduleLessons, setScheduleLessons] = useState<CourseLessonDto[]>([]);
  // State lưu trữ thông tin buổi học đang được sinh viên nhấp chọn trên thời khóa biểu để xem modal chi tiết
  const [selectedStudentLesson, setSelectedStudentLesson] = useState<CourseLessonDto | null>(null);

  // Hook hiệu ứng khởi tạo lịch học sinh viên, tự động cập nhật ngầm mỗi 15 giây và làm mới ngay khi quay lại tab trình duyệt
  useEffect(() => {
    loadStudentSchedule();

    // Auto-refresh periodically to detect active QR sessions live
    // Biến lưu ID của bộ đếm lặp lại mỗi 15 giây nhằm tải ngầm lịch học để kịp thời phát hiện phiên QR mới mở
    const interval = setInterval(() => {
      loadStudentSchedule(true);
    }, 15000);

    /**
     * Hàm xử lý sự kiện khi cửa sổ trình duyệt nhận lại tiêu điểm (`focus`).
     * Cách hoạt động: Gọi `loadStudentSchedule(true)` để cập nhật ngầm dữ liệu lịch học và trạng thái phiên QR mới nhất.
     * @author baodang96
     */
    const onFocus = () => loadStudentSchedule(true);
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  /**
   * Hàm bất đồng bộ tải danh sách lịch học và trạng thái điểm danh cá nhân của sinh viên từ máy chủ.
   * Cách hoạt động: Nhận cờ `isBackground` (mặc định `false`); nếu không phải tải ngầm thì bật `loading = true`,
   * gọi API `classService.getMySchedule()` để lưu dữ liệu vào `scheduleLessons`. Nếu gặp lỗi khi tải lần đầu thì
   * gán mảng rỗng, cuối cùng tắt cờ `loading`.
   * @param isBackground Cờ xác định việc làm mới diễn ra ngầm không hiển thị màn hình chờ
   * @author baodang96
   */
  const loadStudentSchedule = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      // Biến mảng lưu dữ liệu lịch các buổi học của sinh viên trả về từ API
      const scheduleData = await classService.getMySchedule();
      setScheduleLessons(scheduleData || []);
    } catch (err) {
      console.error('Lỗi khi tải lịch học sinh viên:', err);
      if (!isBackground) setScheduleLessons([]);
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  /**
   * Biến ghi nhớ (`useMemo`) danh sách các buổi học hiện đang mở phiên điểm danh QR mà sinh viên cần quét mã.
   * Cách hoạt động: Lọc từ `scheduleLessons` các buổi có trạng thái phiên là `ACTIVE` (đang mở) hoặc `REOPENED` (mở lại đi trễ)
   * và trạng thái điểm danh cá nhân của sinh viên chưa được xác nhận có mặt (`VERIFIED`) hoặc đi trễ (`LATE`).
   * @author baodang96
   */
  const activeLessonsForStudent = useMemo(() => {
    return scheduleLessons.filter(
      (l) =>
        (l.sessionStatus === 'ACTIVE' || l.sessionStatus === 'REOPENED') &&
        l.myAttendanceStatus !== 'VERIFIED' &&
        l.myAttendanceStatus !== 'LATE'
    );
  }, [scheduleLessons]);

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            Xin Chào, {user?.name}
          </div>
          <h1 className="page-title text-2xl font-black text-[#022448]">Tổng Quan Lịch Học Theo Tuần</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Theo dõi lịch học các lớp học phần trong tuần và trạng thái điểm danh của từng buổi.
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
      {activeLessonsForStudent.length > 0 && (
        <div className="space-y-3">
          {activeLessonsForStudent.map((lesson) => (
            <div
              key={lesson.id}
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
                        {lesson.sessionStatus === 'REOPENED'
                          ? 'ĐANG MỞ LẠI ĐIỂM DANH (ĐI TRỄ)'
                          : 'ĐANG MỞ ĐIỂM DANH TRỰC TIẾP (LIVE)'}
                      </span>
                    </div>
                    <h3 className="text-lg font-black font-display text-white">
                      {lesson.courseName} — {lesson.subjectName || lesson.courseCode}
                    </h3>
                    <p className="text-xs text-white/90 font-medium mt-0.5">
                      Buổi {lesson.lessonOrder} · Tiết {lesson.startPeriod}–{lesson.endPeriod} ({lesson.startTime}–{lesson.endTime}) · GV: <strong className="text-white">{lesson.lecturerName || 'IUH'}</strong>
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

      {/* Weekly Schedule Grid */}
      <WeeklyTimetableGrid
        role="STUDENT"
        lessons={scheduleLessons}
        loading={loading}
        onLessonClick={(lesson) => setSelectedStudentLesson(lesson)}
      />

      {/* Student Lesson Detail Modal */}
      {selectedStudentLesson && createPortal(
        <div className="fixed inset-0 z-[9999] bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-iuh-200 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-iuh-100">
              <div>
                <span className="text-[10px] font-extrabold text-[#0055c9] uppercase bg-[#e5eeff] px-2 py-0.5 rounded border border-[#adc8f5]">
                  Chi Tiết Buổi Học
                </span>
                <h3 className="text-base font-black text-[#022448] mt-1">
                  {selectedStudentLesson.subjectName || selectedStudentLesson.courseName}
                </h3>
                <p className="text-xs text-slate-500 font-semibold">
                  {selectedStudentLesson.courseName} · {selectedStudentLesson.courseCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentLesson(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#f0f4fc] border border-iuh-200 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Buổi & Ngày</span>
                <span className="font-black text-[#022448]">
                  Buổi {selectedStudentLesson.lessonOrder} · {selectedStudentLesson.lessonDate.split('-').reverse().join('/')}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Tiết & Giờ Học</span>
                <span className="font-black text-[#0055c9]">
                  Tiết {selectedStudentLesson.startPeriod}–{selectedStudentLesson.endPeriod} ({selectedStudentLesson.startTime}–{selectedStudentLesson.endTime})
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Giảng Viên</span>
                <span className="font-bold text-[#022448]">{selectedStudentLesson.lecturerName || 'IUH'}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-xs flex items-center justify-between">
              <span className="font-bold text-slate-600">Trạng thái điểm danh:</span>
              {selectedStudentLesson.sessionStatus === 'ACTIVE' || selectedStudentLesson.sessionStatus === 'REOPENED' ? (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-extrabold">
                   Đang mở điểm danh QR
                </span>
              ) : selectedStudentLesson.myAttendanceStatus === 'VERIFIED' ? (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold border border-emerald-200">
                   Có mặt đúng giờ
                </span>
              ) : selectedStudentLesson.myAttendanceStatus === 'LATE' ? (
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-extrabold border border-amber-200">
                   Đi học muộn
                </span>
              ) : selectedStudentLesson.myAttendanceStatus === 'EXCUSED' ? (
                <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-[#0055c9] font-extrabold border border-blue-200">
                  Vắng có phép
                </span>
              ) : selectedStudentLesson.myAttendanceStatus === 'ABSENT' ? (
                <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-extrabold border border-rose-200">
                  ✕ Vắng mặt
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold">
                  {selectedStudentLesson.status === 'UPCOMING' ? ' Chưa diễn ra' : ' Chưa có phiên QR'}
                </span>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSelectedStudentLesson(null)}
                className="btn-secondary flex-1 py-2.5 text-xs font-bold"
              >
                Đóng
              </button>
              {(selectedStudentLesson.sessionStatus === 'ACTIVE' || selectedStudentLesson.sessionStatus === 'REOPENED') &&
                selectedStudentLesson.myAttendanceStatus !== 'VERIFIED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentLesson(null);
                      navigate('/scan');
                    }}
                    className="btn-primary flex-1 py-2.5 text-xs font-bold"
                  >
                    Quét QR Ngay
                  </button>
                )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
