package com.example.attendance.service;

import com.example.attendance.dto.BulkClassItemDto;
import com.example.attendance.dto.BulkCreateClassRequest;
import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.dto.ScheduleConflictCheckDtos.*;
import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.*;
import com.example.attendance.exception.BulkClassValidationException;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Lớp dịch vụ xử lý nghiệp vụ quản lý người dùng (sinh viên, giảng viên, quản trị viên),
 * nhập danh sách sinh viên từ file, quản lý lớp học phần và danh sách sinh viên ghi danh.
 *
 * @author baodang96
 */
@Service
public class UserService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern PHONE_PATTERN =
            Pattern.compile("^\\d{10}$");
    public static final int MAX_BULK_CLASSES = 200;
    public static final int MAX_LESSONS_PER_CLASS = 100;
    public static final int MAX_STUDENTS_PER_CLASS = 500;
    public static final int MAX_TOTAL_BULK_STUDENTS = 5000;

    /**
     * Kết quả tổng hợp sau khi khởi tạo hàng loạt lớp học phần thành công.
     */
    public record BulkCreateResult(
            List<Course> courses,
            int totalLessons,
            int totalStudentsEnrolled,
            int totalAccountsCreated
    ) {}

    // Repository thao tác dữ liệu bảng người dùng (User) trong cơ sở dữ liệu
    private final UserRepository userRepository;
    // Repository thao tác dữ liệu bảng lớp danh nghĩa / lớp sinh hoạt (ClassGroup)
    private final ClassGroupRepository classGroupRepository;
    // Repository thao tác dữ liệu bảng khoa/viện (Department)
    private final DepartmentRepository departmentRepository;
    // Repository thao tác dữ liệu bảng lớp học phần (Course)
    private final CourseRepository courseRepository;
    // Repository thao tác dữ liệu bảng môn học (Subject)
    private final SubjectRepository subjectRepository;
    // Repository thao tác dữ liệu bảng đăng ký / ghi danh lớp học phần của sinh viên (StudentEnrollment)
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    // Repository thao tác dữ liệu bảng phiên điểm danh của lớp học phần (ClassSession)
    private final ClassSessionRepository classSessionRepository;
    // Repository thao tác dữ liệu bảng bản ghi kết quả điểm danh (AttendanceRecord)
    private final AttendanceRecordRepository attendanceRecordRepository;
    // Repository thao tác dữ liệu bảng học kỳ (Semester)
    private final SemesterRepository semesterRepository;
    // Dịch vụ quản lý danh sách buổi học dự kiến (CourseLesson) của lớp học phần
    private final CourseLessonService courseLessonService;
    // Bộ mã hóa mật khẩu dùng để băm mật khẩu người dùng trước khi lưu vào cơ sở dữ liệu
    private final PasswordEncoder passwordEncoder;

    /**
     * Khởi tạo UserService và tiêm (inject) toàn bộ các repository cùng dịch vụ phụ thuộc cần thiết.
     * Nhận vào các đối tượng truy xuất dữ liệu người dùng, lớp danh nghĩa, lớp học phần, môn học,
     * ghi danh, phiên điểm danh, bản ghi điểm danh, học kỳ, dịch vụ buổi học và bộ mã hóa mật khẩu,
     * sau đó gán vào các thuộc tính thành viên tương ứng của lớp.
     *
     * @author baodang96
     */
    public UserService(UserRepository userRepository,
                       ClassGroupRepository classGroupRepository,
                       DepartmentRepository departmentRepository,
                       CourseRepository courseRepository,
                       SubjectRepository subjectRepository,
                       StudentEnrollmentRepository studentEnrollmentRepository,
                       ClassSessionRepository classSessionRepository,
                       AttendanceRecordRepository attendanceRecordRepository,
                       SemesterRepository semesterRepository,
                       CourseLessonService courseLessonService,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.classGroupRepository = classGroupRepository;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
        this.subjectRepository = subjectRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.classSessionRepository = classSessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.semesterRepository = semesterRepository;
        this.courseLessonService = courseLessonService;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * Hàm tiện ích chuyển đổi an toàn một chuỗi ký tự sang kiểu số nguyên dài (Long).
     * Kiểm tra chuỗi đầu vào val có null hoặc rỗng không; nếu hợp lệ thì cắt khoảng trắng hai đầu
     * và ép kiểu sang Long, nếu xảy ra lỗi NumberFormatException thì bắt ngoại lệ và trả về null.
     *
     * @author baodang96
     */
    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * Truy vấn thông tin người dùng dựa trên khóa chính kiểu Long.
     * Gọi userRepository.findById(id) để tìm kiếm trong cơ sở dữ liệu; nếu không tồn tại sẽ ném ngoại lệ
     * ResourceNotFoundException, ngược lại trả về thực thể User tìm được.
     *
     * @author baodang96
     */
    public User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
    }

    /**
     * Truy vấn linh hoạt thông tin người dùng dựa trên chuỗi định danh (có thể là ID số, mã sinh viên hoặc email).
     * Đầu tiên thử chuyển chuỗi id sang kiểu Long để tìm theo khóa chính; nếu không tìm thấy hoặc không phải số
     * thì tiếp tục tìm lần lượt theo mã sinh viên (studentCode) rồi đến email; nếu vẫn không có thì ném ResourceNotFoundException.
     *
     * @author baodang96
     */
    public User getUserById(String id) {
        // Biến lưu giá trị ID dạng số Long sau khi phân tích từ chuỗi định danh đầu vào
        Long lid = parseLong(id);
        if (lid != null) {
            // Biến Optional bọc kết quả truy vấn người dùng theo khóa chính ID số
            Optional<User> u = userRepository.findById(lid);
            if (u.isPresent()) return u.get();
        }
        return userRepository.findByStudentCode(id)
                .or(() -> userRepository.findByEmail(id))
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
    }

    /**
     * Lấy danh sách toàn bộ người dùng hiện có trong hệ thống.
     * Truy vấn trực tiếp qua userRepository.findAll() và trả về danh sách tất cả các thực thể User.
     *
     * @author baodang96
     */
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    /**
     * Lấy danh sách người dùng được lọc theo vai trò cụ thể (ví dụ: ADMIN, LECTURER, STUDENT).
     * Nhận tham số role kiểu enum Role, truy vấn cơ sở dữ liệu qua userRepository.findByRole(role)
     * và trả về danh sách các User mang vai trò tương ứng.
     *
     * @author baodang96
     */
    public List<User> getUsersByRole(Role role) {
        return userRepository.findByRole(role);
    }

    /**
     * Phương thức nạp chồng tạo mới người dùng với các thông tin cơ bản (họ tên, email, mật khẩu, vai trò).
     * Ủy quyền gọi sang phương thức createUser đầy đủ tham số với giới tính mặc định là "Nam"
     * và các thông tin phụ (số điện thoại, ngày sinh, lớp danh nghĩa, mã sinh viên) để null.
     *
     * @author baodang96
     */
    public User createUser(String name, String email, String password, Role role) {
        return createUser(name, email, password, role, "Nam", null, null, null, null);
    }

    /**
     * Phương thức nạp chồng tạo mới người dùng có kèm thông tin giới tính.
     * Chuyển tiếp lời gọi sang phương thức createUser đầy đủ tham số với số điện thoại, ngày sinh,
     * mã lớp danh nghĩa và mã sinh viên/giảng viên đặt là null.
     *
     * @author baodang96
     */
    public User createUser(String name, String email, String password, Role role, String gender) {
        return createUser(name, email, password, role, gender, null, null, null, null);
    }

    /**
     * Phương thức nạp chồng tạo mới người dùng có thêm số điện thoại và ngày sinh.
     * Chuyển tiếp lời gọi sang phương thức createUser đầy đủ tham số với mã lớp danh nghĩa
     * và mã sinh viên/giảng viên để giá trị null.
     *
     * @author baodang96
     */
    /**
     * Đổi mật khẩu cho người dùng đang đăng nhập sau khi xác thực mật khẩu hiện tại.
     * Kiểm tra mật khẩu cũ khớp với passwordHash hiện lưu trong CSDL và mật khẩu mới tối thiểu 4 ký tự,
     * sau đó mã hóa mật khẩu mới và lưu lại.
     */
    @Transactional
    public void changePassword(String userId, String oldPassword, String newPassword) {
        if (oldPassword == null || oldPassword.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập mật khẩu hiện tại!");
        }
        if (newPassword == null || newPassword.length() < 4) {
            throw new IllegalArgumentException("Mật khẩu mới phải có ít nhất 4 ký tự!");
        }
        User user = getUserById(userId);
        if (!passwordEncoder.matches(oldPassword, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu hiện tại không đúng!");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    /**
     * Cập nhật lại mật khẩu cho một người dùng bất kỳ (chỉ dành cho ADMIN).
     * Kiểm tra mật khẩu mới không rỗng và tối thiểu 4 ký tự, mã hóa mật khẩu mới và lưu vào CSDL.
     */
    @Transactional
    public void resetUserPassword(String userId, String newPassword) {
        if (newPassword == null || newPassword.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập mật khẩu mới!");
        }
        if (newPassword.length() < 4) {
            throw new IllegalArgumentException("Mật khẩu mới phải có ít nhất 4 ký tự!");
        }
        User user = getUserById(userId);
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    /**
     * Tạo tệp Excel (.xlsx) mẫu để quản trị viên nhập hàng loạt người dùng vào bảng users
     * (gồm tất cả các cột của bảng users ngoại trừ id, status, created_at, updated_at).
     */
    @Transactional(readOnly = true)
    public byte[] generateUsersImportTemplate() {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet("DanhSachNguoiDung");

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.ROYAL_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            String[] headers = {
                    "student_code",
                    "name",
                    "email",
                    "password",
                    "role",
                    "gender",
                    "phone",
                    "dob",
                    "class_group_id",
                    "department_id"
            };

            Row headerRow = sheet.createRow(0);
            headerRow.setHeightInPoints(24);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            List<Department> departments = departmentRepository.findAll();
            List<ClassGroup> nominalClasses = classGroupRepository.findAll();
            String dept1 = departments.size() > 0 ? String.valueOf(departments.get(0).getId()) : "";
            String dept2 = departments.size() > 1 ? String.valueOf(departments.get(1).getId()) : dept1;
            String dept3 = departments.size() > 2 ? String.valueOf(departments.get(2).getId()) : dept1;
            String class1 = nominalClasses.size() > 0 ? String.valueOf(nominalClasses.get(0).getId()) : "";
            String class2 = nominalClasses.size() > 1 ? String.valueOf(nominalClasses.get(1).getId()) : class1;
            String class3 = nominalClasses.size() > 2 ? String.valueOf(nominalClasses.get(2).getId()) : class1;

            String[][] sampleRows = {
                    {"SV2025001", "Nguyễn Văn An", "an.nguyen.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123001", "2004-01-15", class1, dept1},
                    {"SV2025002", "Trần Thị Bình", "binh.tran.import@student.iuh.edu.vn", "1111", "STUDENT", "Nữ", "0903123002", "2004-02-20", class1, dept1},
                    {"SV2025003", "Lê Hoàng Cường", "cuong.le.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123003", "2004-03-12", class1, dept1},
                    {"SV2025004", "Phạm Minh Đức", "duc.pham.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123004", "2004-04-05", class1, dept1},
                    {"SV2025005", "Vũ Thanh Em", "em.vu.import@student.iuh.edu.vn", "1111", "STUDENT", "Nữ", "0903123005", "2004-05-18", class1, dept1},
                    {"SV2025006", "Đỗ Gia Phúc", "phuc.do.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123006", "2004-06-22", class2, dept1},
                    {"SV2025007", "Hoàng Hương Giang", "giang.hoang.import@student.iuh.edu.vn", "1111", "STUDENT", "Nữ", "0903123007", "2004-07-09", class2, dept1},
                    {"SV2025008", "Bùi Quốc Hùng", "hung.bui.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123008", "2004-08-14", class2, dept2},
                    {"SV2025009", "Đặng Hải Yến", "yen.dang.import@student.iuh.edu.vn", "1111", "STUDENT", "Nữ", "0903123009", "2004-09-25", class2, dept2},
                    {"SV2025010", "Hồ Đăng Khoa", "khoa.ho.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123010", "2004-10-30", class2, dept2},
                    {"SV2025011", "Ngô Tùng Lâm", "lam.ngo.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123011", "2004-11-11", class3, dept2},
                    {"SV2025012", "Dương Phương Nam", "nam.duong.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123012", "2004-12-04", class3, dept3},
                    {"SV2025013", "Lý Kim Oanh", "oanh.ly.import@student.iuh.edu.vn", "1111", "STUDENT", "Nữ", "0904012801", "2004-01-28", class3, dept3},
                    {"SV2025014", "Võ Thanh Phong", "phong.vo.import@student.iuh.edu.vn", "1111", "STUDENT", "Nam", "0903123014", "2004-02-17", class3, dept3},
                    {"GV2025001", "TS. Nguyễn Minh Hải", "hai.nguyen.import@iuh.edu.vn", "1111", "LECTURER", "Nam", "0903654001", "1985-04-12", "", dept1},
                    {"GV2025002", "ThS. Trần Thị Lan", "lan.tran.import@iuh.edu.vn", "1111", "LECTURER", "Nữ", "0903654002", "1988-09-20", "", dept1},
                    {"GV2025003", "ThS. Phạm Quốc Việt", "viet.pham.import@iuh.edu.vn", "1111", "LECTURER", "Nam", "0903654003", "1987-06-15", "", dept2},
                    {"GV2025004", "TS. Lê Thị Thu Hà", "ha.le.import@iuh.edu.vn", "1111", "LECTURER", "Nữ", "0903654004", "1984-11-08", "", dept3},
                    {"AD2025001", "Lê Quản Trị", "quantri1.le.import@iuh.edu.vn", "1111", "ADMIN", "Nam", "0903999801", "1990-01-10", "", dept1},
                    {"AD2025002", "Nguyễn Thanh Thảo", "quantri2.nguyen.import@iuh.edu.vn", "1111", "ADMIN", "Nữ", "0903999802", "1992-07-22", "", dept1}
            };

            for (int r = 0; r < sampleRows.length; r++) {
                Row row = sheet.createRow(r + 1);
                for (int c = 0; c < sampleRows[r].length; c++) {
                    row.createCell(c).setCellValue(sampleRows[r][c]);
                }
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
                int currentWidth = sheet.getColumnWidth(i);
                sheet.setColumnWidth(i, Math.min(Math.max(currentWidth + 512, 4200), 12000));
            }

            // Sheet hướng dẫn + danh mục Khoa / Lớp danh nghĩa hiện có trong hệ thống
            Sheet guideSheet = workbook.createSheet("HuongDan");
            int rowIdx = 0;
            String[][] guideLines = {
                    {"Cột", "Bắt buộc", "Mô tả"},
                    {"student_code", "Không", "Mã sinh viên / Mã giảng viên / Mã quản trị viên (không trùng lặp nếu nhập)"},
                    {"name", "Có", "Họ và tên đầy đủ của người dùng"},
                    {"email", "Có", "Email đăng nhập hợp lệ và chưa tồn tại trong hệ thống"},
                    {"password", "Không", "Mật khẩu đăng nhập (tối thiểu 4 ký tự; để trống mặc định là 1111)"},
                    {"role", "Không", "Vai trò: STUDENT, LECTURER hoặc ADMIN (mặc định STUDENT)"},
                    {"gender", "Không", "Giới tính: Nam hoặc Nữ (mặc định Nam)"},
                    {"phone", "Không", "Số điện thoại liên hệ"},
                    {"dob", "Không", "Ngày sinh định dạng YYYY-MM-DD hoặc dd/MM/yyyy"},
                    {"class_group_id", "Không", "ID hoặc Tên lớp danh nghĩa (chỉ áp dụng cho STUDENT)"},
                    {"department_id", "Không", "ID, Mã khoa hoặc Tên khoa/viện trực thuộc"}
            };
            for (String[] line : guideLines) {
                Row row = guideSheet.createRow(rowIdx++);
                for (int c = 0; c < line.length; c++) {
                    Cell cell = row.createCell(c);
                    cell.setCellValue(line[c]);
                    if (rowIdx == 1) cell.setCellStyle(headerStyle);
                }
            }

            rowIdx++;
            Row deptTitle = guideSheet.createRow(rowIdx++);
            deptTitle.createCell(0).setCellValue("DANH SÁCH KHOA / VIỆN HIỆN CÓ");
            Row deptHeader = guideSheet.createRow(rowIdx++);
            deptHeader.createCell(0).setCellValue("department_id");
            deptHeader.createCell(1).setCellValue("Mã khoa");
            deptHeader.createCell(2).setCellValue("Tên khoa");
            for (Department d : departments) {
                Row row = guideSheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(d.getId());
                row.createCell(1).setCellValue(d.getCode() != null ? d.getCode() : "");
                row.createCell(2).setCellValue(d.getName() != null ? d.getName() : "");
            }

            rowIdx++;
            Row classTitle = guideSheet.createRow(rowIdx++);
            classTitle.createCell(0).setCellValue("DANH SÁCH LỚP DANH NGHĨA HIỆN CÓ");
            Row classHeader = guideSheet.createRow(rowIdx++);
            classHeader.createCell(0).setCellValue("class_group_id");
            classHeader.createCell(1).setCellValue("Tên lớp danh nghĩa");
            classHeader.createCell(2).setCellValue("Khoa");
            for (ClassGroup cg : nominalClasses) {
                Row row = guideSheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(cg.getId());
                row.createCell(1).setCellValue(cg.getName() != null ? cg.getName() : "");
                row.createCell(2).setCellValue(cg.getDepartment() != null ? cg.getDepartment().getName() : "");
            }

            for (int i = 0; i < 3; i++) {
                guideSheet.autoSizeColumn(i);
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Không thể tạo tệp Excel mẫu: " + e.getMessage(), e);
        }
    }

    /**
     * Sinh động tệp Excel (.xlsx) mẫu nhập danh sách lớp học phần (lấy mã môn học và email giảng viên thực tế từ CSDL).
     */
    @Transactional(readOnly = true)
    public byte[] generateClassListImportTemplate() {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet("DanhSachLopHoc");

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.ROYAL_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            String[] headers = {
                    "STT",
                    "Mã môn học",
                    "Tên lớp học phần",
                    "Email giảng viên",
                    "Tổng số buổi",
                    "Tổng số tiết"
            };
            Row headerRow = sheet.createRow(0);
            headerRow.setHeightInPoints(24);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            List<Subject> subjects = subjectRepository.findAll();
            List<User> lecturers = userRepository.findByRole(Role.LECTURER);
            String sub1 = !subjects.isEmpty() ? subjects.get(0).getCode() : "CS205";
            String sub2 = subjects.size() > 1 ? subjects.get(1).getCode() : sub1;
            String lec1 = !lecturers.isEmpty() ? lecturers.get(0).getEmail() : "lecturer@attendance.com";
            String lec2 = lecturers.size() > 1 ? lecturers.get(1).getEmail() : lec1;

            Object[][] sampleRows = {
                    {1, sub1, "DHKTPM18A - Nhóm 1", lec1, 15, 45},
                    {2, sub2, "DHKTPM18B - Nhóm 2", lec2, 15, 45}
            };

            for (int r = 0; r < sampleRows.length; r++) {
                Row row = sheet.createRow(r + 1);
                for (int c = 0; c < sampleRows[r].length; c++) {
                    Object val = sampleRows[r][c];
                    if (val instanceof Number num) {
                        row.createCell(c).setCellValue(num.doubleValue());
                    } else {
                        row.createCell(c).setCellValue(val != null ? val.toString() : "");
                    }
                }
            }

            int[] widths = {2400, 4800, 7800, 8200, 4400, 4400};
            for (int i = 0; i < widths.length; i++) {
                sheet.setColumnWidth(i, widths[i]);
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Không thể tạo tệp Excel mẫu danh sách lớp học: " + e.getMessage(), e);
        }
    }

    /**
     * Sinh động tệp Excel (.xlsx) mẫu lịch học từng buổi theo số buổi, số tiết và ngày bắt đầu học kỳ.
     */
    @Transactional(readOnly = true)
    public byte[] generateScheduleImportTemplate(Integer totalSessions, Integer totalPeriods, String semesterStartDate) {
        int sessionsCount = (totalSessions != null && totalSessions > 0) ? totalSessions : 10;
        int periodsCount = (totalPeriods != null && totalPeriods >= sessionsCount) ? totalPeriods : sessionsCount * 3;
        int basePeriods = periodsCount / sessionsCount;
        int remainder = periodsCount % sessionsCount;

        LocalDate baseDate = null;
        if (semesterStartDate != null && !semesterStartDate.isBlank()) {
            baseDate = parseDob(semesterStartDate);
        }
        if (baseDate == null) {
            baseDate = semesterRepository.findAll().stream()
                    .filter(s -> Boolean.TRUE.equals(s.getIsCurrent()) && s.getStartDate() != null)
                    .map(Semester::getStartDate)
                    .findFirst()
                    .orElse(LocalDate.now().plusDays(1));
        }

        String[] periodStarts = {"06:30", "07:20", "08:10", "09:10", "10:00", "10:50", "12:30", "13:20", "14:10", "15:10", "16:00", "16:50", "18:00", "18:50", "19:40"};
        String[] periodEnds = {"07:20", "08:10", "09:00", "10:00", "10:50", "11:40", "13:20", "14:10", "15:00", "16:00", "16:50", "17:40", "18:50", "19:40", "20:30"};

        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet("LichBuoiHoc");

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.ROYAL_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            String[] headers = {
                    "Buổi",
                    "Ngày học",
                    "Tiết bắt đầu",
                    "Số tiết học",
                    "Tiết kết thúc (tham khảo)",
                    "Khung giờ (tham khảo)"
            };
            Row headerRow = sheet.createRow(0);
            headerRow.setHeightInPoints(24);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            for (int i = 0; i < sessionsCount; i++) {
                int numPeriods = basePeriods + (remainder > 0 ? 1 : 0);
                if (remainder > 0) remainder--;
                LocalDate lessonDate = baseDate.plusWeeks(i);
                int startPeriod = 1;
                int endPeriod = Math.min(6, startPeriod + numPeriods - 1);
                String timeRange = periodStarts[startPeriod - 1] + " - " + periodEnds[endPeriod - 1];

                Row row = sheet.createRow(i + 1);
                row.createCell(0).setCellValue(i + 1);
                row.createCell(1).setCellValue(lessonDate.toString());
                row.createCell(2).setCellValue(startPeriod);
                row.createCell(3).setCellValue(numPeriods);
                row.createCell(4).setCellValue(endPeriod);
                row.createCell(5).setCellValue(timeRange);
            }

            int[] widths = {2400, 4800, 4200, 4200, 6800, 6200};
            for (int i = 0; i < widths.length; i++) {
                sheet.setColumnWidth(i, widths[i]);
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Không thể tạo tệp Excel mẫu lịch học: " + e.getMessage(), e);
        }
    }

    /**
     * Đọc và phân tích tệp Excel (.xlsx / .xls) thành danh sách dòng dữ liệu người dùng để xem trước và chỉnh sửa trên giao diện.
     */
    @Transactional(readOnly = true)
    public List<Map<String, String>> previewUsersFromExcel(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn tệp Excel để nhập danh sách người dùng!");
        }

        DataFormatter formatter = new DataFormatter();
        List<Map<String, String>> rows = new ArrayList<>();

        try (InputStream is = file.getInputStream();
             Workbook workbook = WorkbookFactory.create(is)) {

            Sheet sheet = workbook.getNumberOfSheets() > 0 ? workbook.getSheetAt(0) : null;
            if (sheet == null || sheet.getPhysicalNumberOfRows() <= 1) {
                throw new IllegalArgumentException("Tệp Excel không có dữ liệu người dùng!");
            }

            Row headerRow = sheet.getRow(0);
            if (headerRow == null) {
                throw new IllegalArgumentException("Tệp Excel thiếu dòng tiêu đề cột!");
            }

            int studentCodeCol = -1;
            int nameCol = -1;
            int emailCol = -1;
            int passwordCol = -1;
            int roleCol = -1;
            int genderCol = -1;
            int phoneCol = -1;
            int dobCol = -1;
            int classGroupCol = -1;
            int departmentCol = -1;

            for (int c = 0; c < headerRow.getLastCellNum(); c++) {
                String rawHeader = formatter.formatCellValue(headerRow.getCell(c));
                if (rawHeader == null) continue;
                String h = rawHeader.trim().toLowerCase(Locale.ROOT);
                if (h.equals("student_code") || h.equals("studentcode") || h.contains("mã sinh viên") || h.contains("mã người dùng") || h.contains("mssv") || h.contains("mã sv")) {
                    studentCodeCol = c;
                } else if (h.equals("name") || h.contains("họ và tên") || h.contains("họ tên")) {
                    nameCol = c;
                } else if (h.equals("email") || h.contains("email")) {
                    emailCol = c;
                } else if (h.equals("password") || h.equals("password_hash") || h.contains("mật khẩu")) {
                    passwordCol = c;
                } else if (h.equals("role") || h.contains("vai trò") || h.contains("quyền")) {
                    roleCol = c;
                } else if (h.equals("gender") || h.contains("giới tính")) {
                    genderCol = c;
                } else if (h.equals("phone") || h.contains("điện thoại") || h.contains("sđt")) {
                    phoneCol = c;
                } else if (h.equals("dob") || h.contains("ngày sinh") || h.contains("birth")) {
                    dobCol = c;
                } else if (h.equals("class_group_id") || h.equals("classgroupid") || h.equals("class_group") || h.contains("lớp danh nghĩa") || h.contains("lớp")) {
                    classGroupCol = c;
                } else if (h.equals("department_id") || h.equals("departmentid") || h.equals("department") || h.contains("khoa") || h.contains("viện")) {
                    departmentCol = c;
                }
            }

            if (nameCol == -1 || emailCol == -1) {
                throw new IllegalArgumentException("Tệp Excel phải có tối thiểu các cột 'name' và 'email' (hãy tải tệp Excel mẫu để tham khảo).");
            }

            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;

                String studentCode = getCellString(row, studentCodeCol, formatter);
                String name = getCellString(row, nameCol, formatter);
                String email = getCellString(row, emailCol, formatter);
                String password = getCellString(row, passwordCol, formatter);
                String roleStr = getCellString(row, roleCol, formatter);
                String genderStr = getCellString(row, genderCol, formatter);
                String phone = getCellString(row, phoneCol, formatter);
                LocalDate parsedDob = getCellLocalDate(row, dobCol, formatter);
                String dobStr = parsedDob != null ? parsedDob.toString() : getCellString(row, dobCol, formatter);
                String classGroupVal = getCellString(row, classGroupCol, formatter);
                String departmentVal = getCellString(row, departmentCol, formatter);

                if (studentCode.isEmpty() && name.isEmpty() && email.isEmpty() && phone.isEmpty()) {
                    continue;
                }

                Role parsedRole = parseRoleFromExcel(roleStr);
                String normalizedRole = parsedRole != null ? parsedRole.name() : roleStr;

                String normalizedGender = "Nam";
                if (!genderStr.isEmpty()) {
                    String g = genderStr.toLowerCase(Locale.ROOT);
                    if (g.contains("nữ") || g.equals("nu") || g.equals("female") || g.equals("f")) {
                        normalizedGender = "Nữ";
                    }
                }

                // Quy đổi class_group_id / department_id sang ID chuẩn nếu người dùng nhập mã/tên
                String resolvedDeptId = departmentVal;
                if (!departmentVal.isEmpty()) {
                    Department dept = resolveDepartmentFromExcel(departmentVal);
                    if (dept != null) {
                        resolvedDeptId = String.valueOf(dept.getId());
                    }
                }

                String resolvedClassId = classGroupVal;
                if (!classGroupVal.isEmpty()) {
                    Long cid = parseLong(classGroupVal);
                    if (cid != null && classGroupRepository.existsById(cid)) {
                        resolvedClassId = String.valueOf(cid);
                    } else {
                        Optional<ClassGroup> byName = classGroupRepository.findByName(classGroupVal.trim());
                        if (byName.isPresent()) {
                            resolvedClassId = String.valueOf(byName.get().getId());
                        }
                    }
                }

                Map<String, String> item = new LinkedHashMap<>();
                item.put("studentCode", studentCode);
                item.put("name", name);
                item.put("email", email);
                item.put("password", password.isEmpty() ? "1111" : password);
                item.put("role", normalizedRole);
                item.put("gender", normalizedGender);
                item.put("phone", phone);
                item.put("dob", dobStr);
                item.put("classGroupId", resolvedClassId);
                item.put("departmentId", resolvedDeptId);
                rows.add(item);
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Không thể đọc tệp Excel. Vui lòng kiểm tra định dạng .xlsx/.xls: " + e.getMessage());
        }

        return rows;
    }

    /**
     * Nhập hàng loạt người dùng từ danh sách JSON đã xem trước và chỉnh sửa trên giao diện.
     */
    @Transactional
    public Map<String, Object> importUsersBatch(List<Map<String, Object>> rows) {
        if (rows == null || rows.isEmpty()) {
            throw new IllegalArgumentException("Danh sách người dùng trống!");
        }

        List<String> errors = new ArrayList<>();
        int importedCount = 0;
        int totalRows = 0;
        Set<String> seenEmails = new HashSet<>();
        Set<String> seenCodes = new HashSet<>();

        for (int i = 0; i < rows.size(); i++) {
            Map<String, Object> row = rows.get(i);
            if (row == null) continue;

            String studentCode = getMapString(row, "studentCode");
            String name = getMapString(row, "name");
            String email = getMapString(row, "email");
            String password = getMapString(row, "password");
            String roleStr = getMapString(row, "role");
            String genderStr = getMapString(row, "gender");
            String phone = getMapString(row, "phone");
            String dobStr = getMapString(row, "dob");
            String classGroupVal = getMapString(row, "classGroupId");
            String departmentVal = getMapString(row, "departmentId");

            if (studentCode.isEmpty() && name.isEmpty() && email.isEmpty() && phone.isEmpty()) {
                continue;
            }

            totalRows++;
            int rowNum = i + 1;

            if (name.isEmpty()) {
                errors.add("Dòng " + rowNum + ": Thiếu họ và tên (name).");
                continue;
            }
            if (email.isEmpty() || !isValidEmail(email)) {
                errors.add("Dòng " + rowNum + " (" + name + "): Email không hợp lệ (" + email + ").");
                continue;
            }
            String normalizedEmail = email.toLowerCase(Locale.ROOT);
            if (seenEmails.contains(normalizedEmail) || userRepository.existsByEmail(email)) {
                errors.add("Dòng " + rowNum + " (" + email + "): Email đã tồn tại.");
                continue;
            }
            if (!studentCode.isEmpty()) {
                String normalizedCode = studentCode.toLowerCase(Locale.ROOT);
                if (seenCodes.contains(normalizedCode) || userRepository.existsByStudentCode(studentCode)) {
                    errors.add("Dòng " + rowNum + " (" + studentCode + "): Mã người dùng đã tồn tại.");
                    continue;
                }
            }

            Role role = parseRoleFromExcel(roleStr);
            if (role == null) {
                errors.add("Dòng " + rowNum + " (" + email + "): Vai trò không hợp lệ (" + roleStr + ").");
                continue;
            }

            String pwdToEncode = password.isEmpty() ? "1111" : password;
            if (pwdToEncode.length() < 4) {
                errors.add("Dòng " + rowNum + " (" + email + "): Mật khẩu phải có ít nhất 4 ký tự.");
                continue;
            }

            String gender = "Nam";
            if (!genderStr.isEmpty()) {
                String g = genderStr.toLowerCase(Locale.ROOT);
                if (g.contains("nữ") || g.equals("nu") || g.equals("female") || g.equals("f")) {
                    gender = "Nữ";
                }
            }

            LocalDate dob = parseDob(dobStr);
            if (!dobStr.isEmpty() && dob == null) {
                errors.add("Dòng " + rowNum + " (" + email + "): Ngày sinh không hợp lệ (" + dobStr + ").");
                continue;
            }

            Department department = resolveDepartmentFromExcel(departmentVal);
            if (!departmentVal.isEmpty() && department == null) {
                errors.add("Dòng " + rowNum + " (" + email + "): Không tìm thấy Khoa/Viện '" + departmentVal + "'.");
                continue;
            }

            ClassGroup classGroup = null;
            if (role == Role.STUDENT && !classGroupVal.isEmpty()) {
                classGroup = resolveClassGroupFromExcel(classGroupVal, department);
            }

            if (department == null && classGroup != null && classGroup.getDepartment() != null) {
                department = classGroup.getDepartment();
            }

            User user = new User(
                    name,
                    email,
                    passwordEncoder.encode(pwdToEncode),
                    role,
                    gender,
                    phone.isEmpty() ? null : phone,
                    dob
            );
            user.setStatus(true);
            if (!studentCode.isEmpty()) {
                user.setStudentCode(studentCode);
            }
            if (classGroup != null) {
                user.setClassGroup(classGroup);
            }
            if (department != null) {
                user.setDepartment(department);
            }

            userRepository.save(user);
            seenEmails.add(normalizedEmail);
            if (!studentCode.isEmpty()) {
                seenCodes.add(studentCode.toLowerCase(Locale.ROOT));
            }
            importedCount++;
        }

        int failedCount = totalRows - importedCount;
        Map<String, Object> result = new HashMap<>();
        result.put("importedCount", importedCount);
        result.put("failedCount", failedCount);
        result.put("totalRows", totalRows);
        result.put("errors", errors);
        result.put("message", failedCount > 0
                ? "Đã nhập thành công " + importedCount + "/" + totalRows + " người dùng (" + failedCount + " dòng lỗi)."
                : "Đã nhập thành công " + importedCount + " người dùng vào hệ thống.");
        return result;
    }

    private String getMapString(Map<String, Object> map, String key) {
        Object val = map.get(key);
        return val != null ? val.toString().trim() : "";
    }

    /**
     * Nhập hàng loạt người dùng từ tệp Excel (.xlsx / .xls) vào bảng users.
     * Hỗ trợ tất cả các cột của bảng users ngoại trừ id, status, created_at, updated_at.
     */
    @Transactional
    public Map<String, Object> importUsersFromExcel(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn tệp Excel để nhập danh sách người dùng!");
        }

        DataFormatter formatter = new DataFormatter();
        List<String> errors = new ArrayList<>();
        int importedCount = 0;
        int totalRows = 0;
        Set<String> seenEmails = new HashSet<>();
        Set<String> seenCodes = new HashSet<>();

        try (InputStream is = file.getInputStream();
             Workbook workbook = WorkbookFactory.create(is)) {

            Sheet sheet = workbook.getNumberOfSheets() > 0 ? workbook.getSheetAt(0) : null;
            if (sheet == null || sheet.getPhysicalNumberOfRows() <= 1) {
                throw new IllegalArgumentException("Tệp Excel không có dữ liệu người dùng!");
            }

            Row headerRow = sheet.getRow(0);
            if (headerRow == null) {
                throw new IllegalArgumentException("Tệp Excel thiếu dòng tiêu đề cột!");
            }

            int studentCodeCol = -1;
            int nameCol = -1;
            int emailCol = -1;
            int passwordCol = -1;
            int roleCol = -1;
            int genderCol = -1;
            int phoneCol = -1;
            int dobCol = -1;
            int classGroupCol = -1;
            int departmentCol = -1;

            for (int c = 0; c < headerRow.getLastCellNum(); c++) {
                String rawHeader = formatter.formatCellValue(headerRow.getCell(c));
                if (rawHeader == null) continue;
                String h = rawHeader.trim().toLowerCase(Locale.ROOT);
                if (h.equals("student_code") || h.equals("studentcode") || h.contains("mã sinh viên") || h.contains("mã người dùng") || h.contains("mssv") || h.contains("mã sv")) {
                    studentCodeCol = c;
                } else if (h.equals("name") || h.contains("họ và tên") || h.contains("họ tên")) {
                    nameCol = c;
                } else if (h.equals("email") || h.contains("email")) {
                    emailCol = c;
                } else if (h.equals("password") || h.equals("password_hash") || h.contains("mật khẩu")) {
                    passwordCol = c;
                } else if (h.equals("role") || h.contains("vai trò") || h.contains("quyền")) {
                    roleCol = c;
                } else if (h.equals("gender") || h.contains("giới tính")) {
                    genderCol = c;
                } else if (h.equals("phone") || h.contains("điện thoại") || h.contains("sđt")) {
                    phoneCol = c;
                } else if (h.equals("dob") || h.contains("ngày sinh") || h.contains("birth")) {
                    dobCol = c;
                } else if (h.equals("class_group_id") || h.equals("classgroupid") || h.equals("class_group") || h.contains("lớp danh nghĩa") || h.contains("lớp")) {
                    classGroupCol = c;
                } else if (h.equals("department_id") || h.equals("departmentid") || h.equals("department") || h.contains("khoa") || h.contains("viện")) {
                    departmentCol = c;
                }
            }

            if (nameCol == -1 || emailCol == -1) {
                throw new IllegalArgumentException("Tệp Excel phải có tối thiểu các cột 'name' và 'email' (hãy tải tệp Excel mẫu để tham khảo).");
            }

            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;

                String studentCode = getCellString(row, studentCodeCol, formatter);
                String name = getCellString(row, nameCol, formatter);
                String email = getCellString(row, emailCol, formatter);
                String password = getCellString(row, passwordCol, formatter);
                String roleStr = getCellString(row, roleCol, formatter);
                String genderStr = getCellString(row, genderCol, formatter);
                String phone = getCellString(row, phoneCol, formatter);
                LocalDate dob = getCellLocalDate(row, dobCol, formatter);
                String classGroupVal = getCellString(row, classGroupCol, formatter);
                String departmentVal = getCellString(row, departmentCol, formatter);

                // Bỏ qua dòng hoàn toàn trống
                if (studentCode.isEmpty() && name.isEmpty() && email.isEmpty() && phone.isEmpty()) {
                    continue;
                }

                totalRows++;
                int excelRowNum = r + 1;

                if (name.isEmpty()) {
                    errors.add("Dòng " + excelRowNum + ": Thiếu họ và tên (name).");
                    continue;
                }
                if (email.isEmpty() || !isValidEmail(email)) {
                    errors.add("Dòng " + excelRowNum + " (" + name + "): Email không hợp lệ (" + email + ").");
                    continue;
                }
                String normalizedEmail = email.toLowerCase(Locale.ROOT);
                if (seenEmails.contains(normalizedEmail) || userRepository.existsByEmail(email)) {
                    errors.add("Dòng " + excelRowNum + " (" + email + "): Email đã tồn tại.");
                    continue;
                }
                if (!studentCode.isEmpty()) {
                    String normalizedCode = studentCode.toLowerCase(Locale.ROOT);
                    if (seenCodes.contains(normalizedCode) || userRepository.existsByStudentCode(studentCode)) {
                        errors.add("Dòng " + excelRowNum + " (" + studentCode + "): Mã người dùng đã tồn tại.");
                        continue;
                    }
                }

                Role role = parseRoleFromExcel(roleStr);
                if (role == null) {
                    errors.add("Dòng " + excelRowNum + " (" + email + "): Vai trò không hợp lệ (" + roleStr + "). Chỉ chấp nhận STUDENT, LECTURER hoặc ADMIN.");
                    continue;
                }

                String pwdToEncode = password.isEmpty() ? "1111" : password;
                if (pwdToEncode.length() < 4) {
                    errors.add("Dòng " + excelRowNum + " (" + email + "): Mật khẩu phải có ít nhất 4 ký tự.");
                    continue;
                }

                String gender = "Nam";
                if (!genderStr.isEmpty()) {
                    String g = genderStr.toLowerCase(Locale.ROOT);
                    if (g.contains("nữ") || g.equals("nu") || g.equals("female") || g.equals("f")) {
                        gender = "Nữ";
                    }
                }

                Department department = resolveDepartmentFromExcel(departmentVal);
                if (!departmentVal.isEmpty() && department == null) {
                    errors.add("Dòng " + excelRowNum + " (" + email + "): Không tìm thấy Khoa/Viện '" + departmentVal + "'.");
                    continue;
                }

                ClassGroup classGroup = null;
                if (role == Role.STUDENT && !classGroupVal.isEmpty()) {
                    classGroup = resolveClassGroupFromExcel(classGroupVal, department);
                }

                if (department == null && classGroup != null && classGroup.getDepartment() != null) {
                    department = classGroup.getDepartment();
                }

                User user = new User(
                        name,
                        email,
                        passwordEncoder.encode(pwdToEncode),
                        role,
                        gender,
                        phone.isEmpty() ? null : phone,
                        dob
                );
                user.setStatus(true);
                if (!studentCode.isEmpty()) {
                    user.setStudentCode(studentCode);
                }
                if (classGroup != null) {
                    user.setClassGroup(classGroup);
                }
                if (department != null) {
                    user.setDepartment(department);
                }

                userRepository.save(user);
                seenEmails.add(normalizedEmail);
                if (!studentCode.isEmpty()) {
                    seenCodes.add(studentCode.toLowerCase(Locale.ROOT));
                }
                importedCount++;
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Không thể đọc tệp Excel. Vui lòng kiểm tra định dạng .xlsx/.xls: " + e.getMessage());
        }

        int failedCount = totalRows - importedCount;
        Map<String, Object> result = new HashMap<>();
        result.put("importedCount", importedCount);
        result.put("failedCount", failedCount);
        result.put("totalRows", totalRows);
        result.put("errors", errors);
        result.put("message", failedCount > 0
                ? "Đã nhập thành công " + importedCount + "/" + totalRows + " người dùng (" + failedCount + " dòng lỗi)."
                : "Đã nhập thành công " + importedCount + " người dùng vào hệ thống.");
        return result;
    }

    private String getCellString(Row row, int colIdx, DataFormatter formatter) {
        if (colIdx < 0) return "";
        Cell cell = row.getCell(colIdx);
        if (cell == null) return "";
        String val = formatter.formatCellValue(cell);
        return val != null ? val.trim() : "";
    }

    private LocalDate getCellLocalDate(Row row, int colIdx, DataFormatter formatter) {
        if (colIdx < 0) return null;
        Cell cell = row.getCell(colIdx);
        if (cell == null) return null;
        if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
            Date date = cell.getDateCellValue();
            if (date != null) {
                return date.toInstant().atZone(ZoneId.systemDefault()).toLocalDate();
            }
        }
        String raw = formatter.formatCellValue(cell);
        return parseDob(raw);
    }

    private Role parseRoleFromExcel(String raw) {
        if (raw == null || raw.isBlank()) return Role.STUDENT;
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if (upper.equals("STUDENT") || upper.equals("SINH VIÊN") || upper.equals("SINH VIEN") || upper.equals("SV")) {
            return Role.STUDENT;
        }
        if (upper.equals("LECTURER") || upper.equals("GIẢNG VIÊN") || upper.equals("GIANG VIEN") || upper.equals("GV")) {
            return Role.LECTURER;
        }
        if (upper.equals("ADMIN") || upper.equals("QUẢN TRỊ") || upper.equals("QUAN TRI") || upper.equals("QUẢN TRỊ VIÊN")) {
            return Role.ADMIN;
        }
        return null;
    }

    private Department resolveDepartmentFromExcel(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        Long id = parseLong(trimmed);
        if (id != null) {
            Optional<Department> byId = departmentRepository.findById(id);
            if (byId.isPresent()) return byId.get();
        }
        Optional<Department> byCode = departmentRepository.findByCode(trimmed.toUpperCase(Locale.ROOT));
        if (byCode.isPresent()) return byCode.get();
        return departmentRepository.findByName(trimmed).orElse(null);
    }

    private ClassGroup resolveClassGroupFromExcel(String raw, Department department) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        Long id = parseLong(trimmed);
        if (id != null) {
            Optional<ClassGroup> byId = classGroupRepository.findById(id);
            if (byId.isPresent()) return byId.get();
        }
        return classGroupRepository.findByName(trimmed).orElseGet(() ->
                classGroupRepository.save(new ClassGroup(trimmed, department)));
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob) {
        return createUser(name, email, password, role, gender, phone, dob, null, null);
    }

    /**
     * Phương thức nạp chồng tạo mới người dùng có thêm thông tin mã lớp danh nghĩa (classGroupId).
     * Chuyển tiếp lời gọi sang phương thức createUser đầy đủ tham số với mã sinh viên/giảng viên là null.
     *
     * @author baodang96
     */
    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob, String classGroupId) {
        return createUser(name, email, password, role, gender, phone, dob, classGroupId, null);
    }

    /**
     * Tạo mới một người dùng trong hệ thống với đầy đủ các trường thông tin chi tiết.
     * Kiểm tra trùng lặp email và mã sinh viên/giảng viên (nếu có); chuẩn hóa mật khẩu mặc định là "1111" nếu bỏ trống
     * và mã hóa bằng passwordEncoder; khởi tạo đối tượng User ở trạng thái kích hoạt (status = true), gán lớp danh nghĩa
     * nếu tìm thấy theo classGroupId, cuối cùng lưu vào cơ sở dữ liệu và trả về User vừa tạo.
     *
     * @author baodang96
     */
    private boolean isValidEmail(String email) {
        return email != null && EMAIL_PATTERN.matcher(email.trim()).matches();
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob, String classGroupId, String studentCode) {
        return createUser(name, email, password, role, gender, phone, dob, classGroupId, studentCode, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob, String classGroupId, String studentCode, String departmentId) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Họ tên không được để trống!");
        }
        if (email == null || email.isBlank() || !isValidEmail(email)) {
            throw new IllegalArgumentException("Email không đúng định dạng!");
        }
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }
        if (studentCode != null && !studentCode.isBlank()) {
            if (userRepository.existsByStudentCode(studentCode.trim())) {
                throw new IllegalArgumentException("Mã sinh viên / giảng viên đã tồn tại: " + studentCode.trim());
            }
        }
        // Biến lưu chuỗi mật khẩu gốc sẽ đem đi mã hóa (dùng mật khẩu truyền vào hoặc mặc định "1111" nếu rỗng)
        String pwdToEncode = (password != null && !password.isBlank()) ? password : "1111";
        // Đối tượng thực thể User mới được khởi tạo với mật khẩu đã mã hóa và thông tin cá nhân
        User user = new User(name, email, passwordEncoder.encode(pwdToEncode), role, gender, phone, dob);
        user.setStatus(true);
        if (studentCode != null && !studentCode.isBlank()) {
            user.setStudentCode(studentCode.trim());
        }

        if (classGroupId != null && !classGroupId.isBlank()) {
            // Biến lưu ID số của lớp danh nghĩa sau khi chuyển đổi từ chuỗi classGroupId
            Long cid = parseLong(classGroupId);
            if (cid != null) {
                // Đối tượng lớp danh nghĩa truy vấn từ cơ sở dữ liệu để gán cho người dùng mới
                ClassGroup nominalClass = classGroupRepository.findById(cid).orElse(null);
                user.setClassGroup(nominalClass);
            }
        }

        if (departmentId != null && !departmentId.isBlank()) {
            Long did = parseLong(departmentId);
            if (did != null) {
                Department dept = departmentRepository.findById(did).orElse(null);
                user.setDepartment(dept);
            }
        } else if (user.getClassGroup() != null && user.getClassGroup().getDepartment() != null) {
            user.setDepartment(user.getClassGroup().getDepartment());
        }

        return userRepository.save(user);
    }

    /**
     * Phương thức nạp chồng cập nhật thông tin cơ bản của người dùng (tên, email, vai trò, giới tính, trạng thái).
     * Ủy quyền gọi sang phương thức updateUser đầy đủ tham số với số điện thoại, ngày sinh, lớp danh nghĩa và mã số để null.
     *
     * @author baodang96
     */
    public User updateUser(String id, String name, String email, Role role, String gender, Boolean status) {
        return updateUser(id, name, email, role, gender, null, null, status, null, null);
    }

    /**
     * Phương thức nạp chồng cập nhật thông tin người dùng bao gồm cả số điện thoại và ngày sinh.
     * Ủy quyền gọi sang phương thức updateUser đầy đủ tham số với lớp danh nghĩa và mã sinh viên/giảng viên để null.
     *
     * @author baodang96
     */
    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status) {
        return updateUser(id, name, email, role, gender, phone, dob, status, null, null);
    }

    /**
     * Phương thức nạp chồng cập nhật thông tin người dùng bao gồm cả mã lớp danh nghĩa (classGroupId).
     * Ủy quyền gọi sang phương thức updateUser đầy đủ tham số với mã sinh viên/giảng viên để null.
     *
     * @author baodang96
     */
    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status, String classGroupId) {
        return updateUser(id, name, email, role, gender, phone, dob, status, classGroupId, null);
    }

    /**
     * Cập nhật đầy đủ các thông tin của người dùng hiện có dựa trên định danh id.
     * Tìm kiếm User qua getUserById(id), kiểm tra trùng lặp nếu đổi sang email mới, lần lượt cập nhật các trường không null/rỗng
     * (họ tên, email, mã số, vai trò, giới tính, điện thoại, ngày sinh, trạng thái hoạt động, lớp danh nghĩa),
     * sau đó lưu thay đổi xuống cơ sở dữ liệu và trả về đối tượng User đã cập nhật.
     *
     * @author baodang96
     */
    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status, String classGroupId, String studentCode) {
        return updateUser(id, name, email, role, gender, phone, dob, status, classGroupId, studentCode, null);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status, String classGroupId, String studentCode, String departmentId) {
        // Đối tượng người dùng cần cập nhật được truy xuất từ cơ sở dữ liệu theo định danh id
        User user = getUserById(id);
        if (name != null && !name.isBlank()) user.setName(name);
        if (email != null && !email.isBlank()) {
            if (!email.equals(user.getEmail()) && userRepository.existsByEmail(email)) {
                throw new IllegalArgumentException("Email already in use: " + email);
            }
            user.setEmail(email);
        }
        if (studentCode != null && !studentCode.isBlank()) {
            String trimmedCode = studentCode.trim();
            if (!trimmedCode.equals(user.getStudentCode()) && userRepository.existsByStudentCode(trimmedCode)) {
                throw new IllegalArgumentException("Mã sinh viên / giảng viên đã tồn tại: " + trimmedCode);
            }
            user.setStudentCode(trimmedCode);
        }
        if (role != null) user.setRole(role);
        if (gender != null && !gender.isBlank()) user.setGender(gender);
        if (phone != null) user.setPhone(phone);
        if (dob != null) user.setDob(dob);
        if (status != null) user.setStatus(status);

        if (classGroupId != null) {
            if (classGroupId.isBlank()) {
                user.setClassGroup(null);
            } else {
                // Biến lưu ID kiểu Long của lớp danh nghĩa được chuyển đổi từ chuỗi classGroupId
                Long cid = parseLong(classGroupId);
                if (cid != null) {
                    // Thực thể lớp danh nghĩa tìm được trong cơ sở dữ liệu để cập nhật cho người dùng
                    ClassGroup nominalClass = classGroupRepository.findById(cid).orElse(null);
                    user.setClassGroup(nominalClass);
                }
            }
        }

        if (departmentId != null) {
            if (departmentId.isBlank()) {
                user.setDepartment(null);
            } else {
                Long did = parseLong(departmentId);
                if (did != null) {
                    Department dept = departmentRepository.findById(did).orElse(null);
                    user.setDepartment(dept);
                }
            }
        }

        return userRepository.save(user);
    }

    /**
     * Xóa mềm (vô hiệu hóa) tài khoản người dùng thay vì xóa vật lý khỏi cơ sở dữ liệu.
     * Tìm người dùng theo id, chuyển trạng thái hoạt động status thành false rồi lưu lại qua userRepository
     * và trả về thực thể User sau khi cập nhật trạng thái.
     *
     * @author baodang96
     */
    public User softDeleteUser(String id) {
        return softDeleteUser(id, null);
    }

    public User softDeleteUser(String id, String currentUserId) {
        // Đối tượng người dùng cần vô hiệu hóa được truy vấn theo định danh id
        User user = getUserById(id);
        if (currentUserId != null && !currentUserId.isBlank()) {
            User currentUser = null;
            try {
                currentUser = getUserById(currentUserId);
            } catch (ResourceNotFoundException ignored) {}
            if (currentUser != null && Objects.equals(user.getId(), currentUser.getId())) {
                throw new IllegalArgumentException("Quản trị viên không thể tự khóa tài khoản của chính mình!");
            }
        }
        user.setStatus(false);
        return userRepository.save(user);
    }

    /**
     * Phân tích chuỗi ngày sinh từ dữ liệu nhập (hỗ trợ định dạng chuẩn ISO yyyy-MM-dd hoặc dd/MM/yyyy) sang đối tượng LocalDate.
     * Loại bỏ khoảng trắng thừa, kiểm tra dấu phân cách "-" hoặc "/" để tách ngày, tháng, năm tương ứng;
     * nếu chuỗi rỗng hoặc sai định dạng thì bỏ qua ngoại lệ và trả về null.
     *
     * @author baodang96
     */
    private LocalDate parseDob(String dobStr) {
        if (dobStr == null || dobStr.isBlank()) return null;
        // Chuỗi ngày sinh đã được cắt bỏ khoảng trắng ở hai đầu
        String trimmed = dobStr.trim();
        try {
            if (trimmed.contains("-")) {
                return LocalDate.parse(trimmed);
            }
            if (trimmed.contains("/")) {
                // Mảng các thành phần ngày, tháng, năm được tách ra theo ký tự gạch chéo "/"
                String[] parts = trimmed.split("/");
                if (parts.length == 3) {
                    // Giá trị số nguyên biểu diễn ngày trong tháng
                    int day = Integer.parseInt(parts[0]);
                    // Giá trị số nguyên biểu diễn tháng trong năm
                    int month = Integer.parseInt(parts[1]);
                    // Giá trị số nguyên biểu diễn năm sinh
                    int year = Integer.parseInt(parts[2]);
                    return LocalDate.of(year, month, day);
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    /**
     * Kiểm tra trước danh sách sinh viên từ dữ liệu import xem những sinh viên nào đã tồn tại hay chưa tồn tại trong hệ thống.
     * Duyệt qua từng phần tử StudentImportDto, kiểm tra sự tồn tại lần lượt theo email, mã sinh viên (studentCode) hoặc ID số;
     * phân loại vào hai danh sách existing và nonExistent, sau đó đóng gói kèm tổng số bản ghi vào Map kết quả trả về.
     *
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public Map<String, Object> checkStudentsExistence(List<StudentImportDto> dtos) {
        // Danh sách chứa các DTO sinh viên đã tồn tại trong cơ sở dữ liệu
        List<StudentImportDto> existing = new ArrayList<>();
        // Danh sách chứa các DTO sinh viên chưa có tài khoản trong cơ sở dữ liệu
        List<StudentImportDto> nonExistent = new ArrayList<>();

        // Duyệt qua từng đối tượng dữ liệu sinh viên dto trong danh sách đầu vào
        for (StudentImportDto dto : dtos) {
            // Cờ đánh dấu sinh viên hiện tại đã tồn tại trong hệ thống hay chưa
            boolean exists = false;
            if (dto.getEmail() != null && !dto.getEmail().isBlank()) {
                exists = userRepository.existsByEmail(dto.getEmail().trim());
            }
            if (!exists && dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                // Chuỗi mã số sinh viên đã được cắt bỏ khoảng trắng thừa
                String sid = dto.getStudentId().trim();
                // Giá trị ID kiểu Long chuyển đổi từ chuỗi mã sinh viên (nếu chuỗi là số)
                Long lid = parseLong(sid);
                exists = userRepository.existsByStudentCode(sid) || (lid != null && userRepository.existsById(lid));
            }

            if (exists) {
                existing.add(dto);
            } else {
                nonExistent.add(dto);
            }
        }

        // Bản đồ kết quả tổng hợp số lượng tổng cộng, danh sách đã tồn tại và danh sách chưa tồn tại
        Map<String, Object> result = new HashMap<>();
        result.put("total", dtos.size());
        result.put("existing", existing);
        result.put("nonExistent", nonExistent);
        return result;
    }

    /**
     * Nhập hàng loạt danh sách sinh viên vào hệ thống (tạo mới tài khoản nếu chưa có hoặc cập nhật thông tin nếu đã tồn tại).
     * Duyệt qua danh sách StudentImportDto, bỏ qua dòng thiếu email; tìm sinh viên theo email hoặc mã số; nếu chưa có thì tạo User mới
     * với vai trò STUDENT và mật khẩu mặc định "1111", nếu đã có thì cập nhật thông tin cá nhân; đồng thời tự động tìm hoặc tạo mới
     * lớp danh nghĩa (ClassGroup) để gán cho sinh viên, cuối cùng trả về Map thống kê kết quả import.
     *
     * @author baodang96
     */
    @Transactional
    public Map<String, Object> importStudents(List<StudentImportDto> dtos) {
        // Biến đếm số lượng tài khoản sinh viên mới được khởi tạo và lưu vào hệ thống
        int importedCount = 0;
        // Biến đếm số lượng lượt ghi danh vào lớp học phần (giữ bằng 0 khi chỉ import vào hệ thống chung)
        int enrolledCount = 0;

        // Duyệt qua từng bản ghi dữ liệu sinh viên dto trong danh sách import
        for (StudentImportDto dto : dtos) {
            if (dto.getEmail() == null || dto.getEmail().isBlank()) continue;
            if (!isValidEmail(dto.getEmail())) {
                throw new IllegalArgumentException("Email không hợp lệ: " + dto.getEmail().trim());
            }

            // Ngày sinh kiểu LocalDate sau khi phân tích từ chuỗi ngày sinh trong DTO
            LocalDate parsedDob = parseDob(dto.getDob());
            // Đối tượng sinh viên tìm kiếm trong cơ sở dữ liệu theo địa chỉ email
            User student = userRepository.findByEmail(dto.getEmail().trim()).orElse(null);
            if (student == null && dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                // Chuỗi mã sinh viên đã loại bỏ khoảng trắng thừa để phục vụ tra cứu dự phòng
                String sid = dto.getStudentId().trim();
                // Giá trị ID số Long phân tích từ mã sinh viên (nếu có thể ép kiểu số)
                Long lid = parseLong(sid);
                student = userRepository.findByStudentCode(sid)
                        .orElseGet(() -> lid != null ? userRepository.findById(lid).orElse(null) : null);
            }

            if (student == null) {
                student = new User(
                        dto.getName() != null && !dto.getName().isBlank() ? dto.getName() : dto.getEmail(),
                        dto.getEmail().trim(),
                        passwordEncoder.encode("1111"),
                        Role.STUDENT,
                        dto.getGender() != null ? dto.getGender() : "Nam"
                );
                if (dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                    student.setStudentCode(dto.getStudentId().trim());
                }
                student.setPhone(dto.getPhone());
                student.setDob(parsedDob);
                student.setStatus(true);
                student = userRepository.save(student);
                importedCount++;
            } else {
                if (dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                    student.setStudentCode(dto.getStudentId().trim());
                }
                if (dto.getName() != null && !dto.getName().isBlank()) {
                    student.setName(dto.getName());
                }
                if (dto.getGender() != null && !dto.getGender().isBlank()) {
                    student.setGender(dto.getGender());
                }
                if (dto.getPhone() != null && !dto.getPhone().isBlank()) {
                    student.setPhone(dto.getPhone());
                }
                if (parsedDob != null) {
                    student.setDob(parsedDob);
                }
            }

            // Gán lớp danh nghĩa cho sinh viên nếu có trong file
            if (dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                // Tên lớp danh nghĩa đã được cắt bỏ khoảng trắng thừa ở hai đầu
                String groupName = dto.getClassGroupName().trim();
                // Đối tượng lớp danh nghĩa tìm theo tên hoặc tự động tạo mới nếu chưa tồn tại trong cơ sở dữ liệu
                ClassGroup nominalClass = classGroupRepository.findByName(groupName).orElseGet(() -> {
                    // Thực thể lớp danh nghĩa mới được khởi tạo khi tên lớp chưa có trong hệ thống
                    ClassGroup cg = new ClassGroup(groupName);
                    return classGroupRepository.save(cg);
                });
                student.setClassGroup(nominalClass);
                userRepository.save(student);
            }
        }

        // Bản đồ chứa thông tin phản hồi kết quả xử lý nhập danh sách sinh viên
        Map<String, Object> response = new HashMap<>();
        response.put("importedCount", importedCount);
        response.put("enrolledCount", enrolledCount);
        response.put("totalProcessed", dtos.size());
        response.put("message", "Đã nhập thành công " + importedCount + " sinh viên mới vào hệ thống với mật khẩu mặc định 1111.");
        return response;
    }

    /**
     * Nhập danh sách sinh viên và đồng thời ghi danh các sinh viên đó vào một lớp học phần cụ thể.
     * Kiểm tra lớp học phần (Course) có tồn tại và còn đang hoạt động hay không; sau đó duyệt danh sách DTO để tạo mới
     * hoặc cập nhật thông tin sinh viên và lớp danh nghĩa, tiếp theo kiểm tra nếu sinh viên chưa có trong bảng StudentEnrollment
     * của lớp học phần thì tạo bản ghi ghi danh mới, cuối cùng trả về Map thống kê số sinh viên tạo mới và số lượt ghi danh.
     *
     * @author baodang96
     */
    @Transactional
    public Map<String, Object> importStudentsToClass(String courseId, List<StudentImportDto> dtos) {
        return importStudentsToClass(courseId, dtos, false);
    }

    @Transactional
    public Map<String, Object> importStudentsToClass(String courseId, List<StudentImportDto> dtos, boolean acceptScheduleConflicts) {
        // ID kiểu Long của lớp học phần được chuyển đổi từ chuỗi tham số courseId
        Long cid = parseLong(courseId);
        // Thực thể lớp học phần được truy vấn từ cơ sở dữ liệu theo khóa chính cid
        Course course = (cid != null) ? courseRepository.findById(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Course section not found: " + courseId))
                : null;

        if (course == null) {
            throw new ResourceNotFoundException("Course section not found: " + courseId);
        }

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể thêm sinh viên vào lớp!");
        }

        if (!acceptScheduleConflicts && dtos != null && !dtos.isEmpty()) {
            List<StudentEnrollment> currentEnrollments = studentEnrollmentRepository.findByCourseId(course.getId());
            Set<String> enrolledEmails = new HashSet<>();
            Set<String> enrolledCodes = new HashSet<>();
            for (StudentEnrollment e : currentEnrollments) {
                if (e.getStudent() == null) continue;
                if (e.getStudent().getEmail() != null) {
                    enrolledEmails.add(e.getStudent().getEmail().trim().toLowerCase(Locale.ROOT));
                }
                if (e.getStudent().getStudentCode() != null) {
                    enrolledCodes.add(e.getStudent().getStudentCode().trim().toLowerCase(Locale.ROOT));
                }
            }
            List<StudentImportDto> candidates = new ArrayList<>();
            for (StudentImportDto dto : dtos) {
                if (dto == null) continue;
                String em = dto.getEmail() != null ? dto.getEmail().trim().toLowerCase(Locale.ROOT) : "";
                String sc = dto.getStudentId() != null ? dto.getStudentId().trim().toLowerCase(Locale.ROOT) : "";
                if ((!em.isEmpty() && enrolledEmails.contains(em)) || (!sc.isEmpty() && enrolledCodes.contains(sc))) {
                    continue;
                }
                candidates.add(dto);
            }
            if (!candidates.isEmpty()) {
                StudentScheduleConflictCheckRequest conflictReq = new StudentScheduleConflictCheckRequest();
                conflictReq.setCourseId(course.getId());
                conflictReq.setStudents(candidates);
                List<StudentScheduleConflictDto> conflicts = detectStudentScheduleConflicts(conflictReq);
                if (!conflicts.isEmpty()) {
                    StudentScheduleConflictDto first = conflicts.get(0);
                    String label = first.getStudentName() != null && !first.getStudentName().isBlank()
                            ? first.getStudentName()
                            : (first.getEmail() != null ? first.getEmail() : "Sinh viên");
                    String suffix = conflicts.size() > 1 ? " (và " + (conflicts.size() - 1) + " sinh viên khác)" : "";
                    throw new IllegalArgumentException(label + ": " + first.getMessage() + suffix);
                }
            }
        }

        // Biến đếm số lượng tài khoản sinh viên mới được tạo trong quá trình nhập vào lớp
        int importedCount = 0;
        // Biến đếm số lượng sinh viên thực tế được thêm mới vào danh sách ghi danh của lớp học phần
        int enrolledCount = 0;

        // Duyệt qua từng DTO thông tin sinh viên cần thêm vào lớp học phần
        for (StudentImportDto dto : dtos) {
            if (dto.getEmail() == null || dto.getEmail().isBlank()) continue;
            if (!isValidEmail(dto.getEmail())) {
                throw new IllegalArgumentException("Email không hợp lệ: " + dto.getEmail().trim());
            }

            // Giá trị ngày sinh kiểu LocalDate được chuyển đổi từ chuỗi ngày sinh của DTO
            LocalDate parsedDob = parseDob(dto.getDob());
            // Thực thể sinh viên được tra cứu trong cơ sở dữ liệu dựa theo email
            User student = userRepository.findByEmail(dto.getEmail().trim()).orElse(null);
            if (student == null && dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                // Chuỗi mã số sinh viên đã chuẩn hóa khoảng trắng để tìm kiếm bổ sung
                String sid = dto.getStudentId().trim();
                // ID dạng số Long được phân tích từ chuỗi mã sinh viên
                Long lid = parseLong(sid);
                student = userRepository.findByStudentCode(sid)
                        .orElseGet(() -> lid != null ? userRepository.findById(lid).orElse(null) : null);
            }

            if (student == null) {
                student = new User(
                        dto.getName() != null && !dto.getName().isBlank() ? dto.getName() : dto.getEmail(),
                        dto.getEmail().trim(),
                        passwordEncoder.encode("1111"),
                        Role.STUDENT,
                        dto.getGender() != null ? dto.getGender() : "Nam"
                );
                if (dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                    student.setStudentCode(dto.getStudentId().trim());
                }
                student.setPhone(dto.getPhone());
                student.setDob(parsedDob);
                student.setStatus(true);

                if (dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                    // Tên lớp danh nghĩa đã cắt khoảng trắng để tìm hoặc tạo mới cho sinh viên mới
                    String groupName = dto.getClassGroupName().trim();
                    // Thực thể lớp danh nghĩa tìm thấy hoặc vừa được tạo mới trong cơ sở dữ liệu
                    ClassGroup nominalClass = classGroupRepository.findByName(groupName).orElseGet(() ->
                            classGroupRepository.save(new ClassGroup(groupName)));
                    student.setClassGroup(nominalClass);
                }
                student = userRepository.save(student);
                importedCount++;
            } else {
                if (dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                    student.setStudentCode(dto.getStudentId().trim());
                }
                if (dto.getName() != null && !dto.getName().isBlank()) {
                    student.setName(dto.getName());
                }
                if (dto.getGender() != null && !dto.getGender().isBlank()) {
                    student.setGender(dto.getGender());
                }
                if (dto.getPhone() != null && !dto.getPhone().isBlank()) {
                    student.setPhone(dto.getPhone());
                }
                if (parsedDob != null) {
                    student.setDob(parsedDob);
                }
                if (dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                    // Tên lớp danh nghĩa đã cắt khoảng trắng để cập nhật cho sinh viên đã tồn tại
                    String groupName = dto.getClassGroupName().trim();
                    // Thực thể lớp danh nghĩa tương ứng tìm được hoặc khởi tạo mới trong cơ sở dữ liệu
                    ClassGroup nominalClass = classGroupRepository.findByName(groupName).orElseGet(() ->
                            classGroupRepository.save(new ClassGroup(groupName)));
                    student.setClassGroup(nominalClass);
                }
                userRepository.save(student);
            }

            if (!studentEnrollmentRepository.existsByCourseIdAndStudentId(course.getId(), student.getId())) {
                studentEnrollmentRepository.save(new StudentEnrollment(course, student));
                enrolledCount++;
            }
        }

        // Bản đồ kết quả trả về chứa thông tin lớp học phần, số lượng tài khoản mới, số lượt ghi danh và thông báo
        Map<String, Object> response = new HashMap<>();
        response.put("classGroupId", course.getId());
        response.put("classGroupName", course.getName());
        response.put("importedCount", importedCount);
        response.put("enrolledCount", enrolledCount);
        response.put("totalProcessed", dtos.size());
        response.put("message", "Đã thêm thành công " + enrolledCount + " sinh viên vào lớp học phần " + course.getName());
        return response;
    }

    /**
     * Phương thức nạp chồng tạo mới lớp học phần khi không truyền mã lớp học phần tùy chỉnh.
     * Chuyển tiếp lời gọi sang phương thức createCourseSection 6 tham số với tham số code đặt là null.
     *
     * @author baodang96
     */
    @Transactional
    public Course createCourseSection(Long subjectId, String name, Long semesterId, Long lecturerId, Integer totalSessions) {
        return createCourseSection(subjectId, name, null, semesterId, lecturerId, totalSessions);
    }

    /**
     * Phương thức nạp chồng tạo mới lớp học phần có mã lớp nhưng không truyền tổng số tiết và danh sách buổi học chi tiết.
     * Chuyển tiếp lời gọi sang phương thức createCourseSection đầy đủ tham số với totalPeriods và lessons đặt là null.
     *
     * @author baodang96
     */
    @Transactional
    public Course createCourseSection(Long subjectId, String name, String code, Long semesterId, Long lecturerId, Integer totalSessions) {
        return createCourseSection(subjectId, name, code, semesterId, lecturerId, totalSessions, null, null);
    }

    /**
     * Tạo mới một lớp học phần hoàn chỉnh gắn với môn học, học kỳ, giảng viên phụ trách và lịch buổi học dự kiến.
     * Kiểm tra sự tồn tại của môn học (Subject), truy vấn học kỳ (Semester) và kiểm tra ràng buộc không trùng tên lớp
     * trong cùng môn học và học kỳ; xác định hoặc khởi tạo giảng viên mặc định nếu chưa có; tự động sinh mã lớp học phần
     * theo quy tắc mã môn nối số thứ tự nếu bỏ trống; tính số buổi và tổng số tiết mặc định, lưu Course vào DB và tạo các
     * buổi học thông qua courseLessonService nếu danh sách lessons được cung cấp.
     *
     * @author baodang96
     */
    @Transactional
    public Course createCourseSection(Long subjectId, String name, String code, Long semesterId, Long lecturerId,
                                      Integer totalSessions, Integer totalPeriods,
                                      List<com.example.attendance.dto.CourseLessonDto> lessons) {
        // Thực thể môn học được truy vấn theo subjectId, ném ngoại lệ nếu không tồn tại
        Subject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        // Thực thể học kỳ gắn với lớp học phần (có thể null nếu không truyền semesterId)
        Semester semester = null;
        if (semesterId != null) {
            semester = semesterRepository.findById(semesterId).orElse(null);
        }

        // Kiểm tra ràng buộc: cùng học kỳ và môn học thì tên lớp học phần không được trùng nhau
        if (semester != null && courseRepository.existsBySemesterIdAndSubjectIdAndName(semester.getId(), subject.getId(), name.trim())) {
            throw new IllegalArgumentException("Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau!");
        }

        // Thực thể giảng viên phụ trách lớp học phần (tìm theo lecturerId hoặc lấy giảng viên đầu tiên hiện có)
        User lecturer = lecturerId != null
                ? userRepository.findById(lecturerId).orElse(null)
                : userRepository.findByRole(Role.LECTURER).stream().findFirst().orElse(null);

        if (lecturer == null) {
            lecturer = userRepository.save(new User("Giảng Viên Mới", "lecturer.new@attendance.com", passwordEncoder.encode("lecturer123"), Role.LECTURER));
        }

        // Mã lớp học phần sau khi chuẩn hóa khoảng trắng (hoặc tự động sinh nếu người dùng không nhập)
        String courseCode = (code != null && !code.isBlank()) ? code.trim() : null;
        if (courseCode == null) {
            // Số lượng lớp học phần hiện có của cùng môn học dùng để đánh số thứ tự tự động cho mã lớp mới
            long seq = courseRepository.countBySubjectId(subject.getId()) + 1;
            courseCode = String.format("%s-%02d", subject.getCode(), seq);
            while (courseRepository.existsByCode(courseCode)) {
                seq++;
                courseCode = String.format("%s-%02d", subject.getCode(), seq);
            }
        }

        if (totalSessions != null && totalSessions <= 0) {
            throw new IllegalArgumentException("Tổng số buổi học phải lớn hơn 0!");
        }
        // Tổng số buổi học chính thức của lớp học phần (mặc định là 15 buổi nếu không truyền)
        int resolvedSessions = (totalSessions != null) ? totalSessions : 15;
        // Tổng số tiết học của lớp học phần (mặc định bằng số buổi nhân 3 tiết mỗi buổi nếu không truyền)
        int resolvedPeriods = (totalPeriods != null && totalPeriods > 0) ? totalPeriods : (resolvedSessions * 3);

        // Thực thể lớp học phần mới được khởi tạo và lưu xuống cơ sở dữ liệu
        Course course = new Course(subject, name.trim(), courseCode, semester, lecturer, resolvedSessions);
        course.setTotalPeriods(resolvedPeriods);
        course = courseRepository.saveAndFlush(course);

        if (lessons != null && !lessons.isEmpty()) {
            courseLessonService.createLessonsForCourse(course, lessons);
        }

        return course;
    }

    /**
     * Khởi tạo hàng loạt nhiều lớp học phần trong cùng một học kỳ theo cơ chế all-or-nothing.
     * Pre-validate toàn bộ danh sách lớp (môn học, giảng viên đúng vai trò LECTURER, trùng tên trong lô và trong DB,
     * lịch học chi tiết, giới hạn kích thước, mã lớp tùy chỉnh và danh sách sinh viên nếu có), sau đó tạo lớp, buổi học
     * và ghi danh sinh viên trong một transaction duy nhất.
     * Nếu bất kỳ lớp nào phát sinh lỗi, toàn bộ giao dịch sẽ rollback và ném BulkClassValidationException kèm chỉ số hàng lỗi.
     */
    @Transactional(rollbackFor = Exception.class)
    public BulkCreateResult createCourseSectionsBulk(BulkCreateClassRequest request) {
        if (request == null || request.getClasses() == null || request.getClasses().isEmpty()) {
            throw new IllegalArgumentException("Danh sách lớp học không được để trống!");
        }
        List<BulkClassItemDto> items = request.getClasses();
        if (items.size() > MAX_BULK_CLASSES) {
            throw new IllegalArgumentException("Chỉ cho phép tạo tối đa " + MAX_BULK_CLASSES + " lớp học trong một lần!");
        }
        if (request.getSemesterId() == null) {
            throw new IllegalArgumentException("Vui lòng chọn học kỳ áp dụng!");
        }

        Semester semester = semesterRepository.findById(request.getSemesterId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học kỳ với ID: " + request.getSemesterId()));

        boolean semesterEnded = semester.getEndDate() != null
                && semester.getEndDate().isBefore(LocalDate.now(CourseLessonService.VN_ZONE));

        // Batch-load dữ liệu tham chiếu để tránh N+1 queries khi kiểm tra
        Set<Long> requestedSubjectIds = items.stream()
                .filter(Objects::nonNull)
                .map(BulkClassItemDto::getSubjectId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Subject> subjectMap = new HashMap<>();
        if (!requestedSubjectIds.isEmpty()) {
            subjectRepository.findAllById(requestedSubjectIds).forEach(s -> subjectMap.put(s.getId(), s));
        }

        Set<Long> requestedLecturerIds = items.stream()
                .filter(Objects::nonNull)
                .map(BulkClassItemDto::getLecturerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, User> lecturerMap = new HashMap<>();
        if (!requestedLecturerIds.isEmpty()) {
            userRepository.findAllById(requestedLecturerIds).forEach(u -> lecturerMap.put(u.getId(), u));
        }

        Set<String> existingCourseKeysInSemester = new HashSet<>();
        for (Course existing : courseRepository.findBySemesterId(semester.getId())) {
            if (existing.getSubject() != null && existing.getName() != null) {
                existingCourseKeysInSemester.add(
                        existing.getSubject().getId() + "|" + existing.getName().trim().toLowerCase(Locale.ROOT));
            }
        }

        Map<Integer, List<String>> rowErrMap = new LinkedHashMap<>();
        Map<Integer, List<CourseLessonDto>> validLessonsByRow = new HashMap<>();
        Set<String> seenBatchKeys = new HashSet<>();
        Set<String> seenCustomCodes = new HashSet<>();
        int totalStudentsCount = 0;

        for (int i = 0; i < items.size(); i++) {
            BulkClassItemDto item = items.get(i);
            List<String> errs = new ArrayList<>();
            if (item == null) {
                rowErrMap.put(i, new ArrayList<>(List.of("Dữ liệu lớp học không hợp lệ")));
                continue;
            }

            Subject subject = item.getSubjectId() != null ? subjectMap.get(item.getSubjectId()) : null;
            if (subject == null) {
                errs.add("Môn học không tồn tại hoặc chưa được chọn");
            }

            String trimmedName = item.getName() != null ? item.getName().trim() : "";
            if (trimmedName.isEmpty()) {
                errs.add("Tên lớp học phần không được để trống");
            }

            if (item.getCode() != null && !item.getCode().isBlank()) {
                String trimmedCode = item.getCode().trim();
                if (!seenCustomCodes.add(trimmedCode.toLowerCase(Locale.ROOT)) || courseRepository.existsByCode(trimmedCode)) {
                    errs.add("Mã lớp học phần bị trùng: " + trimmedCode);
                }
            }

            User lecturer = item.getLecturerId() != null ? lecturerMap.get(item.getLecturerId()) : null;
            if (item.getLecturerId() == null) {
                errs.add("Chưa chọn giảng viên phụ trách");
            } else if (lecturer == null || lecturer.getRole() != Role.LECTURER) {
                errs.add("Giảng viên phụ trách không tồn tại hoặc không có vai trò LECTURER");
            }

            Integer totalSessions = item.getTotalSessions();
            Integer totalPeriods = item.getTotalPeriods();
            if (totalSessions == null || totalSessions <= 0 || totalSessions > MAX_LESSONS_PER_CLASS) {
                errs.add("Tổng số buổi học phải từ 1 đến " + MAX_LESSONS_PER_CLASS);
            }
            if (totalPeriods == null || totalPeriods <= 0 || totalPeriods > 500) {
                errs.add("Tổng số tiết học phải từ 1 đến 500");
            }
            if (item.getLessons() == null || item.getLessons().isEmpty()) {
                errs.add("Chưa có lịch các buổi học");
            } else if (item.getLessons().size() > MAX_LESSONS_PER_CLASS) {
                errs.add("Số buổi học vượt quá giới hạn tối đa " + MAX_LESSONS_PER_CLASS + " buổi/lớp");
            } else if (totalSessions != null && totalSessions > 0 && totalPeriods != null && totalPeriods > 0) {
                try {
                    List<CourseLessonDto> validatedLessons =
                            courseLessonService.validateLessonDtos(totalSessions, totalPeriods, item.getLessons());
                    validLessonsByRow.put(i, validatedLessons);
                } catch (IllegalArgumentException ex) {
                    errs.add(ex.getMessage());
                }
            }

            if (subject != null && !trimmedName.isEmpty()) {
                String batchKey = subject.getId() + "|" + trimmedName.toLowerCase(Locale.ROOT);
                if (!seenBatchKeys.add(batchKey)) {
                    errs.add("Trùng tên lớp học phần trong cùng môn học trong danh sách tải lên");
                } else if (existingCourseKeysInSemester.contains(batchKey)) {
                    errs.add("Lớp học phần đã tồn tại trong học kỳ và môn học này");
                }
            }

            if (item.getStudents() != null && !item.getStudents().isEmpty()) {
                if (item.getStudents().size() > MAX_STUDENTS_PER_CLASS) {
                    errs.add("Mỗi lớp chỉ cho phép tối đa " + MAX_STUDENTS_PER_CLASS + " sinh viên khi import hàng loạt");
                }
                totalStudentsCount += item.getStudents().size();
                if (semesterEnded) {
                    errs.add("Học kỳ đã kết thúc, không thể ghi danh sinh viên vào lớp");
                }
                for (StudentImportDto studentDto : item.getStudents()) {
                    if (studentDto == null || studentDto.getEmail() == null || studentDto.getEmail().isBlank()) {
                        errs.add("Danh sách sinh viên có dòng thiếu email");
                        break;
                    }
                    if (!isValidEmail(studentDto.getEmail())) {
                        errs.add("Email sinh viên không hợp lệ: " + studentDto.getEmail().trim());
                        break;
                    }
                }
            }

            if (!errs.isEmpty()) {
                rowErrMap.put(i, errs);
            }
        }

        if (totalStudentsCount > MAX_TOTAL_BULK_STUDENTS) {
            throw new IllegalArgumentException("Tổng số sinh viên trong một lần import hàng loạt không được vượt quá " + MAX_TOTAL_BULK_STUDENTS + "!");
        }

        // Kiểm tra trùng lịch dạy của giảng viên giữa các lớp trong lô và với DB hiện có
        List<LecturerClassCheckItem> lecCheckItems = new ArrayList<>();
        Map<Long, String> lecturerNames = new HashMap<>();
        for (int i = 0; i < items.size(); i++) {
            BulkClassItemDto item = items.get(i);
            if (item == null) continue;
            User lecturer = item.getLecturerId() != null ? lecturerMap.get(item.getLecturerId()) : null;
            List<CourseLessonDto> validLessons = validLessonsByRow.get(i);
            if (lecturer != null && lecturer.getRole() == Role.LECTURER && validLessons != null && !validLessons.isEmpty()) {
                lecturerNames.put(lecturer.getId(), lecturer.getName());
                LecturerClassCheckItem checkItem = new LecturerClassCheckItem();
                checkItem.setRowKey(String.valueOf(i));
                checkItem.setClassName(item.getName());
                checkItem.setLecturerId(lecturer.getId());
                checkItem.setLessons(validLessons);
                lecCheckItems.add(checkItem);
            }
        }
        if (!lecCheckItems.isEmpty()) {
            List<LecturerConflictDto> lecConflicts =
                    courseLessonService.checkLecturerConflictsForBatch(lecCheckItems, lecturerNames, false);
            for (LecturerConflictDto conflict : lecConflicts) {
                try {
                    int rowIdx = Integer.parseInt(conflict.getRowKey());
                    List<String> list = rowErrMap.computeIfAbsent(rowIdx, k -> new ArrayList<>());
                    if (!list.contains(conflict.getMessage())) {
                        list.add(conflict.getMessage());
                    }
                } catch (NumberFormatException ignored) {}
            }
        }

        // Kiểm tra trùng lịch học sinh viên nếu chưa tick "Chấp nhận cho sinh viên trùng lịch học"
        if (!Boolean.TRUE.equals(request.getAcceptStudentScheduleConflicts())) {
            List<StudentClassCheckItem> stuCheckItems = new ArrayList<>();
            for (int i = 0; i < items.size(); i++) {
                BulkClassItemDto item = items.get(i);
                if (item == null || item.getStudents() == null || item.getStudents().isEmpty()) continue;
                List<CourseLessonDto> validLessons = validLessonsByRow.get(i);
                if (validLessons == null || validLessons.isEmpty()) continue;
                Subject subject = item.getSubjectId() != null ? subjectMap.get(item.getSubjectId()) : null;
                StudentClassCheckItem checkItem = new StudentClassCheckItem();
                checkItem.setRowKey(String.valueOf(i));
                checkItem.setClassName(item.getName());
                checkItem.setSubjectName(subject != null ? subject.getName() : item.getName());
                checkItem.setLessons(validLessons);
                checkItem.setStudents(item.getStudents());
                stuCheckItems.add(checkItem);
            }
            if (!stuCheckItems.isEmpty()) {
                StudentScheduleConflictCheckRequest stuReq = new StudentScheduleConflictCheckRequest();
                stuReq.setClasses(stuCheckItems);
                List<StudentScheduleConflictDto> stuConflicts = detectStudentScheduleConflicts(stuReq);
                Map<Integer, List<StudentScheduleConflictDto>> conflictsByRow = new LinkedHashMap<>();
                for (StudentScheduleConflictDto sc : stuConflicts) {
                    try {
                        int rowIdx = Integer.parseInt(sc.getRowKey());
                        conflictsByRow.computeIfAbsent(rowIdx, k -> new ArrayList<>()).add(sc);
                    } catch (NumberFormatException ignored) {}
                }
                for (Map.Entry<Integer, List<StudentScheduleConflictDto>> entry : conflictsByRow.entrySet()) {
                    List<StudentScheduleConflictDto> list = entry.getValue();
                    StudentScheduleConflictDto first = list.get(0);
                    String label = first.getStudentName() != null && !first.getStudentName().isBlank()
                            ? first.getStudentName()
                            : (first.getEmail() != null ? first.getEmail() : "Sinh viên");
                    String suffix = list.size() > 1 ? " (và " + (list.size() - 1) + " sinh viên khác)" : "";
                    rowErrMap.computeIfAbsent(entry.getKey(), k -> new ArrayList<>())
                            .add(label + ": " + first.getMessage() + suffix);
                }
            }
        }

        List<BulkClassValidationException.RowError> rowErrors = rowErrMap.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> new BulkClassValidationException.RowError(e.getKey(), String.join("; ", e.getValue())))
                .collect(Collectors.toList());

        if (!rowErrors.isEmpty()) {
            throw new BulkClassValidationException(
                    "Có " + rowErrors.size() + " lớp học chưa hợp lệ, vui lòng kiểm tra lại.",
                    rowErrors
            );
        }

        // Cache cục bộ trong transaction để giảm truy vấn trùng lặp
        Map<Long, Long> subjectCodeSeqMap = new HashMap<>();
        Map<String, ClassGroup> classGroupCache = new HashMap<>();
        Map<String, User> bulkStudentCache = new HashMap<>();
        String encodedDefaultStudentPassword = totalStudentsCount > 0 ? passwordEncoder.encode("1111") : null;

        List<Course> createdCourses = new ArrayList<>();
        int totalLessons = 0;
        int totalStudentsEnrolled = 0;
        int totalAccountsCreated = 0;

        for (int i = 0; i < items.size(); i++) {
            BulkClassItemDto item = items.get(i);
            try {
                Subject subject = subjectMap.get(item.getSubjectId());
                User lecturer = lecturerMap.get(item.getLecturerId());
                String courseCode = (item.getCode() != null && !item.getCode().isBlank()) ? item.getCode().trim() : null;
                if (courseCode == null) {
                    long seq = subjectCodeSeqMap.computeIfAbsent(
                            subject.getId(),
                            id -> courseRepository.countBySubjectId(id) + 1
                    );
                    courseCode = String.format("%s-%02d", subject.getCode(), seq);
                    while (courseRepository.existsByCode(courseCode)) {
                        seq++;
                        courseCode = String.format("%s-%02d", subject.getCode(), seq);
                    }
                    subjectCodeSeqMap.put(subject.getId(), seq + 1);
                }

                Course course = new Course(subject, item.getName().trim(), courseCode, semester, lecturer, item.getTotalSessions());
                course.setTotalPeriods(item.getTotalPeriods());
                course = courseRepository.save(course);
                courseLessonService.createLessonsForCourse(course, item.getLessons());

                createdCourses.add(course);
                totalLessons += item.getLessons().size();

                if (item.getStudents() != null && !item.getStudents().isEmpty()) {
                    int[] counts = enrollStudentsForBulkCourse(
                            course, item.getStudents(), encodedDefaultStudentPassword, classGroupCache, bulkStudentCache
                    );
                    totalAccountsCreated += counts[0];
                    totalStudentsEnrolled += counts[1];
                }
            } catch (IllegalArgumentException | ResourceNotFoundException | DataIntegrityViolationException ex) {
                throw new BulkClassValidationException(
                        "Lỗi ở lớp thứ " + (i + 1) + " (" + item.getName() + "): " + ex.getMessage(),
                        List.of(new BulkClassValidationException.RowError(i, ex.getMessage()))
                );
            }
        }

        return new BulkCreateResult(createdCourses, totalLessons, totalStudentsEnrolled, totalAccountsCreated);
    }

    /**
     * Ghi danh danh sách sinh viên cho một lớp học phần trong luồng bulk import.
     * Chỉ tra cứu theo email chuẩn hóa hoặc studentCode (không tra cứu theo ID số để tránh ghi đè tài khoản Admin/Lecturer),
     * từ chối nếu tài khoản trùng không mang vai trò STUDENT, và dùng chung password hash đã mã hóa một lần cho tài khoản mới.
     */
    private int[] enrollStudentsForBulkCourse(
            Course course,
            List<StudentImportDto> dtos,
            String encodedDefaultPassword,
            Map<String, ClassGroup> classGroupCache,
            Map<String, User> bulkStudentCache
    ) {
        int importedCount = 0;
        int enrolledCount = 0;
        Set<Long> enrolledStudentIdsInCourse = new HashSet<>();

        for (StudentImportDto dto : dtos) {
            if (dto == null || dto.getEmail() == null || dto.getEmail().isBlank()) {
                throw new IllegalArgumentException("Email sinh viên không được để trống!");
            }
            String emailTrimmed = dto.getEmail().trim();
            String emailKey = emailTrimmed.toLowerCase(Locale.ROOT);
            if (!isValidEmail(emailTrimmed)) {
                throw new IllegalArgumentException("Email sinh viên không hợp lệ: " + emailTrimmed);
            }

            String sid = (dto.getStudentId() != null && !dto.getStudentId().isBlank()) ? dto.getStudentId().trim() : null;
            User student = bulkStudentCache.get(emailKey);
            if (student == null) {
                student = userRepository.findByEmail(emailTrimmed)
                        .or(() -> userRepository.findByEmail(emailKey))
                        .orElse(null);
            }
            if (student == null && sid != null) {
                student = userRepository.findByStudentCode(sid).orElse(null);
            }

            if (student != null) {
                if (student.getRole() != Role.STUDENT) {
                    throw new IllegalArgumentException(
                            "Email hoặc mã sinh viên thuộc về tài khoản " + student.getRole() + ", không thể ghi danh làm sinh viên: " + emailTrimmed);
                }
                // Chỉ bổ sung thông tin còn trống trên hồ sơ sinh viên có sẵn, không ghi đè dữ liệu hiện tại
                boolean updated = false;
                if ((student.getStudentCode() == null || student.getStudentCode().isBlank()) && sid != null) {
                    student.setStudentCode(sid);
                    updated = true;
                }
                if ((student.getPhone() == null || student.getPhone().isBlank()) && dto.getPhone() != null && !dto.getPhone().isBlank()) {
                    student.setPhone(dto.getPhone().trim());
                    updated = true;
                }
                LocalDate parsedDob = parseDob(dto.getDob());
                if (student.getDob() == null && parsedDob != null) {
                    student.setDob(parsedDob);
                    updated = true;
                }
                if (student.getClassGroup() == null && dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                    ClassGroup nominal = resolveNominalClassCached(dto.getClassGroupName().trim(), classGroupCache);
                    student.setClassGroup(nominal);
                    updated = true;
                }
                if (updated) {
                    student = userRepository.save(student);
                }
            } else {
                student = new User(
                        dto.getName() != null && !dto.getName().isBlank() ? dto.getName().trim() : emailTrimmed,
                        emailTrimmed,
                        encodedDefaultPassword,
                        Role.STUDENT,
                        dto.getGender() != null && !dto.getGender().isBlank() ? dto.getGender().trim() : "Nam"
                );
                if (sid != null) {
                    student.setStudentCode(sid);
                }
                if (dto.getPhone() != null && !dto.getPhone().isBlank()) {
                    student.setPhone(dto.getPhone().trim());
                }
                student.setDob(parseDob(dto.getDob()));
                student.setStatus(true);
                if (dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                    student.setClassGroup(resolveNominalClassCached(dto.getClassGroupName().trim(), classGroupCache));
                }
                student = userRepository.save(student);
                importedCount++;
            }

            bulkStudentCache.put(student.getEmail().trim().toLowerCase(Locale.ROOT), student);

            if (enrolledStudentIdsInCourse.add(student.getId())
                    && !studentEnrollmentRepository.existsByCourseIdAndStudentId(course.getId(), student.getId())) {
                studentEnrollmentRepository.save(new StudentEnrollment(course, student));
                enrolledCount++;
            }
        }

        return new int[]{importedCount, enrolledCount};
    }

    private ClassGroup resolveNominalClassCached(String groupName, Map<String, ClassGroup> cache) {
        return cache.computeIfAbsent(groupName, name ->
                classGroupRepository.findByName(name).orElseGet(() -> classGroupRepository.save(new ClassGroup(name))));
    }

    /**
     * Lấy danh sách sinh viên đã ghi danh trong một lớp học phần kèm theo thống kê chuyên cần và trạng thái cấm thi.
     * Chuyển đổi courseId sang kiểu Long; truy vấn danh sách ghi danh StudentEnrollment và tổng số phiên điểm danh đã mở;
     * với mỗi sinh viên, đếm số buổi điểm danh hợp lệ qua attendanceRecordRepository rồi đóng gói toàn bộ thông tin cá nhân,
     * lớp danh nghĩa, trạng thái cấm thi và số buổi có mặt/tổng số buổi vào danh sách các Map để trả về cho tầng giao diện.
     *
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getStudentsInClassGroup(String courseId) {
        // ID kiểu Long của lớp học phần được chuyển đổi từ chuỗi courseId
        Long cid = parseLong(courseId);
        if (cid == null) return Collections.emptyList();

        // Danh sách các bản ghi ghi danh sinh viên thuộc lớp học phần đang truy vấn
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByCourseId(cid);
        // Tổng số phiên điểm danh đã được mở của lớp học phần này
        long totalSessions = classSessionRepository.findByCourseIdOrderByStartedAtDesc(cid).size();

        return enrollments.stream().map(e -> {
            // Thực thể người dùng (sinh viên) lấy ra từ bản ghi ghi danh hiện tại
            User s = e.getStudent();
            // Số buổi điểm danh đã xác thực thành công của sinh viên trong lớp học phần
            long attendedCount = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(s.getId(), cid);
            // Bản đồ chứa dữ liệu chi tiết của từng sinh viên kèm thông tin chuyên cần để trả về API
            Map<String, Object> map = new HashMap<>();
            map.put("id", s.getId());
            map.put("studentId", s.getStudentCode());
            map.put("studentCode", s.getStudentCode());
            map.put("userId", s.getId());
            map.put("name", s.getName());
            map.put("email", s.getEmail());
            map.put("gender", s.getGender() != null ? s.getGender() : "Nam");
            map.put("classGroupName", s.getClassGroup() != null ? s.getClassGroup().getName() : "");
            map.put("classGroupId", s.getClassGroup() != null ? s.getClassGroup().getId() : null);
            map.put("enrolledAt", e.getEnrolledAt());
            map.put("examBanned", e.getExamBanned());
            map.put("attendedCount", attendedCount);
            map.put("totalSessions", totalSessions);
            return map;
        }).collect(Collectors.toList());
    }

    /**
     * Phương thức nạp chồng cập nhật thông tin sinh viên trong lớp học phần với quyền mặc định không phải quản trị viên (isAdmin = false).
     * Chuyển tiếp lời gọi sang phương thức updateStudentInClassGroup đầy đủ tham số để áp dụng kiểm tra khóa học kỳ đối với giảng viên.
     *
     * @author baodang96
     */
    @Transactional
    public Map<String, Object> updateStudentInClassGroup(String courseId, String studentId, String name, String email, String gender, Boolean examBanned, String classGroupId) {
        return updateStudentInClassGroup(courseId, studentId, name, email, gender, examBanned, classGroupId, false);
    }

    /**
     * Cập nhật thông tin cá nhân, lớp danh nghĩa và trạng thái cấm thi của một sinh viên trong phạm vi lớp học phần.
     * Kiểm tra nếu lớp học phần đã kết thúc học kỳ và người thao tác không phải Admin thì chặn quyền chỉnh sửa (ném AccessDeniedException);
     * tiếp theo tìm sinh viên, kiểm tra trùng email nếu thay đổi, cập nhật tên, email, giới tính, lớp danh nghĩa vào bảng User;
     * sau đó tìm bản ghi StudentEnrollment tương ứng để cập nhật cờ cấm thi (examBanned) nếu có, rồi trả về Map thông tin sau cập nhật.
     *
     * @author baodang96
     */
    @Transactional
    public Map<String, Object> updateStudentInClassGroup(String courseId, String studentId, String name, String email, String gender, Boolean examBanned, String classGroupId, boolean isAdmin) {
        // ID kiểu Long của lớp học phần được phân tích từ chuỗi courseId
        Long cid = parseLong(courseId);
        // Thực thể lớp học phần tìm trong cơ sở dữ liệu để kiểm tra trạng thái hoạt động của học kỳ
        Course course = cid != null ? courseRepository.findById(cid).orElse(null) : null;
        if (course != null && !course.calculateIsActive() && !isAdmin) {
            throw new org.springframework.security.access.AccessDeniedException("Học kỳ của lớp học phần này đã kết thúc, giảng viên không được phép thay đổi trạng thái cấm thi hay chỉnh sửa thông tin!");
        }

        // Thực thể sinh viên cần cập nhật được tra cứu theo định danh studentId
        User student = getUserById(studentId);

        if (name != null && !name.isBlank()) {
            student.setName(name);
        }
        if (email != null && !email.isBlank()) {
            if (!email.equals(student.getEmail()) && userRepository.existsByEmail(email)) {
                throw new IllegalArgumentException("Email already in use: " + email);
            }
            student.setEmail(email);
        }
        if (gender != null && !gender.isBlank()) {
            student.setGender(gender);
        }
        if (classGroupId != null) {
            if (classGroupId.isBlank()) {
                student.setClassGroup(null);
            } else {
                // ID kiểu Long của lớp danh nghĩa mới được chuyển đổi từ chuỗi classGroupId
                Long nomId = parseLong(classGroupId);
                // Thực thể lớp danh nghĩa tìm được trong cơ sở dữ liệu để gán lại cho sinh viên
                ClassGroup nominalClass = nomId != null ? classGroupRepository.findById(nomId).orElse(null) : null;
                student.setClassGroup(nominalClass);
            }
        }
        userRepository.save(student);

        if (cid != null) {
            // Bản ghi ghi danh của sinh viên trong lớp học phần dùng để cập nhật trạng thái cấm thi
            StudentEnrollment enrollment = studentEnrollmentRepository
                    .findByCourseIdAndStudentId(cid, student.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Student is not enrolled in course: " + courseId));

            if (examBanned != null) {
                enrollment.setExamBanned(examBanned);
                studentEnrollmentRepository.save(enrollment);
            }
        }

        // Bản đồ chứa dữ liệu sinh viên sau khi cập nhật cùng thông báo thành công trả về cho client
        Map<String, Object> result = new HashMap<>();
        result.put("id", student.getId());
        result.put("studentId", student.getStudentCode());
        result.put("studentCode", student.getStudentCode());
        result.put("name", student.getName());
        result.put("email", student.getEmail());
        result.put("gender", student.getGender());
        result.put("classGroupName", student.getClassGroup() != null ? student.getClassGroup().getName() : "");
        result.put("classGroupId", student.getClassGroup() != null ? student.getClassGroup().getId() : null);
        result.put("examBanned", examBanned != null ? examBanned : false);
        result.put("message", "Cập nhật thông tin sinh viên thành công!");
        return result;
    }

    /**
     * Xóa (hủy ghi danh) một sinh viên ra khỏi lớp học phần cụ thể.
     * Kiểm tra lớp học phần có còn đang hoạt động hay không (nếu đã kết thúc thì ném IllegalArgumentException);
     * truy vấn sinh viên theo studentId, xác nhận sinh viên có tồn tại trong danh sách ghi danh của lớp học phần
     * (nếu không có thì ném ResourceNotFoundException), sau đó xóa bản ghi khỏi bảng StudentEnrollment.
     *
     * @author baodang96
     */
    @Transactional
    public void removeStudentFromClassGroup(String courseId, String studentId) {
        // ID kiểu Long của lớp học phần chuyển đổi từ chuỗi courseId
        Long cid = parseLong(courseId);
        // Thực thể lớp học phần truy vấn từ cơ sở dữ liệu để kiểm tra hiệu lực thời gian học phần
        Course course = cid != null ? courseRepository.findById(cid).orElse(null) : null;
        if (course != null && !course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể xóa sinh viên!");
        }

        // Thực thể sinh viên cần xóa khỏi lớp học phần được tìm theo định danh studentId
        User student = getUserById(studentId);

        if (cid == null || !studentEnrollmentRepository.existsByCourseIdAndStudentId(cid, student.getId())) {
            throw new ResourceNotFoundException("Student not found in this course!");
        }
        studentEnrollmentRepository.deleteByCourseIdAndStudentId(cid, student.getId());
    }

    /**
     * Phương thức nạp chồng cho phép người dùng tự cập nhật hồ sơ cá nhân mà không xóa ngày sinh mặc định (clearDob = false).
     * Chuyển tiếp lời gọi sang phương thức updateUserProfile đầy đủ tham số.
     *
     * @author baodang96
     */
    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob, String classGroupId) {
        return updateUserProfile(userId, name, gender, phone, dob, false, classGroupId);
    }

    /**
     * Cập nhật thông tin hồ sơ cá nhân của người dùng (họ tên, giới tính, số điện thoại, ngày sinh, lớp danh nghĩa).
     * Truy vấn người dùng theo userId; chuẩn hóa khoảng trắng và cập nhật tên, giới tính, số điện thoại (cho phép đặt null nếu chuỗi rỗng),
     * cập nhật ngày sinh mới hoặc xóa ngày sinh nếu cờ clearDob bật, cập nhật hoặc gỡ lớp danh nghĩa theo classGroupId,
     * cuối cùng lưu vào cơ sở dữ liệu và trả về đối tượng User đã cập nhật.
     *
     * @author baodang96
     */
    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob, boolean clearDob, String classGroupId) {
        return updateUserProfile(userId, name, gender, phone, dob, clearDob, classGroupId, null);
    }

    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob, boolean clearDob, String classGroupId, String departmentId) {
        // Thực thể người dùng cần cập nhật hồ sơ cá nhân được truy vấn theo userId
        User user = getUserById(userId);
        if (name != null && !name.isBlank()) {
            String trimmedName = name.trim();
            if (trimmedName.length() < 2) {
                throw new IllegalArgumentException("Họ và tên phải từ 2 đến 100 ký tự!");
            }
            if (trimmedName.length() > 100) {
                throw new IllegalArgumentException("Họ và tên không được vượt quá 100 ký tự!");
            }
            user.setName(trimmedName);
        }
        if (gender != null && !gender.isBlank()) {
            user.setGender(gender.trim());
        }
        if (phone != null) {
            String trimmedPhone = phone.trim();
            if (trimmedPhone.isEmpty()) {
                user.setPhone(null);
            } else {
                if (!PHONE_PATTERN.matcher(trimmedPhone).matches()) {
                    throw new IllegalArgumentException("Số điện thoại không hợp lệ (phải gồm đúng 10 chữ số)!");
                }
                user.setPhone(trimmedPhone);
            }
        }
        if (dob != null) {
            user.setDob(dob);
        } else if (clearDob) {
            user.setDob(null);
        }
        if (classGroupId != null) {
            if (classGroupId.isBlank()) {
                user.setClassGroup(null);
            } else {
                // ID kiểu Long của lớp danh nghĩa chuyển đổi từ chuỗi classGroupId
                Long cid = parseLong(classGroupId);
                // Thực thể lớp danh nghĩa truy vấn từ cơ sở dữ liệu để gán cho hồ sơ người dùng
                ClassGroup nominalClass = cid != null ? classGroupRepository.findById(cid).orElse(null) : null;
                user.setClassGroup(nominalClass);
            }
        }
        if (departmentId != null) {
            if (departmentId.isBlank()) {
                user.setDepartment(null);
            } else {
                Long did = parseLong(departmentId);
                Department dept = did != null ? departmentRepository.findById(did).orElse(null) : null;
                user.setDepartment(dept);
            }
        }
        return userRepository.save(user);
    }

    /**
     * Kiểm tra trước trùng lịch dạy của giảng viên cho danh sách các lớp (trên giao diện tạo lớp / nhập hàng loạt).
     */
    @Transactional(readOnly = true)
    public Map<String, Object> checkLecturerScheduleConflicts(LecturerConflictCheckRequest request) {
        List<LecturerClassCheckItem> items = request != null && request.getClasses() != null
                ? request.getClasses()
                : Collections.emptyList();
        if (items.isEmpty()) {
            return Map.of("hasConflicts", false, "conflicts", Collections.emptyList());
        }

        Set<Long> lecturerIds = items.stream()
                .filter(Objects::nonNull)
                .map(LecturerClassCheckItem::getLecturerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, String> lecturerNames = new HashMap<>();
        if (!lecturerIds.isEmpty()) {
            userRepository.findAllById(lecturerIds).forEach(u -> lecturerNames.put(u.getId(), u.getName()));
        }

        List<LecturerConflictDto> conflicts =
                courseLessonService.checkLecturerConflictsForBatch(items, lecturerNames, true);
        Map<String, Object> res = new HashMap<>();
        res.put("hasConflicts", !conflicts.isEmpty());
        res.put("conflicts", conflicts);
        return res;
    }

    /**
     * Kiểm tra trước trùng lịch học của sinh viên với các lớp đã đăng ký trong hệ thống hoặc chéo giữa các lớp đang nhập.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> checkStudentScheduleConflicts(StudentScheduleConflictCheckRequest request) {
        List<StudentScheduleConflictDto> conflicts = detectStudentScheduleConflicts(request);
        Map<String, Object> res = new HashMap<>();
        res.put("hasConflicts", !conflicts.isEmpty());
        res.put("conflicts", conflicts);
        return res;
    }

    private record ValidLessonSlot(LocalDate date, int startPeriod, int endPeriod) {}

    private record ResolvedStudentEntry(
            int index,
            StudentImportDto dto,
            User user,
            String emailLower,
            String codeLower
    ) {}

    private static class ResolvedClassCheckItem {
        String rowKey;
        Long excludeCourseId;
        String className;
        String subjectName;
        List<ValidLessonSlot> validLessons = new ArrayList<>();
        Map<LocalDate, List<ValidLessonSlot>> lessonsByDate = new HashMap<>();
        List<ResolvedStudentEntry> students = new ArrayList<>();
    }

    private List<StudentScheduleConflictDto> detectStudentScheduleConflicts(StudentScheduleConflictCheckRequest request) {
        if (request == null) {
            return Collections.emptyList();
        }

        List<StudentClassCheckItem> rawItems = new ArrayList<>();
        Long singleExcludeCourseId = null;

        if (request.getCourseId() != null) {
            Course course = courseRepository.findById(request.getCourseId())
                    .orElseThrow(() -> new ResourceNotFoundException("Course section not found: " + request.getCourseId()));
            singleExcludeCourseId = course.getId();
            List<CourseLesson> courseLessons = courseLessonService.getLessonEntitiesForCourse(course.getId());
            List<CourseLessonDto> lessonDtos = courseLessons.stream().map(l -> {
                CourseLessonDto dto = new CourseLessonDto();
                dto.setLessonDate(l.getLessonDate());
                dto.setStartPeriod(l.getStartPeriod());
                dto.setNumPeriods(l.getNumPeriods());
                dto.setEndPeriod(l.getEndPeriod());
                return dto;
            }).collect(Collectors.toList());

            StudentClassCheckItem singleItem = new StudentClassCheckItem();
            singleItem.setRowKey("course-" + course.getId());
            singleItem.setClassName(course.getName());
            singleItem.setSubjectName(course.getSubject() != null && course.getSubject().getName() != null
                    ? course.getSubject().getName()
                    : course.getName());
            singleItem.setLessons(lessonDtos);
            singleItem.setStudents(request.getStudents() != null ? request.getStudents() : Collections.emptyList());
            rawItems.add(singleItem);
        } else if (request.getClasses() != null) {
            rawItems.addAll(request.getClasses());
        }

        if (rawItems.isEmpty()) {
            return Collections.emptyList();
        }

        Set<String> lowerEmails = new HashSet<>();
        Set<String> studentCodes = new HashSet<>();
        Set<LocalDate> allTargetDates = new HashSet<>();

        for (StudentClassCheckItem raw : rawItems) {
            if (raw == null) continue;
            if (raw.getLessons() != null) {
                for (CourseLessonDto l : raw.getLessons()) {
                    if (l != null && l.getLessonDate() != null) {
                        allTargetDates.add(l.getLessonDate());
                    }
                }
            }
            if (raw.getStudents() != null) {
                for (StudentImportDto st : raw.getStudents()) {
                    if (st == null) continue;
                    if (st.getEmail() != null && !st.getEmail().isBlank()) {
                        lowerEmails.add(st.getEmail().trim().toLowerCase(Locale.ROOT));
                    }
                    if (st.getStudentId() != null && !st.getStudentId().isBlank()) {
                        studentCodes.add(st.getStudentId().trim());
                    }
                }
            }
        }

        Map<String, User> userByLowerEmail = new HashMap<>();
        if (!lowerEmails.isEmpty()) {
            for (User u : userRepository.findByLowerEmailIn(lowerEmails)) {
                if (u.getRole() == Role.STUDENT && u.getEmail() != null) {
                    userByLowerEmail.put(u.getEmail().trim().toLowerCase(Locale.ROOT), u);
                }
            }
        }

        Map<String, User> userByLowerCode = new HashMap<>();
        if (!studentCodes.isEmpty()) {
            for (User u : userRepository.findByStudentCodeIn(studentCodes)) {
                if (u.getRole() == Role.STUDENT && u.getStudentCode() != null) {
                    userByLowerCode.put(u.getStudentCode().trim().toLowerCase(Locale.ROOT), u);
                }
            }
        }

        List<ResolvedClassCheckItem> resolvedItems = new ArrayList<>();
        Set<Long> resolvedStudentUserIds = new HashSet<>();

        for (int i = 0; i < rawItems.size(); i++) {
            StudentClassCheckItem raw = rawItems.get(i);
            if (raw == null) continue;

            ResolvedClassCheckItem item = new ResolvedClassCheckItem();
            item.rowKey = raw.getRowKey() != null ? raw.getRowKey() : String.valueOf(i);
            item.excludeCourseId = singleExcludeCourseId;
            item.className = raw.getClassName() != null ? raw.getClassName().trim() : "";
            item.subjectName = raw.getSubjectName() != null ? raw.getSubjectName().trim() : item.className;

            if (raw.getLessons() != null) {
                for (CourseLessonDto l : raw.getLessons()) {
                    if (l == null || l.getLessonDate() == null || l.getStartPeriod() == null || l.getNumPeriods() == null) {
                        continue;
                    }
                    int start = l.getStartPeriod();
                    int num = l.getNumPeriods();
                    if (start < 1 || start > 16 || num < 1) continue;
                    int end = l.getEndPeriod() != null ? l.getEndPeriod() : (start + num - 1);
                    if (end > 16) continue;
                    ValidLessonSlot slot = new ValidLessonSlot(l.getLessonDate(), start, end);
                    item.validLessons.add(slot);
                    item.lessonsByDate.computeIfAbsent(l.getLessonDate(), k -> new ArrayList<>()).add(slot);
                }
            }

            if (raw.getStudents() != null) {
                for (int sIdx = 0; sIdx < raw.getStudents().size(); sIdx++) {
                    StudentImportDto st = raw.getStudents().get(sIdx);
                    if (st == null) continue;
                    String emailLower = st.getEmail() != null ? st.getEmail().trim().toLowerCase(Locale.ROOT) : "";
                    String codeLower = st.getStudentId() != null ? st.getStudentId().trim().toLowerCase(Locale.ROOT) : "";
                    User matched = !emailLower.isEmpty() ? userByLowerEmail.get(emailLower) : null;
                    if (matched == null && !codeLower.isEmpty()) {
                        matched = userByLowerCode.get(codeLower);
                    }
                    if (matched != null) {
                        resolvedStudentUserIds.add(matched.getId());
                    }
                    item.students.add(new ResolvedStudentEntry(sIdx, st, matched, emailLower, codeLower));
                }
            }

            resolvedItems.add(item);
        }

        Map<Long, List<Course>> enrolledCoursesByStudent = new HashMap<>();
        Map<Long, Map<LocalDate, List<CourseLesson>>> enrolledLessonsByCourseAndDate = new HashMap<>();

        if (!resolvedStudentUserIds.isEmpty() && !allTargetDates.isEmpty()) {
            List<StudentEnrollment> activeEnrollments =
                    studentEnrollmentRepository.findActiveByStudentIdIn(resolvedStudentUserIds);
            Set<Long> enrolledCourseIds = new HashSet<>();
            Map<Long, Set<Long>> seenCoursesPerStudent = new HashMap<>();

            for (StudentEnrollment e : activeEnrollments) {
                if (e.getStudent() == null || e.getCourse() == null) continue;
                Long stuId = e.getStudent().getId();
                Long cid = e.getCourse().getId();
                if (seenCoursesPerStudent.computeIfAbsent(stuId, k -> new HashSet<>()).add(cid)) {
                    enrolledCoursesByStudent.computeIfAbsent(stuId, k -> new ArrayList<>()).add(e.getCourse());
                    enrolledCourseIds.add(cid);
                }
            }

            if (!enrolledCourseIds.isEmpty()) {
                List<CourseLesson> dbLessons =
                        courseLessonService.findLessonsByCourseIdsAndDates(enrolledCourseIds, allTargetDates);
                for (CourseLesson l : dbLessons) {
                    if (l.getCourse() == null) continue;
                    enrolledLessonsByCourseAndDate
                            .computeIfAbsent(l.getCourse().getId(), k -> new HashMap<>())
                            .computeIfAbsent(l.getLessonDate(), k -> new ArrayList<>())
                            .add(l);
                }
            }
        }

        List<StudentScheduleConflictDto> conflicts = new ArrayList<>();

        for (int i = 0; i < resolvedItems.size(); i++) {
            ResolvedClassCheckItem item = resolvedItems.get(i);
            if (item.validLessons.isEmpty() || item.students.isEmpty()) continue;

            for (ResolvedStudentEntry entry : item.students) {
                Set<String> conflictingSubjects = new LinkedHashSet<>();
                List<StudentScheduleConflictDetailDto> details = new ArrayList<>();

                // 1. Trùng với các lớp đang theo học trong DB
                if (entry.user() != null) {
                    List<Course> enrolledCourses =
                            enrolledCoursesByStudent.getOrDefault(entry.user().getId(), Collections.emptyList());
                    for (Course otherCourse : enrolledCourses) {
                        if (item.excludeCourseId != null && Objects.equals(otherCourse.getId(), item.excludeCourseId)) {
                            continue;
                        }
                        Map<LocalDate, List<CourseLesson>> otherByDate =
                                enrolledLessonsByCourseAndDate.getOrDefault(otherCourse.getId(), Collections.emptyMap());
                        if (otherByDate.isEmpty()) continue;

                        String subjectLabel = (otherCourse.getSubject() != null && otherCourse.getSubject().getName() != null
                                && !otherCourse.getSubject().getName().isBlank())
                                ? otherCourse.getSubject().getName().trim()
                                : otherCourse.getName();

                        for (ValidLessonSlot targetSlot : item.validLessons) {
                            List<CourseLesson> dayLessons = otherByDate.getOrDefault(targetSlot.date(), Collections.emptyList());
                            for (CourseLesson otherLesson : dayLessons) {
                                if (courseLessonService.doPeriodsOverlap(
                                        targetSlot.startPeriod(), targetSlot.endPeriod(),
                                        otherLesson.getStartPeriod(), otherLesson.getEndPeriod())) {
                                    conflictingSubjects.add(subjectLabel);
                                    StudentScheduleConflictDetailDto d = new StudentScheduleConflictDetailDto();
                                    d.setLessonDate(targetSlot.date());
                                    d.setTargetStartPeriod(targetSlot.startPeriod());
                                    d.setTargetEndPeriod(targetSlot.endPeriod());
                                    d.setConflictStartPeriod(otherLesson.getStartPeriod());
                                    d.setConflictEndPeriod(otherLesson.getEndPeriod());
                                    d.setConflictCourseName(otherCourse.getName());
                                    d.setConflictSubjectName(subjectLabel);
                                    d.setSource("DB");
                                    details.add(d);
                                }
                            }
                        }
                    }
                }

                // 2. Trùng chéo với các lớp khác trong cùng lô import
                if (resolvedItems.size() > 1) {
                    for (int j = 0; j < resolvedItems.size(); j++) {
                        if (j == i) continue;
                        ResolvedClassCheckItem peerItem = resolvedItems.get(j);
                        if (peerItem.validLessons.isEmpty() || peerItem.students.isEmpty()) continue;

                        boolean studentInPeer = peerItem.students.stream().anyMatch(otherEntry ->
                                (entry.user() != null && otherEntry.user() != null
                                        && Objects.equals(entry.user().getId(), otherEntry.user().getId()))
                                || (!entry.emailLower().isEmpty() && entry.emailLower().equals(otherEntry.emailLower()))
                                || (!entry.codeLower().isEmpty() && entry.codeLower().equals(otherEntry.codeLower()))
                        );
                        if (!studentInPeer) continue;

                        String peerSubjectLabel = !peerItem.subjectName.isBlank()
                                ? peerItem.subjectName
                                : (!peerItem.className.isBlank() ? peerItem.className : ("Lớp #" + (j + 1)));

                        for (ValidLessonSlot targetSlot : item.validLessons) {
                            List<ValidLessonSlot> peerDaySlots =
                                    peerItem.lessonsByDate.getOrDefault(targetSlot.date(), Collections.emptyList());
                            for (ValidLessonSlot peerSlot : peerDaySlots) {
                                if (courseLessonService.doPeriodsOverlap(
                                        targetSlot.startPeriod(), targetSlot.endPeriod(),
                                        peerSlot.startPeriod(), peerSlot.endPeriod())) {
                                    conflictingSubjects.add(peerSubjectLabel);
                                    StudentScheduleConflictDetailDto d = new StudentScheduleConflictDetailDto();
                                    d.setLessonDate(targetSlot.date());
                                    d.setTargetStartPeriod(targetSlot.startPeriod());
                                    d.setTargetEndPeriod(targetSlot.endPeriod());
                                    d.setConflictStartPeriod(peerSlot.startPeriod());
                                    d.setConflictEndPeriod(peerSlot.endPeriod());
                                    d.setConflictCourseName(peerItem.className);
                                    d.setConflictSubjectName(peerSubjectLabel);
                                    d.setSource("BATCH");
                                    details.add(d);
                                }
                            }
                        }
                    }
                }

                if (!conflictingSubjects.isEmpty()) {
                    StudentScheduleConflictDto dto = new StudentScheduleConflictDto();
                    dto.setRowKey(item.rowKey);
                    dto.setStudentIndex(entry.index());
                    String resolvedSid = (entry.dto().getStudentId() != null && !entry.dto().getStudentId().isBlank())
                            ? entry.dto().getStudentId().trim()
                            : (entry.user() != null ? entry.user().getStudentCode() : "");
                    String resolvedName = (entry.dto().getName() != null && !entry.dto().getName().isBlank())
                            ? entry.dto().getName().trim()
                            : (entry.user() != null ? entry.user().getName() : "");
                    String resolvedEmail = (entry.dto().getEmail() != null && !entry.dto().getEmail().isBlank())
                            ? entry.dto().getEmail().trim()
                            : (entry.user() != null ? entry.user().getEmail() : "");
                    dto.setStudentId(resolvedSid);
                    dto.setStudentName(resolvedName);
                    dto.setEmail(resolvedEmail);
                    dto.setConflictingSubjects(new ArrayList<>(conflictingSubjects));
                    dto.setMessage("Sinh viên này bị trùng lịch học với môn " + String.join(", ", conflictingSubjects));
                    dto.setDetails(details);
                    conflicts.add(dto);
                }
            }
        }

        return conflicts;
    }
}
