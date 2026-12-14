import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { classService, ClassGroupDto } from '../services/classService';
import { ParsedStudent, SAMPLE_45_STUDENTS } from '../utils/fileUtils';
import CreateCourseModal from '../components/CreateCourseModal';
import { NotificationModal } from '../components/NotificationModal';

/**
 * Cấu trúc dữ liệu lưu kết quả kiểm tra tính hợp lệ và đối soát trùng lặp của từng sinh viên trước khi thêm vào lớp học phần.
 * Tác giả: baodang96
 */
interface ValidatedStudent {
  // Đối tượng chứa thông tin chi tiết của sinh viên được trích xuất từ tệp nhập liệu hoặc bảng chỉnh sửa
  student: ParsedStudent;
  // Cờ đánh dấu sinh viên có hợp lệ (đủ thông tin và không bị trùng lặp trong lớp hoặc trong tệp) hay không
  isValid: boolean;
  // Chuỗi mô tả chi tiết lý do hợp lệ hoặc nguyên nhân bị từ chối / trùng lặp
  reason?: string;
  // Thông báo trùng lịch học với môn khác nếu có
  scheduleConflictMessage?: string;
}

/**
 * Trang kiểm tra, rà soát và chỉnh sửa danh sách sinh viên từ tệp nhập liệu (CSV/Excel) trước khi thêm vào lớp học phần.
 * Cách hoạt động:
 * - Nhận danh sách sinh viên và tên tệp từ `location.state` (do trang trước truyền sang) hoặc sử dụng dữ liệu mẫu mặc định.
 * - Tải danh sách các lớp học phần hiện có từ máy chủ khi khởi tạo trang và cho phép Admin tạo nhanh lớp mới nếu cần.
 * - Hỗ trợ giảng viên / quản trị viên chỉnh sửa trực tiếp từng trường thông tin, thêm dòng mới hoặc xóa dòng sinh viên trên bảng.
 * - Thực hiện quy trình kiểm tra 2 bước: (1) Kiểm tra tài khoản sinh viên đã tồn tại trong hệ thống chưa (hỗ trợ tạo tài khoản hàng loạt với mật khẩu mặc định `1111` hoặc loại bỏ khỏi danh sách), và (2) Đối soát trùng lặp MSSV/Email với danh sách lớp hiện tại cũng như nội bộ tệp trước khi chèn các sinh viên hợp lệ vào lớp học phần.
 * @author baodang96
 */
