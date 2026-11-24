package com.example.attendance.service;

import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final ClassGroupRepository classGroupRepository;
    private final CourseRepository courseRepository;
    private final SubjectRepository subjectRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final ClassSessionRepository classSessionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final SemesterRepository semesterRepository;
    private final CourseLessonService courseLessonService;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository,
                       ClassGroupRepository classGroupRepository,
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
        this.courseRepository = courseRepository;
        this.subjectRepository = subjectRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.classSessionRepository = classSessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.semesterRepository = semesterRepository;
        this.courseLessonService = courseLessonService;
        this.passwordEncoder = passwordEncoder;
    }

    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
    }

    public User getUserById(String id) {
        Long lid = parseLong(id);
        if (lid != null) {
            Optional<User> u = userRepository.findById(lid);
            if (u.isPresent()) return u.get();
        }
        return userRepository.findByStudentCode(id)
                .or(() -> userRepository.findByEmail(id))
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public List<User> getUsersByRole(Role role) {
        return userRepository.findByRole(role);
    }

    public User createUser(String name, String email, String password, Role role) {
        return createUser(name, email, password, role, "Nam", null, null, null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender) {
        return createUser(name, email, password, role, gender, null, null, null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob) {
        return createUser(name, email, password, role, gender, phone, dob, null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob, String classGroupId) {
        return createUser(name, email, password, role, gender, phone, dob, classGroupId, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob, String classGroupId, String studentCode) {
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }
        if (studentCode != null && !studentCode.isBlank()) {
            if (userRepository.existsByStudentCode(studentCode.trim())) {
                throw new IllegalArgumentException("Mã sinh viên / giảng viên đã tồn tại: " + studentCode.trim());
            }
        }
        String pwdToEncode = (password != null && !password.isBlank()) ? password : "1111";
        User user = new User(name, email, passwordEncoder.encode(pwdToEncode), role, gender, phone, dob);
        user.setStatus(true);
        if (studentCode != null && !studentCode.isBlank()) {
            user.setStudentCode(studentCode.trim());
        }

        if (classGroupId != null && !classGroupId.isBlank()) {
            Long cid = parseLong(classGroupId);
            if (cid != null) {
                ClassGroup nominalClass = classGroupRepository.findById(cid).orElse(null);
                user.setClassGroup(nominalClass);
            }
        }

        return userRepository.save(user);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, Boolean status) {
        return updateUser(id, name, email, role, gender, null, null, status, null, null);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status) {
        return updateUser(id, name, email, role, gender, phone, dob, status, null, null);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status, String classGroupId) {
        return updateUser(id, name, email, role, gender, phone, dob, status, classGroupId, null);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status, String classGroupId, String studentCode) {
        User user = getUserById(id);
        if (name != null && !name.isBlank()) user.setName(name);
        if (email != null && !email.isBlank()) {
            if (!email.equals(user.getEmail()) && userRepository.existsByEmail(email)) {
                throw new IllegalArgumentException("Email already in use: " + email);
            }
            user.setEmail(email);
        }
        if (studentCode != null && !studentCode.isBlank()) {
            user.setStudentCode(studentCode.trim());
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
                Long cid = parseLong(classGroupId);
                if (cid != null) {
                    ClassGroup nominalClass = classGroupRepository.findById(cid).orElse(null);
                    user.setClassGroup(nominalClass);
                }
            }
        }

        return userRepository.save(user);
    }

    public User softDeleteUser(String id) {
        User user = getUserById(id);
        user.setStatus(false);
        return userRepository.save(user);
    }

    private LocalDate parseDob(String dobStr) {
        if (dobStr == null || dobStr.isBlank()) return null;
        String trimmed = dobStr.trim();
        try {
            if (trimmed.contains("-")) {
                return LocalDate.parse(trimmed);
            }
            if (trimmed.contains("/")) {
                String[] parts = trimmed.split("/");
                if (parts.length == 3) {
                    int day = Integer.parseInt(parts[0]);
                    int month = Integer.parseInt(parts[1]);
                    int year = Integer.parseInt(parts[2]);
                    return LocalDate.of(year, month, day);
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkStudentsExistence(List<StudentImportDto> dtos) {
        List<StudentImportDto> existing = new ArrayList<>();
        List<StudentImportDto> nonExistent = new ArrayList<>();

        for (StudentImportDto dto : dtos) {
            boolean exists = false;
            if (dto.getEmail() != null && !dto.getEmail().isBlank()) {
                exists = userRepository.existsByEmail(dto.getEmail().trim());
            }
            if (!exists && dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                String sid = dto.getStudentId().trim();
                Long lid = parseLong(sid);
                exists = userRepository.existsByStudentCode(sid) || (lid != null && userRepository.existsById(lid));
            }

            if (exists) {
                existing.add(dto);
            } else {
                nonExistent.add(dto);
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("total", dtos.size());
        result.put("existing", existing);
        result.put("nonExistent", nonExistent);
        return result;
    }

    @Transactional
    public Map<String, Object> importStudents(List<StudentImportDto> dtos) {
        int importedCount = 0;
        int enrolledCount = 0;

        for (StudentImportDto dto : dtos) {
            if (dto.getEmail() == null || dto.getEmail().isBlank()) continue;

            LocalDate parsedDob = parseDob(dto.getDob());
            User student = userRepository.findByEmail(dto.getEmail().trim()).orElse(null);
            if (student == null && dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                String sid = dto.getStudentId().trim();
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
                String groupName = dto.getClassGroupName().trim();
                ClassGroup nominalClass = classGroupRepository.findByName(groupName).orElseGet(() -> {
                    ClassGroup cg = new ClassGroup(groupName);
                    return classGroupRepository.save(cg);
                });
                student.setClassGroup(nominalClass);
                userRepository.save(student);
            }
        }

        Map<String, Object> response = new HashMap<>();
        response.put("importedCount", importedCount);
        response.put("enrolledCount", enrolledCount);
        response.put("totalProcessed", dtos.size());
        response.put("message", "Đã nhập thành công " + importedCount + " sinh viên mới vào hệ thống với mật khẩu mặc định 1111.");
        return response;
    }

    @Transactional
    public Map<String, Object> importStudentsToClass(String courseId, List<StudentImportDto> dtos) {
        Long cid = parseLong(courseId);
        Course course = (cid != null) ? courseRepository.findById(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Course section not found: " + courseId))
                : null;

        if (course == null) {
            throw new ResourceNotFoundException("Course section not found: " + courseId);
        }

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể thêm sinh viên vào lớp!");
        }

        int importedCount = 0;
        int enrolledCount = 0;

        for (StudentImportDto dto : dtos) {
            if (dto.getEmail() == null || dto.getEmail().isBlank()) continue;

            LocalDate parsedDob = parseDob(dto.getDob());
            User student = userRepository.findByEmail(dto.getEmail().trim()).orElse(null);
            if (student == null && dto.getStudentId() != null && !dto.getStudentId().isBlank()) {
                String sid = dto.getStudentId().trim();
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
                    String groupName = dto.getClassGroupName().trim();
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
                    String groupName = dto.getClassGroupName().trim();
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

        Map<String, Object> response = new HashMap<>();
        response.put("classGroupId", course.getId());
        response.put("classGroupName", course.getName());
        response.put("importedCount", importedCount);
        response.put("enrolledCount", enrolledCount);
        response.put("totalProcessed", dtos.size());
        response.put("message", "Đã thêm thành công " + enrolledCount + " sinh viên vào lớp học phần " + course.getName());
        return response;
    }

    @Transactional
    public Course createCourseSection(Long subjectId, String name, Long semesterId, Long lecturerId, Integer totalSessions) {
        return createCourseSection(subjectId, name, null, semesterId, lecturerId, totalSessions);
    }

    @Transactional
    public Course createCourseSection(Long subjectId, String name, String code, Long semesterId, Long lecturerId, Integer totalSessions) {
        return createCourseSection(subjectId, name, code, semesterId, lecturerId, totalSessions, null, null);
    }

    @Transactional
    public Course createCourseSection(Long subjectId, String name, String code, Long semesterId, Long lecturerId,
                                      Integer totalSessions, Integer totalPeriods,
                                      List<com.example.attendance.dto.CourseLessonDto> lessons) {
        Subject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        Semester semester = null;
        if (semesterId != null) {
            semester = semesterRepository.findById(semesterId).orElse(null);
        }

        // Kiểm tra ràng buộc: cùng học kỳ và môn học thì tên lớp học phần không được trùng nhau
        if (semester != null && courseRepository.existsBySemesterIdAndSubjectIdAndName(semester.getId(), subject.getId(), name.trim())) {
            throw new IllegalArgumentException("Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau!");
        }

        User lecturer = lecturerId != null
                ? userRepository.findById(lecturerId).orElse(null)
                : userRepository.findByRole(Role.LECTURER).stream().findFirst().orElse(null);

        if (lecturer == null) {
            lecturer = userRepository.save(new User("Giảng Viên Mới", "lecturer.new@attendance.com", passwordEncoder.encode("lecturer123"), Role.LECTURER));
        }

        String courseCode = (code != null && !code.isBlank()) ? code.trim() : null;
        if (courseCode == null) {
            long count = courseRepository.countBySubjectId(subject.getId());
            courseCode = String.format("%s-%02d", subject.getCode(), count + 1);
        }

        int resolvedSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
        int resolvedPeriods = (totalPeriods != null && totalPeriods > 0) ? totalPeriods : (resolvedSessions * 3);

        Course course = new Course(subject, name.trim(), courseCode, semester, lecturer, resolvedSessions);
        course.setTotalPeriods(resolvedPeriods);
        course = courseRepository.save(course);

        if (lessons != null && !lessons.isEmpty()) {
            courseLessonService.createLessonsForCourse(course, lessons);
        }

        return course;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getStudentsInClassGroup(String courseId) {
        Long cid = parseLong(courseId);
        if (cid == null) return Collections.emptyList();

        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByCourseId(cid);
        long totalSessions = classSessionRepository.findByCourseIdOrderByStartedAtDesc(cid).size();

        return enrollments.stream().map(e -> {
            User s = e.getStudent();
            long attendedCount = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(s.getId(), cid);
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

    @Transactional
    public Map<String, Object> updateStudentInClassGroup(String courseId, String studentId, String name, String email, String gender, Boolean examBanned, String classGroupId) {
        return updateStudentInClassGroup(courseId, studentId, name, email, gender, examBanned, classGroupId, false);
    }

    @Transactional
    public Map<String, Object> updateStudentInClassGroup(String courseId, String studentId, String name, String email, String gender, Boolean examBanned, String classGroupId, boolean isAdmin) {
        Long cid = parseLong(courseId);
        Course course = cid != null ? courseRepository.findById(cid).orElse(null) : null;
        if (course != null && !course.calculateIsActive() && !isAdmin) {
            throw new org.springframework.security.access.AccessDeniedException("Học kỳ của lớp học phần này đã kết thúc, giảng viên không được phép thay đổi trạng thái cấm thi hay chỉnh sửa thông tin!");
        }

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
                Long nomId = parseLong(classGroupId);
                ClassGroup nominalClass = nomId != null ? classGroupRepository.findById(nomId).orElse(null) : null;
                student.setClassGroup(nominalClass);
            }
        }
        userRepository.save(student);

        if (cid != null) {
            StudentEnrollment enrollment = studentEnrollmentRepository
                    .findByCourseIdAndStudentId(cid, student.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Student is not enrolled in course: " + courseId));

            if (examBanned != null) {
                enrollment.setExamBanned(examBanned);
                studentEnrollmentRepository.save(enrollment);
            }
        }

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

    @Transactional
    public void removeStudentFromClassGroup(String courseId, String studentId) {
        Long cid = parseLong(courseId);
        Course course = cid != null ? courseRepository.findById(cid).orElse(null) : null;
        if (course != null && !course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể xóa sinh viên!");
        }

        User student = getUserById(studentId);

        if (cid == null || !studentEnrollmentRepository.existsByCourseIdAndStudentId(cid, student.getId())) {
            throw new ResourceNotFoundException("Student not found in this course!");
        }
        studentEnrollmentRepository.deleteByCourseIdAndStudentId(cid, student.getId());
    }

    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob, String classGroupId) {
        return updateUserProfile(userId, name, gender, phone, dob, false, classGroupId);
    }

    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob, boolean clearDob, String classGroupId) {
        User user = getUserById(userId);
        if (name != null && !name.isBlank()) {
            user.setName(name.trim());
        }
        if (gender != null && !gender.isBlank()) {
            user.setGender(gender.trim());
        }
        if (phone != null) {
            user.setPhone(phone.isBlank() ? null : phone.trim());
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
                Long cid = parseLong(classGroupId);
                ClassGroup nominalClass = cid != null ? classGroupRepository.findById(cid).orElse(null) : null;
                user.setClassGroup(nominalClass);
            }
        }
        return userRepository.save(user);
    }
}
