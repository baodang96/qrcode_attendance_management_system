package com.example.attendance.controller;

import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.service.UserService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class UserController {

    private final UserService userService;
    private final ClassGroupRepository classGroupRepository;
    private final CourseRepository courseRepository;
    private final DepartmentRepository departmentRepository;
    private final SubjectRepository subjectRepository;
    private final SemesterRepository semesterRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;

    public UserController(UserService userService,
                          ClassGroupRepository classGroupRepository,
                          CourseRepository courseRepository,
                          DepartmentRepository departmentRepository,
                          SubjectRepository subjectRepository,
                          SemesterRepository semesterRepository,
                          StudentEnrollmentRepository studentEnrollmentRepository) {
        this.userService = userService;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
        this.departmentRepository = departmentRepository;
        this.subjectRepository = subjectRepository;
        this.semesterRepository = semesterRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
    }

    @GetMapping("/users/me")
    public ResponseEntity<Map<String, Object>> getCurrentUser(Authentication authentication) {
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(toUserMap(user));
    }

    @PutMapping("/users/me")
    public ResponseEntity<Map<String, Object>> updateCurrentUser(
            Authentication authentication,
            @RequestBody Map<String, Object> body) {
        String userId = authentication.getName();
        User currentUser = userService.getUserById(userId);

        String name = getString(body, "name");
        String gender = getString(body, "gender");
        String phone = getString(body, "phone");
        String dobStr = getString(body, "dob");
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;
        boolean clearDob = body.containsKey("dob") && (dobStr == null || dobStr.isBlank());

        // Không cho phép sinh viên và giảng viên thay đổi lớp danh nghĩa, chỉ có quản trị viên được thay đổi
        String classGroupId = null;
        if (currentUser.getRole() == Role.ADMIN && body.containsKey("classGroupId")) {
            classGroupId = getString(body, "classGroupId");
        }

        User updated = userService.updateUserProfile(userId, name, gender, phone, dob, clearDob, classGroupId);
        return ResponseEntity.ok(toUserMap(updated));
    }

    @GetMapping("/admin/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        List<Map<String, Object>> users = userService.getAllUsers().stream()
                .map(this::toUserMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    @PostMapping("/admin/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody Map<String, Object> body) {
        String name = getString(body, "name");
        String email = getString(body, "email");
        String password = getString(body, "password");
        String roleStr = getString(body, "role");
        String gender = getString(body, "gender");
        String phone = getString(body, "phone");
        String dobStr = getString(body, "dob");
        String classGroupId = getString(body, "classGroupId");
        String studentCode = getString(body, "studentCode");
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;

        Role role = Role.STUDENT;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        User created = userService.createUser(name, email, password, role, gender, phone, dob, classGroupId, studentCode);
        return ResponseEntity.ok(toUserMap(created));
    }

    @PutMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateUser(@PathVariable String id, @RequestBody Map<String, Object> body) {
        String name = getString(body, "name");
        String email = getString(body, "email");
        String roleStr = getString(body, "role");
        String gender = getString(body, "gender");
        String phone = getString(body, "phone");
        String dobStr = getString(body, "dob");
        String classGroupId = getString(body, "classGroupId");
        String studentCode = getString(body, "studentCode");
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;
        Boolean status = (Boolean) body.get("status");

        Role role = null;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        User updated = userService.updateUser(id, name, email, role, gender, phone, dob, status, classGroupId, studentCode);
        return ResponseEntity.ok(toUserMap(updated));
    }

    @DeleteMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteUser(@PathVariable String id) {
        User deleted = userService.softDeleteUser(id);
        return ResponseEntity.ok(toUserMap(deleted));
    }

    // ==========================================
    // DEPARTMENTS (KHOA)
    // ==========================================
    @GetMapping("/departments")
    public ResponseEntity<List<Department>> getDepartments() {
        return ResponseEntity.ok(departmentRepository.findAll());
    }

    @PostMapping("/departments")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Department> createDepartment(@RequestBody Map<String, Object> body) {
        String code = getString(body, "code");
        String name = getString(body, "name");
        if (code == null || code.isBlank() || name == null || name.isBlank()) {
            throw new IllegalArgumentException("Mã khoa và tên khoa không được để trống!");
        }
        if (departmentRepository.existsByCode(code.trim().toUpperCase())) {
            throw new IllegalArgumentException("Mã khoa đã tồn tại: " + code);
        }
        Department dept = new Department(code.trim().toUpperCase(), name.trim());
        return ResponseEntity.ok(departmentRepository.save(dept));
    }

    // ==========================================
    // SUBJECTS (MÔN HỌC)
    // ==========================================
    @GetMapping("/subjects")
    public ResponseEntity<List<Map<String, Object>>> getSubjects(@RequestParam(required = false) String departmentId) {
        Long deptId = parseLong(departmentId);
        List<Subject> subjects = (deptId != null)
                ? subjectRepository.findByDepartmentId(deptId)
                : subjectRepository.findAll();

        List<Map<String, Object>> result = subjects.stream().map(s -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", s.getId());
            map.put("code", s.getCode());
            map.put("name", s.getName());
            map.put("credits", s.getCredits());
            map.put("departmentId", s.getDepartment() != null ? s.getDepartment().getId() : null);
            map.put("departmentName", s.getDepartment() != null ? s.getDepartment().getName() : "");
            map.put("departmentCode", s.getDepartment() != null ? s.getDepartment().getCode() : "");
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    @PostMapping("/subjects")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Subject> createSubject(@RequestBody Map<String, Object> body) {
        String code = getString(body, "code");
        String name = getString(body, "name");
        String departmentId = getString(body, "departmentId");
        Object creditsObj = body.get("credits");

        if (code == null || code.isBlank() || name == null || name.isBlank() || departmentId == null || departmentId.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập đầy đủ mã môn, tên môn và chọn khoa!");
        }
        if (subjectRepository.existsByCode(code.trim().toUpperCase())) {
            throw new IllegalArgumentException("Mã môn học đã tồn tại: " + code);
        }

        Long deptId = parseLong(departmentId);
        Department dept = (deptId != null) ? departmentRepository.findById(deptId).orElse(null) : null;
        if (dept == null) {
            throw new IllegalArgumentException("Khoa không tồn tại: " + departmentId);
        }

        int credits = 3;
        if (creditsObj != null) {
            try {
                credits = Integer.parseInt(creditsObj.toString());
            } catch (Exception ignored) {}
        }

        Subject subject = new Subject(code.trim().toUpperCase(), name.trim(), dept, credits);
        return ResponseEntity.ok(subjectRepository.save(subject));
    }

    // ==========================================
    // NOMINAL CLASSES (LỚP DANH NGHĨA)
    // ==========================================
    @GetMapping({"/nominal-classes", "/admin/nominal-classes"})
    public ResponseEntity<List<Map<String, Object>>> getNominalClasses() {
        List<ClassGroup> groups = classGroupRepository.findAll();
        List<Map<String, Object>> result = groups.stream().map(g -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", g.getId());
            map.put("name", g.getName());
            map.put("departmentId", g.getDepartment() != null ? g.getDepartment().getId() : null);
            map.put("departmentName", g.getDepartment() != null ? g.getDepartment().getName() : "");
            return map;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping({"/nominal-classes", "/admin/nominal-classes"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ClassGroup> createNominalClass(@RequestBody Map<String, Object> body) {
        String name = getString(body, "name");
        String departmentId = getString(body, "departmentId");

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Tên lớp danh nghĩa không được để trống!");
        }
        if (classGroupRepository.existsByName(name.trim())) {
            throw new IllegalArgumentException("Lớp danh nghĩa đã tồn tại: " + name);
        }

        Long deptId = parseLong(departmentId);
        Department dept = (deptId != null)
                ? departmentRepository.findById(deptId).orElse(null)
                : null;

        ClassGroup cg = new ClassGroup(name.trim(), dept);
        return ResponseEntity.ok(classGroupRepository.save(cg));
    }

    // ==========================================
    // COURSES & CLASS GROUPS (HỌC PHẦN / LỚP HỌC PHẦN)
    // ==========================================
    @GetMapping({"/class-groups", "/courses"})
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getClassGroups(
            Authentication authentication,
            @RequestParam(required = false, defaultValue = "false") boolean includeFuture) {
        String userId = authentication.getName();
        User user = userService.getUserById(userId);
        java.time.LocalDate today = java.time.LocalDate.now(com.example.attendance.service.CourseLessonService.VN_ZONE);

        if (user.getRole() == Role.STUDENT) {
            List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(user.getId());
            List<Map<String, Object>> result = new ArrayList<>();
            for (StudentEnrollment e : enrollments) {
                Course c = e.getCourse();
                if (!includeFuture && c.getSemester() != null && c.getSemester().getStartDate() != null && c.getSemester().getStartDate().isAfter(today)) {
                    continue; // Không load lớp học phần của học kỳ chưa tới thời gian diễn ra
                }
                Map<String, Object> map = toCourseMap(c);
                map.put("examBanned", e.getExamBanned());
                result.add(map);
            }
            return ResponseEntity.ok(result);
        }

        List<Course> courses;
        switch (user.getRole()) {
            case ADMIN -> courses = courseRepository.findAll();
            case LECTURER -> courses = courseRepository.findByLecturerId(user.getId());
            default -> courses = List.of();
        }

        if (!includeFuture && user.getRole() != Role.ADMIN) {
            courses = courses.stream()
                    .filter(c -> c.getSemester() == null || c.getSemester().getStartDate() == null || !c.getSemester().getStartDate().isAfter(today))
                    .collect(Collectors.toList());
        }

        List<Map<String, Object>> result = courses.stream()
                .map(this::toCourseMap)
                .collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    @GetMapping("/student/dashboard")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getStudentDashboard(Authentication authentication) {
        String userId = authentication.getName();
        User user = userService.getUserById(userId);
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(user.getId());
        List<Map<String, Object>> classDetails = new ArrayList<>();
        for (StudentEnrollment e : enrollments) {
            Course c = e.getCourse();
            Map<String, Object> cMap = toCourseMap(c);
            cMap.put("examBanned", e.getExamBanned());
            Map<String, Object> detail = new HashMap<>();
            detail.put("classGroup", cMap);
            detail.put("course", cMap);
            classDetails.add(detail);
        }
        Map<String, Object> res = new HashMap<>();
        res.put("classDetails", classDetails);
        return ResponseEntity.ok(res);
    }

    @PostMapping({"/admin/class-groups", "/courses"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createClassGroup(@RequestBody Map<String, Object> body) {
        String name = getString(body, "name");
        String subjectId = getString(body, "subjectId");
        if (subjectId == null || subjectId.isBlank()) {
            subjectId = getString(body, "courseId"); // legacy fallback
        }
        String code = getString(body, "code");
        String lecturerId = getString(body, "lecturerId");
        Object semesterIdObj = body.get("semesterId");
        Object totalSessionsObj = body.get("totalSessions");
        Object totalPeriodsObj = body.get("totalPeriods");
        Object lessonsObj = body.get("lessons");

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập tên lớp học phần!");
        }

        // Tìm môn học được chọn
        Subject subject = null;
        Long subId = parseLong(subjectId);
        if (subId != null) {
            subject = subjectRepository.findById(subId).orElse(null);
        }
        if (subject == null) {
            subject = subjectRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới!"));
        }

        Long semesterId = parseLong(semesterIdObj);
        if (semesterId == null) {
            semesterId = semesterRepository.findAll().stream().findFirst().map(Semester::getId).orElse(null);
        }

        Integer totalSessions = 15;
        if (totalSessionsObj != null && !totalSessionsObj.toString().isBlank()) {
            try {
                totalSessions = Integer.parseInt(totalSessionsObj.toString());
            } catch (Exception ignored) {}
        }

        Integer totalPeriods = totalSessions * 3;
        if (totalPeriodsObj != null && !totalPeriodsObj.toString().isBlank()) {
            try {
                totalPeriods = Integer.parseInt(totalPeriodsObj.toString());
            } catch (Exception ignored) {}
        }

        List<com.example.attendance.dto.CourseLessonDto> lessonDtos = null;
        if (lessonsObj instanceof List<?> rawList && !rawList.isEmpty()) {
            lessonDtos = new ArrayList<>();
            for (Object item : rawList) {
                if (item instanceof Map<?, ?> m) {
                    com.example.attendance.dto.CourseLessonDto dto = new com.example.attendance.dto.CourseLessonDto();
                    Object dateVal = m.get("lessonDate");
                    Object startVal = m.get("startPeriod");
                    Object numVal = m.get("numPeriods");
                    if (dateVal != null && !dateVal.toString().isBlank()) {
                        dto.setLessonDate(java.time.LocalDate.parse(dateVal.toString().trim()));
                    }
                    if (startVal != null && !startVal.toString().isBlank()) {
                        dto.setStartPeriod(Integer.parseInt(startVal.toString().trim()));
                    }
                    if (numVal != null && !numVal.toString().isBlank()) {
                        dto.setNumPeriods(Integer.parseInt(numVal.toString().trim()));
                    }
                    lessonDtos.add(dto);
                }
            }
        }

        Long lecId = parseLong(lecturerId);
        Course created = userService.createCourseSection(subject.getId(), name, code, semesterId, lecId, totalSessions, totalPeriods, lessonDtos);
        return ResponseEntity.ok(toCourseMap(created));
    }

    @GetMapping({"/class-groups/{classGroupId}/students", "/classes/{classGroupId}/students"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getStudentsInClassGroup(@PathVariable String classGroupId) {
        return ResponseEntity.ok(userService.getStudentsInClassGroup(classGroupId));
    }

    @PostMapping({"/class-groups/{classGroupId}/students", "/classes/{classGroupId}/students"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> addStudentsToClassGroup(
            @PathVariable String classGroupId,
            @RequestBody List<StudentImportDto> dtos) {
        return ResponseEntity.ok(userService.importStudentsToClass(classGroupId, dtos));
    }

    @PutMapping({"/class-groups/{classGroupId}/students/{studentId}", "/classes/{classGroupId}/students/{studentId}"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> updateStudentInClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId,
            @RequestBody Map<String, Object> body,
            Authentication authentication) {
        String name = getString(body, "name");
        String email = getString(body, "email");
        String gender = getString(body, "gender");
        String classNominalId = getString(body, "classGroupId");
        Boolean examBanned = (Boolean) body.get("examBanned");

        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin && (name != null || email != null || gender != null || classNominalId != null)) {
            throw new org.springframework.security.access.AccessDeniedException("Chỉ quản trị viên mới có quyền chỉnh sửa thông tin người dùng!");
        }

        Map<String, Object> updated = userService.updateStudentInClassGroup(classGroupId, studentId, name, email,
                gender, examBanned, classNominalId, isAdmin);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping({"/class-groups/{classGroupId}/students/{studentId}", "/classes/{classGroupId}/students/{studentId}"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> removeStudentFromClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId) {
        userService.removeStudentFromClassGroup(classGroupId, studentId);
        Map<String, String> response = new HashMap<>();
        response.put("message", "Đã xóa sinh viên khỏi lớp học phần thành công!");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/students/check-existence")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> checkStudentsExistence(@RequestBody List<StudentImportDto> dtos) {
        return ResponseEntity.ok(userService.checkStudentsExistence(dtos));
    }

    @PostMapping({"/admin/students/import", "/students/register-batch"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> importStudents(@RequestBody List<StudentImportDto> dtos) {
        Map<String, Object> result = userService.importStudents(dtos);
        return ResponseEntity.ok(result);
    }

    @GetMapping({"/admin/students/template", "/classes/students/template"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<byte[]> getStudentTemplate() {
        String csvContent = "\uFEFFSTT,Mã Sinh Viên,Họ và Tên,Email,Giới Tính,Số Điện Thoại,Ngày Sinh,Lớp Danh Nghĩa\n" +
                "1,SV2025001,Nguyễn Văn An,an.nguyen2025@student.iuh.edu.vn,Nam,0903123001,2004-01-15,DHKTPM17A\n" +
                "2,SV2025002,Trần Thị Bình,binh.tran2025@student.iuh.edu.vn,Nữ,0903123002,2004-02-20,DHKTPM17A\n" +
                "3,SV2025003,Lê Hoàng Cường,cuong.le2025@student.iuh.edu.vn,Nam,0903123003,2004-03-12,DHKTPM17A\n" +
                "4,SV2025004,Phạm Minh Đức,duc.pham2025@student.iuh.edu.vn,Nam,0903123004,2004-04-05,DHKTPM17A\n" +
                "5,SV2025005,Vũ Thanh Em,em.vu2025@student.iuh.edu.vn,Nữ,0903123005,2004-05-18,DHKTPM17A\n" +
                "6,SV2025006,Đỗ Gia Phúc,phuc.do2025@student.iuh.edu.vn,Nam,0903123006,2004-06-22,DHKTPM17A\n" +
                "7,SV2025007,Hoàng Hương Giang,giang.hoang2025@student.iuh.edu.vn,Nữ,0903123007,2004-07-09,DHKTPM17A\n" +
                "8,SV2025008,Bùi Quốc Hùng,hung.bui2025@student.iuh.edu.vn,Nam,0903123008,2004-08-14,DHKTPM17A\n" +
                "9,SV2025009,Đặng Hải Yến,yen.dang2025@student.iuh.edu.vn,Nữ,0903123009,2004-09-25,DHKTPM17A\n" +
                "10,SV2025010,Hồ Đăng Khoa,khoa.ho2025@student.iuh.edu.vn,Nam,0903123010,2004-10-30,DHKTPM17A\n" +
                "11,SV2025011,Ngô Tùng Lâm,lam.ngo2025@student.iuh.edu.vn,Nam,0903123011,2004-11-11,DHKTPM17A\n" +
                "12,SV2025012,Dương Phương Nam,nam.duong2025@student.iuh.edu.vn,Nam,0903123012,2004-12-04,DHKTPM17A\n" +
                "13,SV2025013,Lý Kim Oanh,oanh.ly2025@student.iuh.edu.vn,Nữ,0903123013,2004-01-28,DHKTPM17B\n" +
                "14,SV2025014,Võ Thanh Phong,phong.vo2025@student.iuh.edu.vn,Nam,0903123014,2004-02-17,DHKTPM17B\n" +
                "15,SV2025015,Mai Minh Quân,quan.mai2025@student.iuh.edu.vn,Nam,0903123015,2004-03-29,DHKTPM17B\n" +
                "16,SV2025016,Đinh Thái Sơn,son.dinh2025@student.iuh.edu.vn,Nam,0903123016,2004-04-16,DHKTPM17B\n" +
                "17,SV2025017,Trịnh Cẩm Tú,tu.trinh2025@student.iuh.edu.vn,Nữ,0903123017,2004-05-21,DHKTPM17B\n" +
                "18,SV2025018,Lâm Phương Uyên,uyen.lam2025@student.iuh.edu.vn,Nữ,0903123018,2004-06-08,DHKTPM17B\n" +
                "19,SV2025019,Phan Quang Vinh,vinh.phan2025@student.iuh.edu.vn,Nam,0903123019,2004-07-19,DHKTPM17B\n" +
                "20,SV2025020,Đoàn Thanh Xuân,xuan.doan2025@student.iuh.edu.vn,Nữ,0903123020,2004-08-23,DHKTPM17B\n" +
                "21,SV2025021,Châu Gia Bảo,bao.chau2025@student.iuh.edu.vn,Nam,0903123021,2004-09-02,DHKTPM17B\n" +
                "22,SV2025022,Lương Diệu Châu,chau.luong2025@student.iuh.edu.vn,Nữ,0903123022,2004-10-15,DHKTPM17B\n" +
                "23,SV2025023,Hà Tiến Đạt,dat.ha2025@student.iuh.edu.vn,Nam,0903123023,2004-11-20,DHKTPM17B\n" +
                "24,SV2025024,Tạ Mỹ Duyên,duyen.ta2025@student.iuh.edu.vn,Nữ,0903123024,2004-12-14,DHKTPM17B\n" +
                "25,SV2025025,Cao Trọng Hiếu,hieu.cao2025@student.iuh.edu.vn,Nam,0903123025,2004-01-08,DHKTPM17C\n" +
                "26,SV2025026,Trương Thu Hà,ha.truong2025@student.iuh.edu.vn,Nữ,0903123026,2004-02-24,DHKTPM17C\n" +
                "27,SV2025027,Quách Tuấn Kiệt,kiet.quach2025@student.iuh.edu.vn,Nam,0903123027,2004-03-31,DHKTPM17C\n" +
                "28,SV2025028,Thái Trúc Linh,linh.thai2025@student.iuh.edu.vn,Nữ,0903123028,2004-04-11,DHKTPM17C\n" +
                "29,SV2025029,Nghiêm Đức Long,long.nghiem2025@student.iuh.edu.vn,Nam,0903123029,2004-05-06,DHKTPM17C\n" +
                "30,SV2025030,Liêu Tuyết Mai,mai.lieu2025@student.iuh.edu.vn,Nữ,0903123030,2004-06-17,DHKTPM17C\n" +
                "31,SV2025031,Hứa Đại Nghĩa,nghia.hua2025@student.iuh.edu.vn,Nam,0903123031,2004-07-28,DHKTPM17C\n" +
                "32,SV2025032,Tôn Thảo Nguyên,nguyen.ton2025@student.iuh.edu.vn,Nữ,0903123032,2004-08-09,DHKTPM17C\n" +
                "33,SV2025033,Diệp Vĩnh Phát,phat.diep2025@student.iuh.edu.vn,Nam,0903123033,2004-09-18,DHKTPM17C\n" +
                "34,SV2025034,Ôn Như Quỳnh,quynh.on2025@student.iuh.edu.vn,Nữ,0903123034,2004-10-27,DHKTPM17C\n" +
                "35,SV2025035,Triệu Hữu Tài,tai.trieu2025@student.iuh.edu.vn,Nam,0903123035,2004-11-03,DHKTPM17C\n" +
                "36,SV2025036,Doãn Phương Thảo,thao.doan2025@student.iuh.edu.vn,Nữ,0903123036,2004-12-22,DHKTPM17C\n" +
                "37,SV2025037,Bạch Thanh Thịnh,thinh.bach2025@student.iuh.edu.vn,Nam,0903123037,2004-01-19,DHKTPM17D\n" +
                "38,SV2025038,Văn Thủy Tiên,tien.van2025@student.iuh.edu.vn,Nữ,0903123038,2004-02-13,DHKTPM17D\n" +
                "39,SV2025039,Khổng Minh Toàn,toan.khong2025@student.iuh.edu.vn,Nam,0903123039,2004-03-07,DHKTPM17D\n" +
                "40,SV2025040,Ân Bảo Trân,tran.an2025@student.iuh.edu.vn,Nữ,0903123040,2004-04-26,DHKTPM17D\n" +
                "41,SV2025041,Lưu Quốc Trung,trung.luu2025@student.iuh.edu.vn,Nam,0903123041,2004-05-14,DHKTPM17D\n" +
                "42,SV2025042,Cù Thúy Vy,vy.cu2025@student.iuh.edu.vn,Nữ,0903123042,2004-06-30,DHKTPM17D\n" +
                "43,SV2025043,Thạch Hoàng Vũ,vu.thach2025@student.iuh.edu.vn,Nam,0903123043,2004-07-12,DHKTPM17D\n" +
                "44,SV2025044,Nông Hải Đăng,dang.nong2025@student.iuh.edu.vn,Nam,0903123044,2004-08-21,DHKTPM17D\n" +
                "45,SV2025045,Trần Thục Đoan,doan.tran2025@student.iuh.edu.vn,Nữ,0903123045,2004-09-05,DHKTPM17D\n";

        byte[] bytes = csvContent.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_danh_sach_sinh_vien.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    @GetMapping("/lecturers")
    public ResponseEntity<List<Map<String, Object>>> getLecturers() {
        List<User> lecturers = userService.getAllUsers().stream()
                .filter(u -> u.getRole() == Role.LECTURER)
                .collect(Collectors.toList());

        List<Map<String, Object>> result = lecturers.stream().map(l -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", l.getId());
            map.put("name", l.getName());
            map.put("email", l.getEmail());
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    private Map<String, Object> toCourseMap(Course c) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", c.getId());
        map.put("classGroupId", c.getId()); // alias
        map.put("name", c.getName()); // Tên lớp học phần (vd: DHKTPM17A - Nhóm 1)
        map.put("code", c.getCode());
        map.put("courseCode", c.getCode());
        map.put("courseName", c.getSubject() != null ? c.getSubject().getName() : "");
        map.put("subjectName", c.getSubject() != null ? c.getSubject().getName() : "");
        map.put("subjectCode", c.getSubject() != null ? c.getSubject().getCode() : "");
        map.put("departmentName", (c.getSubject() != null && c.getSubject().getDepartment() != null)
                ? c.getSubject().getDepartment().getName() : "");
        map.put("totalSessions", c.getTotalSessions());
        map.put("totalPeriods", c.getTotalPeriods());
        map.put("studentCount", studentEnrollmentRepository.countByCourseId(c.getId()));
        map.put("semester", c.getSemester() != null ? c.getSemester().getName() : "HK2-2026");
        map.put("semesterName", c.getSemester() != null ? c.getSemester().getName() : "");
        map.put("semesterId", c.getSemester() != null ? c.getSemester().getId() : null);
        map.put("lecturerName", c.getLecturer() != null ? c.getLecturer().getName() : "");
        map.put("lecturerId", c.getLecturer() != null ? c.getLecturer().getId() : null);
        map.put("isActive", c.calculateIsActive());
        map.put("status", c.getStatus());
        return map;
    }

    private Map<String, Object> toUserMap(User user) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("gender", user.getGender() != null ? user.getGender() : "Nam");
        map.put("phone", user.getPhone() != null ? user.getPhone() : "");
        boolean isStudent = user.getRole() == Role.STUDENT;
        map.put("classGroupId", (isStudent && user.getClassGroup() != null) ? user.getClassGroup().getId() : null);
        map.put("classGroupName", (isStudent && user.getClassGroup() != null) ? user.getClassGroup().getName() : "");
        map.put("departmentId", (user.getClassGroup() != null && user.getClassGroup().getDepartment() != null)
                ? user.getClassGroup().getDepartment().getId() : null);
        map.put("departmentName", (user.getClassGroup() != null && user.getClassGroup().getDepartment() != null)
                ? user.getClassGroup().getDepartment().getName() : "");
        map.put("departmentCode", (user.getClassGroup() != null && user.getClassGroup().getDepartment() != null)
                ? user.getClassGroup().getDepartment().getCode() : "");
        map.put("role", user.getRole().name());
        map.put("status", user.getStatus() != null ? user.getStatus() : true);
        String studentCode = user.getStudentCode();
        map.put("studentCode", studentCode);
        map.put("studentId", studentCode);
        map.put("createdAt", user.getCreatedAt());
        map.put("updatedAt", user.getUpdatedAt());
        return map;
    }

    private String getString(Map<String, Object> map, String key) {
        if (map == null || !map.containsKey(key)) return null;
        Object val = map.get(key);
        return val != null ? val.toString().trim() : null;
    }

    private Long parseLong(Object val) {
        if (val == null) return null;
        if (val instanceof Number) return ((Number) val).longValue();
        String s = val.toString().trim();
        if (s.isBlank()) return null;
        try {
            return Long.parseLong(s);
        } catch (Exception e) {
            return null;
        }
    }
}