export default function ImportReviewPage() {
  // Thông tin người dùng đang đăng nhập lấy từ AuthContext để kiểm tra quyền hạn (như quyền ADMIN)
  const { user } = useAuth();
  // Đối tượng location của React Router dùng để truy xuất dữ liệu danh sách sinh viên và tên tệp truyền qua route state
  const location = useLocation();
  // Hàm điều hướng của React Router dùng để chuyển trang về tổng quan hoặc sang trang danh sách sinh viên của lớp
  const navigate = useNavigate();

  // Danh sách sinh viên khởi tạo ban đầu lấy từ state truyền sang từ Dashboard hoặc dùng mẫu 45 sinh viên mặc định
  const initialStudents: ParsedStudent[] = location.state?.students || SAMPLE_45_STUDENTS;

  // Tên tệp danh sách sinh viên đã tải lên lấy từ route state hoặc tên tệp mẫu mặc định để hiển thị trên giao diện
  const fileName = location.state?.fileName || 'mau_danh_sach_sinh_vien.csv';

  // State lưu trữ danh sách sinh viên hiện tại trên bảng để phục vụ hiển thị, chỉnh sửa trực tiếp, thêm hoặc xóa dòng
  const [students, setStudents] = useState<ParsedStudent[]>(initialStudents);
  // State lưu danh sách các lớp học phần tải từ máy chủ để hiển thị trong ô chọn lớp nhận sinh viên
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  // State lưu mã định danh (ID dạng chuỗi) của lớp học phần đang được người dùng chọn để thêm sinh viên vào
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  // State cờ đánh dấu trang đang tải dữ liệu danh sách lớp học phần lần đầu tiên
  const [loading, setLoading] = useState(true);
  // State cờ đánh dấu hệ thống đang gửi yêu cầu lưu danh sách sinh viên hợp lệ vào lớp học phần lên máy chủ
  const [submitting, setSubmitting] = useState(false);
  // State cờ đánh dấu hệ thống đang thực hiện đối soát tài khoản và kiểm tra trùng lặp danh sách sinh viên
  const [validating, setValidating] = useState(false);

  // State lưu danh sách các sinh viên trong tệp được phát hiện chưa có tài khoản người dùng trong hệ thống
  const [nonExistentStudents, setNonExistentStudents] = useState<ParsedStudent[]>([]);
  // State cờ đánh dấu đang gọi API đăng ký hàng loạt tài khoản mới vào hệ thống cho nhóm sinh viên chưa tồn tại
  const [addingToSystem, setAddingToSystem] = useState(false);

  // State điều khiển việc đóng/mở hộp thoại (modal) hiển thị báo cáo kết quả đối soát trùng lặp với danh sách lớp
  const [showValidationModal, setShowValidationModal] = useState(false);

  const [modalNotification, setModalNotification] = useState<{
    isOpen: boolean;
    type: 'success' | 'warning' | 'error' | 'info';
    title: string;
    message: string;
    subMessage?: string;
    confirmText?: string;
    redirectPayload?: {
      courseId: string;
      message: string;
      addedStudents: ParsedStudent[];
    };
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });
  // State lưu mảng kết quả kiểm tra hợp lệ kèm lý do chi tiết của từng sinh viên để hiển thị trong modal đối soát
  const [validationResults, setValidationResults] = useState<ValidatedStudent[]>([]);
  // State xác nhận chấp nhận cho sinh viên bị trùng lịch học (chỉ dùng khi phát hiện trùng lịch)
  const [acceptScheduleConflicts, setAcceptScheduleConflicts] = useState(false);

  // State điều khiển việc đóng/mở hộp thoại tạo lớp học phần mới (CreateCourseModal) dành riêng cho Quản trị viên
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Biến cờ xác định người dùng hiện tại có vai trò Quản trị viên (ADMIN) hay không để hiển thị nút tạo lớp mới
  const isAdmin = user?.role === 'ADMIN';

  /**
   * Hook useEffect chạy một lần duy nhất khi component được gắn (mount) vào DOM.
   * Cách hoạt động: Gọi API `classService.getClassGroups()` để lấy toàn bộ danh sách lớp học phần lưu vào state `classGroups`,
   * bỏ qua lỗi nếu xảy ra sự cố mạng và luôn tắt trạng thái chờ `loading` trong nhánh `finally`.
   * Tác giả: baodang96
   */
  useEffect(() => {
    classService
      .getClassGroups()
      .then((groups) => {
        setClassGroups(groups);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  /**
   * Hàm xử lý cập nhật giá trị một trường thông tin cụ thể của sinh viên khi người dùng chỉnh sửa trực tiếp trên bảng.
   * Cách hoạt động: Nhận vào vị trí dòng `index`, tên trường `field` thuộc `ParsedStudent` và giá trị mới `value`;
   * tạo bản sao mảng `students`, cập nhật thuộc tính tương ứng của phần tử tại `index` và lưu lại vào state `students`.
   * @author baodang96
   */
  const handleFieldChange = (index: number, field: keyof ParsedStudent, value: string) => {
    setStudents((prev) => {
      // Bản sao nông của danh sách sinh viên trước đó để đảm bảo tính bất biến (immutability) khi cập nhật state
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  /**
   * Hàm xử lý xóa một dòng sinh viên tại vị trí chỉ định ra khỏi bảng dữ liệu.
   * Cách hoạt động: Nhận chỉ số dòng `index`, lấy thông tin sinh viên sắp bị xóa để đối chiếu, lọc bỏ phần tử tại `index`
   * khỏi state `students`, đồng thời nếu sinh viên đó cũng đang nằm trong danh sách cảnh báo `nonExistentStudents` thì xóa đồng bộ khỏi đó.
   * @author baodang96
   */
  const handleRemoveRow = (index: number) => {
    // Đối tượng sinh viên tại vị trí dòng bị xóa dùng để kiểm tra và loại bỏ đồng thời khỏi danh sách chưa tồn tại
    const studentToRemove = students[index];
    setStudents((prev) => prev.filter((_, i) => i !== index));
    // Nếu sinh viên bị xóa cũng nằm trong nonExistentStudents thì đồng thời xóa ra
    if (studentToRemove) {
      setNonExistentStudents((prev) =>
        prev.filter(
          (s) =>
            s.studentId !== studentToRemove.studentId ||
            s.email !== studentToRemove.email
        )
      );
    }
  };

  /**
   * Hàm xử lý thêm mới một dòng sinh viên trống vào cuối bảng chỉnh sửa.
   * Cách hoạt động: Tính số thứ tự tiếp theo dựa trên số lượng sinh viên hiện có, khởi tạo một đối tượng `ParsedStudent`
   * với mã sinh viên tự động gợi ý (`SV2025xxx`), giới tính mặc định `'Nam'` và tên lớp danh nghĩa lấy theo lớp đang chọn
   * (hoặc mặc định `'DHKTPM17A'`), sau đó nối vào cuối mảng state `students`.
   * @author baodang96
   */
  const handleAddRow = () => {
    // Số thứ tự tiếp theo dựa trên tổng số dòng hiện tại để tạo mã số sinh viên gợi ý tự động
    const newIdx = students.length + 1;
    setStudents((prev) => [
      ...prev,
      {
        studentId: `SV2025${newIdx.toString().padStart(3, '0')}`,
        name: '',
        email: '',
        gender: 'Nam',
        phone: '',
        dob: '',
        classGroupName: selectedClassGroup?.name || 'DHKTPM17A',
      },
    ]);
  };

  // Đối tượng lớp học phần đang được chọn được tìm từ danh sách `classGroups` dựa theo `selectedClassId`
  const selectedClassGroup = classGroups.find((g) => String(g.id) === String(selectedClassId));

  /**
   * Hàm xử lý sự kiện mở hộp thoại (modal) tạo lớp học phần mới dành cho Quản trị viên.
   * Cách hoạt động: Cập nhật state `showCreateModal` thành `true` để hiển thị component `CreateCourseModal`.
   * @author baodang96
   */
  const openCreateModalHandler = () => {
    setShowCreateModal(true);
  };

  /**
   * Hàm callback bất đồng bộ được kích hoạt ngay sau khi Quản trị viên tạo thành công một lớp học phần mới từ modal.
   * Cách hoạt động: Nhận thông tin lớp vừa tạo `createdClassGroup`, gọi lại API `classService.getClassGroups()` để làm mới
   * danh sách lớp học phần trong `classGroups` và tự động chọn ngay lớp vừa tạo thông qua `setSelectedClassId`.
   * @author baodang96
   */
  const handleClassCreated = async (createdClassGroup: ClassGroupDto) => {
    // Danh sách lớp học phần mới nhất tải lại từ máy chủ sau khi vừa khởi tạo thêm lớp mới
    const groups = await classService.getClassGroups();
    setClassGroups(groups);
    setSelectedClassId(String(createdClassGroup.id));
  };

  /**
   * Hàm thực hiện Bước 1 của quy trình kiểm tra hợp lệ: xác minh các sinh viên trong bảng đã có tài khoản trong hệ thống hay chưa.
   * Cách hoạt động:
   * - Kiểm tra điều kiện đầu vào: danh sách `students` không được rỗng và người dùng phải chọn lớp học phần (`selectedClassId`).
   * - Bật trạng thái `validating` và gọi API `classService.checkStudentsExistence(students)`.
   * - Nếu phát hiện có sinh viên chưa tồn tại (`existCheck.nonExistent`), lưu danh sách đó vào `nonExistentStudents`, tắt `validating` và cuộn trang lên khu vực cảnh báo để người dùng xử lý.
   * - Nếu toàn bộ sinh viên đã có tài khoản trong hệ thống, xóa danh sách cảnh báo và chuyển tiếp sang Bước 2 (`proceedClassRosterValidation`) để đối soát trùng lặp trong lớp.
   * @author baodang96
   */
  const handleValidateAndOpenModal = async () => {
    if (students.length === 0) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Danh Sách Rỗng',
        message: 'Danh sách sinh viên rỗng! Vui lòng thêm ít nhất 1 sinh viên.',
      });
      return;
    }
    if (!selectedClassId || String(selectedClassId).trim() === '') {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Chưa Chọn Lớp Học Phần',
        message: 'Vui lòng chọn lớp học phần để thêm sinh viên.',
      });
      return;
    }

    setValidating(true);
    try {
      // Kết quả kiểm tra từ máy chủ chứa danh sách các sinh viên chưa có tài khoản người dùng trong hệ thống
      const existCheck = await classService.checkStudentsExistence(students);
      if (existCheck.nonExistent && existCheck.nonExistent.length > 0) {
        setNonExistentStudents(existCheck.nonExistent);
        setValidating(false);
        // Cuộn lên phần cảnh báo sinh viên chưa tồn tại
        window.scrollTo({ top: 120, behavior: 'smooth' });
        return;
      }

      // Nếu không có sinh viên nào chưa tồn tại trong hệ thống, tiếp tục kiểm tra trùng lớp
      setNonExistentStudents([]);
      await proceedClassRosterValidation();
    } catch (err) {
      console.error('Lỗi kiểm tra danh sách sinh viên:', err);
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Lỗi Kết Nối Máy Chủ',
        message: 'Không thể kết nối đến máy chủ để kiểm tra tài khoản sinh viên. Vui lòng thử lại!',
      });
    } finally {
      setValidating(false);
    }
  };

  /**
   * Hàm thực hiện Bước 2 của quy trình kiểm tra: đối soát trùng lặp giữa danh sách nhập liệu với sĩ số hiện tại của lớp học phần và trùng lặp nội bộ tệp.
   * Cách hoạt động:
   * - Tải danh sách sinh viên hiện có của lớp `selectedClassId` qua `classService.getClassGroupStudents` và đưa MSSV, Email đã chuẩn hóa vào các `Set` để tra cứu nhanh.
   * - Khởi tạo thêm hai `Set` (`seenImportIds`, `seenImportEmails`) để phát hiện các dòng bị lặp lại ngay bên trong tệp đang nhập.
   * - Duyệt qua từng sinh viên trong `students`, kiểm tra lần lượt: thiếu cả MSSV và Email, trùng MSSV/Email với lớp hiện tại, hoặc trùng MSSV/Email trong chính tệp nhập; gán cờ `isValid` và lý do `reason` tương ứng.
   * - Cập nhật mảng kết quả vào `validationResults` và bật `showValidationModal` để hiển thị bảng tổng hợp đối soát cho người dùng xác nhận.
   * @author baodang96
   */
  const proceedClassRosterValidation = async () => {
    setAcceptScheduleConflicts(false);
    // Danh sách sinh viên hiện đang thuộc lớp học phần được chọn tải từ máy chủ (trả về mảng rỗng nếu gọi API lỗi)
    const [existingRoster, conflictRes] = await Promise.all([
      classService.getClassGroupStudents(selectedClassId).catch(() => []),
      classService.checkStudentScheduleConflicts({
        courseId: Number(selectedClassId),
        students,
      }),
    ]);
    const conflictByIdx = new Map<number, string>();
    (conflictRes.conflicts || []).forEach((c) => {
      conflictByIdx.set(c.studentIndex, c.message);
    });
    // Tập hợp các mã số sinh viên đã chuẩn hóa chữ thường của lớp hiện tại dùng để kiểm tra trùng MSSV nhanh
    const existingIds = new Set(existingRoster.map((s) => s.studentId?.toLowerCase().trim()));
    // Tập hợp các địa chỉ email đã chuẩn hóa chữ thường của lớp hiện tại dùng để kiểm tra trùng Email nhanh
    const existingEmails = new Set(existingRoster.map((s) => s.email?.toLowerCase().trim()));

    // Tập hợp ghi nhận các mã số sinh viên đã duyệt qua trong tệp nhập liệu để phát hiện dòng trùng lặp nội bộ tệp
    const seenImportIds = new Set<string>();
    // Tập hợp ghi nhận các địa chỉ email đã duyệt qua trong tệp nhập liệu để phát hiện email trùng lặp nội bộ tệp
    const seenImportEmails = new Set<string>();

    // Mảng lưu kết quả đánh giá hợp lệ và nguyên nhân chi tiết của từng sinh viên sau khi đối soát
    const results: ValidatedStudent[] = students.map((s, idx) => {
      // Mã số sinh viên của dòng đang xét đã chuyển về chữ thường và loại bỏ khoảng trắng hai đầu
      const normId = s.studentId?.toLowerCase().trim();
      // Địa chỉ email của dòng đang xét đã chuyển về chữ thường và loại bỏ khoảng trắng hai đầu
      const normEmail = s.email?.toLowerCase().trim();

      if (!normId && !normEmail) {
        return { student: s, isValid: false, reason: 'Mã sinh viên và email không được để trống' };
      }
      if (normId && existingIds.has(normId)) {
        return { student: s, isValid: false, reason: `Mã SV "${s.studentId}" đã có trong danh sách lớp này` };
      }
      if (normEmail && existingEmails.has(normEmail)) {
        return { student: s, isValid: false, reason: `Email "${s.email}" đã có trong danh sách lớp này` };
      }
      if (normId && seenImportIds.has(normId)) {
        return { student: s, isValid: false, reason: `Mã SV "${s.studentId}" bị lặp lại trong file` };
      }
      if (normEmail && seenImportEmails.has(normEmail)) {
        return { student: s, isValid: false, reason: `Email "${s.email}" bị lặp lại trong file` };
      }

      if (normId) seenImportIds.add(normId);
      if (normEmail) seenImportEmails.add(normEmail);
      const conflictMsg = conflictByIdx.get(idx);
      return {
        student: s,
        isValid: true,
        reason: conflictMsg || 'Hợp lệ (Chưa có trong lớp)',
        scheduleConflictMessage: conflictMsg,
      };
    });

    setValidationResults(results);
    setShowValidationModal(true);
  };

  /**
   * Hàm xử lý đăng ký hàng loạt tất cả sinh viên chưa tồn tại vào hệ thống với vai trò `STUDENT` và mật khẩu mặc định `1111`.
   * Cách hoạt động: Kiểm tra nếu `nonExistentStudents` có phần tử thì bật cờ `addingToSystem`, gọi API `classService.registerStudentsBatch`,
   * hiển thị thông báo số lượng tài khoản đã thêm thành công và xóa rỗng danh sách cảnh báo `nonExistentStudents`; xử lý thông báo lỗi nếu thất bại và tắt `addingToSystem` ở `finally`.
   * @author baodang96
   */
  const handleAddAllNonExistentToSystem = async () => {
    if (nonExistentStudents.length === 0) return;
    setAddingToSystem(true);
    try {
      const addedCount = nonExistentStudents.length;
      await classService.registerStudentsBatch(nonExistentStudents);
      setNonExistentStudents([]);
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Thêm Sinh Viên Vào Hệ Thống Thành Công',
        message: `Đã thêm thành công ${addedCount} sinh viên vào hệ thống với vai trò Sinh viên.`,
        subMessage: 'Mật khẩu đăng nhập mặc định là 1111. Bạn có thể tiếp tục đối soát và thêm vào lớp.',
      });
    } catch (err: any) {
      console.error('Lỗi khi thêm sinh viên vào hệ thống:', err);
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Không Thể Tạo Tài Khoản',
        message: err.response?.data?.message || 'Không thể thêm sinh viên vào hệ thống. Vui lòng thử lại!',
      });
    } finally {
      setAddingToSystem(false);
    }
  };

  /**
   * Hàm xử lý loại bỏ toàn bộ các sinh viên chưa có tài khoản trong hệ thống ra khỏi danh sách nhập liệu hiện tại.
   * Cách hoạt động: Gom tất cả MSSV và Email đã chuẩn hóa của `nonExistentStudents` vào một tập hợp khóa `nonExistentKeys`,
   * lọc giữ lại trong state `students` những dòng không trùng MSSV và không trùng Email với tập khóa này, thông báo kết quả và làm rỗng `nonExistentStudents`.
   * @author baodang96
   */
  const handleRemoveAllNonExistentFromList = () => {
    // Tập hợp chứa các khóa định danh (MSSV và Email đã chuẩn hóa) của toàn bộ sinh viên chưa tồn tại trong hệ thống
    const nonExistentKeys = new Set(
      nonExistentStudents
        .flatMap((s) => [s.studentId?.toLowerCase().trim(), s.email?.toLowerCase().trim()])
        .filter(Boolean)
    );

    setStudents((prev) =>
      prev.filter((s) => {
        // Cờ kiểm tra mã số sinh viên của dòng hiện tại có nằm trong tập sinh viên chưa tồn tại cần xóa hay không
        const idMatch = s.studentId && nonExistentKeys.has(s.studentId.toLowerCase().trim());
        // Cờ kiểm tra địa chỉ email của dòng hiện tại có nằm trong tập sinh viên chưa tồn tại cần xóa hay không
        const emailMatch = s.email && nonExistentKeys.has(s.email.toLowerCase().trim());
        return !idMatch && !emailMatch;
      })
    );

    const removedCount = nonExistentStudents.length;
    setNonExistentStudents([]);
    setModalNotification({
      isOpen: true,
      type: 'info',
      title: 'Đã Cập Nhật Danh Sách',
      message: `Đã loại bỏ ${removedCount} sinh viên chưa tồn tại khỏi danh sách nhập.`,
    });
  };

  /**
   * Hàm xử lý xóa một sinh viên cụ thể ra khỏi cả bảng cảnh báo chưa tồn tại lẫn bảng danh sách sinh viên chính.
   * Cách hoạt động: Nhận đối tượng `targetStudent` cần xóa, cập nhật cả hai state `nonExistentStudents` và `students`
   * bằng cách lọc bỏ phần tử có cùng cặp `studentId` và `email` với `targetStudent`.
   * @author baodang96
   */
  const handleRemoveSingleNonExistent = (targetStudent: ParsedStudent) => {
    setNonExistentStudents((prev) =>
      prev.filter(
        (s) =>
          s.studentId !== targetStudent.studentId ||
          s.email !== targetStudent.email
      )
    );
    setStudents((prev) =>
      prev.filter(
        (s) =>
          s.studentId !== targetStudent.studentId ||
          s.email !== targetStudent.email
      )
    );
  };

  /**
   * Hàm thực thi bước cuối cùng: gửi API thêm duy nhất các sinh viên đã được xác nhận hợp lệ vào lớp học phần đã chọn.
   * Cách hoạt động:
   * - Trích xuất danh sách sinh viên có `isValid === true` từ `validationResults`; nếu rỗng thì thông báo và dừng xử lý.
   * - Bật trạng thái `submitting`, gọi API `classService.addStudentsToClassGroup(selectedClassId, validStudents)` để lưu vào cơ sở dữ liệu.
   * - Khi thành công, thông báo kết quả, đóng modal đối soát và điều hướng người dùng tới trang danh sách sinh viên của lớp `/classes/:id/students` kèm dữ liệu thông báo trong state.
   * @author baodang96
   */
  const handleExecuteImportValidOnly = async () => {
    // Mảng lọc ra chỉ những đối tượng sinh viên hợp lệ (không trùng lặp và đủ thông tin) để thêm vào lớp học phần
    const validStudents = validationResults.filter((r) => r.isValid).map((r) => r.student);
    if (validStudents.length === 0) {
      setModalNotification({
        isOpen: true,
        type: 'warning',
        title: 'Không Có Sinh Viên Hợp Lệ',
        message: 'Không có sinh viên hợp lệ nào để thêm vào lớp!',
      });
      return;
    }

    setSubmitting(true);
    // Đối tượng thông tin lớp học phần đích được tìm theo `selectedClassId` để lấy tên lớp hiển thị trong thông báo
    const selectedGroup = classGroups.find((g) => String(g.id) === String(selectedClassId));

    try {
      await classService.addStudentsToClassGroup(selectedClassId, validStudents, acceptScheduleConflicts);
      setShowValidationModal(false);
      setModalNotification({
        isOpen: true,
        type: 'success',
        title: 'Nhập Danh Sách Sinh Viên Thành Công',
        message: `Đã chèn thêm thành công ${validStudents.length} sinh viên hợp lệ vào lớp "${selectedGroup?.name || 'đã chọn'}".`,
        subMessage: 'Danh sách lớp học phần đã được cập nhật.',
        confirmText: 'Xem Danh Sách Lớp',
        redirectPayload: {
          courseId: selectedClassId,
          message: `Đã chèn thêm thành công ${validStudents.length} sinh viên hợp lệ vào lớp ${selectedGroup?.name}`,
          addedStudents: validStudents,
        },
      });
    } catch (err: any) {
      console.error('Lỗi thêm sinh viên:', err);
      setModalNotification({
        isOpen: true,
        type: 'error',
        title: 'Lỗi Thêm Sinh Viên Vào Lớp',
        message: err.response?.data?.message || 'Có lỗi xảy ra khi lưu sinh viên vào lớp học phần!',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container flex justify-center items-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-[#0055c9] font-bold animate-pulse">
          <div className="w-5 h-5 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
          Đang kiểm tra và phân tích dữ liệu tệp...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/')}
            className="text-xs font-bold text-[#0055c9] hover:underline mb-2 flex items-center gap-1.5 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Quay Lại Tổng Quan
          </button>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0055c9] uppercase tracking-widest mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
            PHÂN TÍCH & KÍCH HOẠT DANH SÁCH NHẬP LIỆU
          </div>
          <h1 className="page-title">Kiểm Tra & Chỉnh Sửa Danh Sách Sinh Viên</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">
            Tệp đã tải lên: <strong className="text-[#022448] font-mono">{fileName}</strong> · Tìm thấy <strong className="text-[#10b981]">{students.length} sinh viên</strong> khớp cấu trúc.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleValidateAndOpenModal}
            disabled={submitting || validating}
            className="btn-accent text-xs py-3 px-6 font-bold flex items-center gap-2 shadow-lg hover:scale-105 transition-all"
          >
            {validating || submitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {validating ? 'Đang Đối Soát Trùng Lặp...' : submitting ? 'Đang Xử Lý...' : 'Kiểm Tra Hợp Lệ & Thêm Vào Lớp'}
          </button>
        </div>
      </div>

      {/* Control Panel: Select Class & Add New Class (Admin Only) */}
      <div className="glass-card p-6 grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
        {/* Class Selector Dropdown */}
        <div className="md:col-span-2">
          <label className="block text-xs font-extrabold text-[#0055c9] uppercase tracking-wider mb-2 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            1. Chọn Lớp Học Phần Nhận Danh Sách Sinh Viên (*)
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="input-field text-sm font-bold bg-white cursor-pointer py-3 border-[#adc8f5] focus:border-[#0055c9]"
          >
            <option value="" disabled className="text-slate-400 bg-white">
              -- Chọn lớp học phần --
            </option>
            {classGroups.map((g) => (
              <option key={String(g.id)} value={String(g.id)} className="bg-white text-[#022448]">
                Lớp: {g.name} — [{g.courseCode || 'IUH'}] {g.courseName} (Giảng Viên: {g.lecturerName || 'IUH'})
              </option>
            ))}
          </select>
        </div>

        {/* Create New Class Action */}
        <div>
          {isAdmin ? (
            <button
              type="button"
              onClick={openCreateModalHandler}
              className="w-full btn-primary text-xs py-3 px-4 flex items-center justify-center gap-2 font-bold shadow-sm cursor-pointer hover:scale-105 transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Tạo Lớp Mới (Admin)
            </button>
          ) : (
            <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500 text-center">
              Tạo lớp mới dành riêng cho Quản trị viên
            </div>
          )}
        </div>
      </div>

      {/* Warning & Action Section for Non-Existent Students in System */}
      {nonExistentStudents.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 shadow-xl space-y-4 animate-scale-up">
          {/* Header & Warning Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-amber-200">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black text-2xl shrink-0 shadow-md">
                
              </div>
              <div>
                <h3 className="text-base font-black text-amber-950 flex items-center gap-2">
                  Phát Hiện {nonExistentStudents.length} Sinh Viên Chưa Tồn Tại Trong Hệ Thống!
                </h3>
                <p className="text-xs text-amber-800 mt-1 font-medium leading-relaxed">
                  Những sinh viên dưới đây chưa có tài khoản trong hệ thống trường. Bạn có thể <strong>"Thêm tất cả vào hệ thống"</strong> (mật khẩu mặc định: <span className="font-mono font-bold text-amber-950 bg-amber-200 px-1 rounded">1111</span>) hoặc <strong>"Xoá khỏi danh sách"</strong> để tiếp tục:
                </p>
              </div>
            </div>

            {/* 2 Main Action Buttons */}
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleAddAllNonExistentToSystem}
                disabled={addingToSystem}
                className="btn-primary text-xs py-2.5 px-4 font-bold flex items-center gap-2 shadow-md hover:scale-105 transition-all bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
              >
                {addingToSystem ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                )}
                Thêm tất cả vào hệ thống
              </button>

              <button
                type="button"
                onClick={handleRemoveAllNonExistentFromList}
                className="btn-secondary text-xs py-2.5 px-4 font-bold flex items-center gap-2 text-rose-600 border-rose-300 hover:bg-rose-50 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Xoá khỏi danh sách
              </button>
            </div>
          </div>

          {/* Table of Non-Existent Students */}
          <div className="overflow-auto max-h-[460px] bg-white rounded-2xl border border-amber-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-amber-100 text-amber-950 font-bold border-b border-amber-200">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">STT</th>
                  <th className="px-4 py-3 w-28">MSSV</th>
                  <th className="px-4 py-3">Họ & Tên Sinh Viên</th>
                  <th className="px-4 py-3">Email Sinh Viên</th>
                  <th className="px-4 py-3 w-20">Giới Tính</th>
                  <th className="px-4 py-3 w-28">Số Điện Thoại</th>
                  <th className="px-4 py-3 w-28">Ngày Sinh</th>
                  <th className="px-4 py-3 w-28">Lớp Danh Nghĩa</th>
                  <th className="px-4 py-3 text-center w-16">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 font-medium">
                {nonExistentStudents.map((st, idx) => (
                  <tr key={idx} className="hover:bg-amber-50/50 transition-colors">
                    <td className="px-4 py-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-bold font-mono text-[#0055c9]">{st.studentId}</td>
                    <td className="px-4 py-2.5 font-bold text-[#022448]">{st.name}</td>
                    <td className="px-4 py-2.5 text-slate-600 font-mono">{st.email}</td>
                    <td className="px-4 py-2.5">{st.gender || 'Nam'}</td>
                    <td className="px-4 py-2.5 font-mono">{st.phone || '-'}</td>
                    <td className="px-4 py-2.5 font-mono">{st.dob || '-'}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-700">{st.classGroupName || '-'}</td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveSingleNonExistent(st)}
                        className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Xóa sinh viên này khỏi danh sách"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Editable Student Table */}
      <div className="glass-card overflow-hidden">
        <div className="px-6 py-4 bg-[#f8fafc] border-b border-iuh-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#022448] flex items-center gap-2">
              <svg className="w-5 h-5 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              2. Bảng Chỉnh Sửa Chi Tiết Sinh Viên (Nhấp Trực Tiếp Để Sửa)
            </h2>
            <p className="text-xs text-[#64748b] mt-0.5 font-medium">Giảng viên / Quản trị viên có thể thay đổi Họ tên, MSSV, Email trước khi thêm vào hệ thống.</p>
          </div>

          <button
            onClick={handleAddRow}
            className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 font-bold"
          >
            <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Thêm Sinh Viên
          </button>
        </div>

        <div className="overflow-auto max-h-[520px]">
          {students.length === 0 ? (
            <div className="text-center py-16 text-slate-500 font-medium">
              Không có sinh viên nào trong bảng. Nhấn "Thêm Sinh Viên" để tạo mới.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                  <th className="px-4 py-3.5 w-12 text-center">STT</th>
                  <th className="px-4 py-3.5 w-28">MSSV</th>
                  <th className="px-4 py-3.5">Họ & Tên Sinh Viên</th>
                  <th className="px-4 py-3.5">Email Sinh Viên</th>
                  <th className="px-4 py-3.5 w-24">Giới Tính</th>
                  <th className="px-4 py-3.5 w-32">Số Điện Thoại</th>
                  <th className="px-4 py-3.5 w-32">Ngày Sinh</th>
                  <th className="px-4 py-3.5 w-32">Lớp Danh Nghĩa</th>
                  <th className="px-4 py-3.5 text-center w-16">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-iuh-100 text-xs font-medium">
                {students.map((st, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="px-4 py-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={st.studentId}
                        onChange={(e) => handleFieldChange(idx, 'studentId', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono font-bold text-[#022448] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={st.name}
                        onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-bold text-[#022448] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="email"
                        value={st.email}
                        onChange={(e) => handleFieldChange(idx, 'email', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono text-[#43474e] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        value={st.gender || 'Nam'}
                        onChange={(e) => handleFieldChange(idx, 'gender', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-bold text-[#022448] bg-white cursor-pointer text-xs"
                      >
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        placeholder="0901234567"
                        value={st.phone || ''}
                        onChange={(e) => handleFieldChange(idx, 'phone', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-mono text-[#43474e] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="date"
                        value={st.dob || ''}
                        onChange={(e) => handleFieldChange(idx, 'dob', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-medium text-[#43474e] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        placeholder="DHKTPM17A"
                        value={st.classGroupName || ''}
                        onChange={(e) => handleFieldChange(idx, 'classGroupName', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0055c9] font-medium text-[#022448] bg-white text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Xóa dòng này"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#f8fafc] border-t border-iuh-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-500 font-medium">
            Lớp học phần nhận dữ liệu: <strong className="text-[#0055c9]">{selectedClassGroup?.name || 'Chưa chọn'}</strong> ({students.length} sinh viên)
          </div>

          <button
            onClick={handleValidateAndOpenModal}
            disabled={submitting || validating}
            className="btn-accent text-xs py-2.5 px-6 font-bold flex items-center gap-2"
          >
            {validating || submitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {validating ? 'Đang Kiểm Tra...' : 'Kiểm Tra Hợp Lệ & Thêm Vào Lớp'}
          </button>
        </div>
      </div>

      {/* Modal: Validation Summary & Comparison */}
      {showValidationModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 w-full max-w-3xl shadow-2xl border border-iuh-100 space-y-5 animate-scale-up max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-[#022448] flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#10b981]" />
                  Kết Quả Đối Soát Trùng Lặp VớI Lớp "{selectedClassGroup?.name}"
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Hệ thống đã so sánh toàn bộ {validationResults.length} sinh viên trong tệp với danh sách lớp hiện tại.
                </p>
              </div>
              <button
                onClick={() => setShowValidationModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            {/* Summary Statistics Tiles */}
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100 text-center">
                <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">Tổng Trong Tệp</div>
                <div className="text-2xl font-black text-blue-900 mt-1">{validationResults.length}</div>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
                <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Hợp Lệ (Mới)</div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  {validationResults.filter((r) => r.isValid).length}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 text-center">
                <div className="text-xs font-bold text-rose-600 uppercase tracking-wider">Trùng Lặp / Không Hợp Lệ</div>
                <div className="text-2xl font-black text-rose-700 mt-1">
                  {validationResults.filter((r) => !r.isValid).length}
                </div>
              </div>
            </div>

            {/* Detailed Table */}
            <div className="overflow-auto max-h-[460px] border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#f0f4fc] text-xs font-bold text-[#022448] uppercase tracking-wider border-b border-iuh-100">
                  <tr>
                    <th className="px-4 py-3 w-12">STT</th>
                    <th className="px-4 py-3">MSSV</th>
                    <th className="px-4 py-3">Họ & Tên</th>
                    <th className="px-4 py-3 text-center">Trạng Thái</th>
                    <th className="px-4 py-3">Chi Tiết / Lý Do</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium">
                  {validationResults.map((item, idx) => (
                    <tr
                      key={idx}
                      className={
                        !item.isValid
                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                          : item.scheduleConflictMessage
                          ? 'bg-amber-50/60 hover:bg-amber-50'
                          : 'hover:bg-emerald-50/50'
                      }
                    >
                      <td className="px-4 py-2.5 font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#022448]">{item.student.studentId}</td>
                      <td className="px-4 py-2.5 font-bold text-[#022448]">{item.student.name}</td>
                      <td className="px-4 py-2.5 text-center">
                        {item.isValid ? (
                          item.scheduleConflictMessage ? (
                            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase tracking-wider">
                              Trùng lịch học
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider">
                              Hợp Lệ
                            </span>
                          )
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black uppercase tracking-wider">
                            Trùng Lặp
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-xs ${
                          !item.isValid
                            ? 'text-rose-700 font-bold'
                            : item.scheduleConflictMessage
                            ? 'text-amber-800 font-bold'
                            : 'text-emerald-700 font-semibold'
                        }`}
                      >
                        {item.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {validationResults.some((r) => r.isValid && Boolean(r.scheduleConflictMessage)) && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-bold">
                  Có sinh viên bị trùng lịch học với môn khác trong danh sách hợp lệ.
                </span>
                <label className="inline-flex items-center gap-2 font-extrabold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptScheduleConflicts}
                    onChange={(e) => setAcceptScheduleConflicts(e.target.checked)}
                    className="w-4 h-4 accent-[#0055c9] cursor-pointer"
                  />
                  <span>Chấp nhận cho sinh viên trùng lịch học</span>
                </label>
              </div>
            )}

            {/* Action Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowValidationModal(false)}
                className="btn-secondary text-xs py-2.5 px-4 font-bold"
              >
                Sửa Lại Danh Sách
              </button>

              <button
                type="button"
                onClick={handleExecuteImportValidOnly}
                disabled={
                  submitting ||
                  validationResults.filter((r) => r.isValid).length === 0 ||
                  (validationResults.some((r) => r.isValid && Boolean(r.scheduleConflictMessage)) &&
                    !acceptScheduleConflicts)
                }
                className="btn-accent text-xs py-2.5 px-6 font-bold flex items-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                Xác Nhận Chỉ Thêm {validationResults.filter((r) => r.isValid).length} Sinh Viên Hợp Lệ Vào Lớp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create New Class (Shared Component) */}
      <CreateCourseModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleClassCreated}
        submitLabel="Khởi Tạo Lớp & Chọn Ngay"
      />

      <NotificationModal
        isOpen={modalNotification.isOpen}
        onClose={() => {
          const payload = modalNotification.redirectPayload;
          setModalNotification((prev) => ({ ...prev, isOpen: false, redirectPayload: undefined }));
          if (payload) {
            navigate(`/classes/${payload.courseId}/students`, {
              state: {
                message: payload.message,
                addedStudents: payload.addedStudents,
              },
            });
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
