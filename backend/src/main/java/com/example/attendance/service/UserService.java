package com.example.attendance.service;

import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ClassGroupRepository classGroupRepository; // Lớp danh nghĩa
    private final CourseRepository courseRepository;         // Học phần / Lớp học phần
    private final DepartmentRepository departmentRepository;
    private final SubjectRepository subjectRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final ClassSessionRepository classSessionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final SemesterRepository semesterRepository;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       ClassGroupRepository classGroupRepository,
                       CourseRepository courseRepository,
                       DepartmentRepository departmentRepository,
                       SubjectRepository subjectRepository,
                       StudentEnrollmentRepository studentEnrollmentRepository,
                       ClassSessionRepository classSessionRepository,
                       AttendanceRecordRepository attendanceRecordRepository,
                       SemesterRepository semesterRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
        this.departmentRepository = departmentRepository;
        this.subjectRepository = subjectRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.classSessionRepository = classSessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.semesterRepository = semesterRepository;
    }

    public User getUserById(String id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public List<User> getUsersByRole(Role role) {
        return userRepository.findByRole(role);
    }

    public User createUser(String name, String email, String password, Role role) {
        return createUser(name, email, password, role, "Nam", null, null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender) {
        return createUser(name, email, password, role, gender, null, null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob) {
        return createUser(name, email, password, role, gender, phone, dob, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob, String classGroupId) {
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }
        String pwdToEncode = (password != null && !password.isBlank()) ? password : "1111";
        User user = new User(name, email, passwordEncoder.encode(pwdToEncode), role, gender, phone, dob);
        user.setStatus(true);

        if (classGroupId != null && !classGroupId.isBlank()) {
            ClassGroup nominalClass = classGroupRepository.findById(classGroupId).orElse(null);
            user.setClassGroup(nominalClass);
        }

        return userRepository.save(user);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, Boolean status) {
        return updateUser(id, name, email, role, gender, null, null, status, null);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status) {
        return updateUser(id, name, email, role, gender, phone, dob, status, null);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status, String classGroupId) {
        User user = getUserById(id);
        if (name != null && !name.isBlank()) user.setName(name);
        if (email != null && !email.isBlank()) {
            if (!email.equals(user.getEmail()) && userRepository.existsByEmail(email)) {
                throw new IllegalArgumentException("Email already in use: " + email);
            }
            user.setEmail(email);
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
                ClassGroup nominalClass = classGroupRepository.findById(classGroupId).orElse(null);
                user.setClassGroup(nominalClass);
            }
        }

        return userRepository.save(user);
    }

    public User softDeleteUser(String id) {
        User user = getUserById(id);
        user.setStatus(false);
        return userRepository.save(user);
    }

    @Transactional
    public Map<String, Object> importStudents(List<StudentImportDto> dtos) {
        int importedCount = 0;
        int enrolledCount = 0;

        for (StudentImportDto dto : dtos) {
            if (dto.getEmail() == null || dto.getEmail().isBlank()) continue;

            User student = userRepository.findByEmail(dto.getEmail()).orElse(null);
            if (student == null) {
                student = new User(
                        dto.getName() != null && !dto.getName().isBlank() ? dto.getName() : dto.getEmail(),
                        dto.getEmail(),
                        passwordEncoder.encode("student123"),
                        Role.STUDENT,
                        dto.getGender() != null ? dto.getGender() : "Nam"
                );
                student = userRepository.save(student);
                importedCount++;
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
        response.put("message", "Đã nhập thành công " + importedCount + " sinh viên mới và đồng bộ lớp danh nghĩa.");
        return response;
    }

    @Transactional
    public Map<String, Object> importStudentsToClass(String courseId, List<StudentImportDto> dtos) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course section not found: " + courseId));

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể thêm sinh viên vào lớp!");
        }

        int importedCount = 0;
        int enrolledCount = 0;

        for (StudentImportDto dto : dtos) {
            if (dto.getEmail() == null || dto.getEmail().isBlank()) continue;

            User student = userRepository.findByEmail(dto.getEmail()).orElse(null);
            if (student == null) {
                student = new User(
                        dto.getName() != null && !dto.getName().isBlank() ? dto.getName() : dto.getEmail(),
                        dto.getEmail(),
                        passwordEncoder.encode("student123"),
                        Role.STUDENT,
                        dto.getGender() != null ? dto.getGender() : "Nam"
                );
                if (dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                    String groupName = dto.getClassGroupName().trim();
                    ClassGroup nominalClass = classGroupRepository.findByName(groupName).orElseGet(() ->
                            classGroupRepository.save(new ClassGroup(groupName)));
                    student.setClassGroup(nominalClass);
                }
                student = userRepository.save(student);
                importedCount++;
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
    public Course createCourseSection(String subjectId, String name, Long semesterId, String lecturerId, Integer totalSessions) {
        return createCourseSection(subjectId, name, null, semesterId, lecturerId, totalSessions);
    }

    @Transactional
    public Course createCourseSection(String subjectId, String name, String code, Long semesterId, String lecturerId, Integer totalSessions) {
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

        User lecturer = (lecturerId != null && !lecturerId.isBlank())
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

        Course course = new Course(subject, name.trim(), courseCode, semester, lecturer, totalSessions);
        return courseRepository.save(course);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getStudentsInClassGroup(String courseId) {
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByCourseId(courseId);
        long totalSessions = classSessionRepository.findByCourseIdOrderByStartedAtDesc(courseId).size();

        return enrollments.stream().map(e -> {
            User s = e.getStudent();
            long attendedCount = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(s.getId(), courseId);
            Map<String, Object> map = new HashMap<>();
            map.put("id", s.getId());
            map.put("studentId", s.getId());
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
        Course course = courseRepository.findById(courseId).orElse(null);
        if (course != null && !course.calculateIsActive() && !isAdmin) {
            throw new org.springframework.security.access.AccessDeniedException("Học kỳ của lớp học phần này đã kết thúc, giảng viên không được phép thay đổi trạng thái cấm thi hay chỉnh sửa thông tin!");
        }

        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));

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
                ClassGroup nominalClass = classGroupRepository.findById(classGroupId).orElse(null);
                student.setClassGroup(nominalClass);
            }
        }
        userRepository.save(student);

        StudentEnrollment enrollment = studentEnrollmentRepository
                .findByCourseIdAndStudentId(courseId, studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student is not enrolled in course: " + courseId));

        if (examBanned != null) {
            enrollment.setExamBanned(examBanned);
            studentEnrollmentRepository.save(enrollment);
        }

        Map<String, Object> result = new HashMap<>();
        result.put("id", student.getId());
        result.put("studentId", student.getId());
        result.put("name", student.getName());
        result.put("email", student.getEmail());
        result.put("gender", student.getGender());
        result.put("classGroupName", student.getClassGroup() != null ? student.getClassGroup().getName() : "");
        result.put("classGroupId", student.getClassGroup() != null ? student.getClassGroup().getId() : null);
        result.put("examBanned", enrollment.getExamBanned());
        result.put("message", "Cập nhật thông tin sinh viên thành công!");
        return result;
    }

    @Transactional
    public void removeStudentFromClassGroup(String courseId, String studentId) {
        Course course = courseRepository.findById(courseId).orElse(null);
        if (course != null && !course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể xóa sinh viên!");
        }

        if (!studentEnrollmentRepository.existsByCourseIdAndStudentId(courseId, studentId)) {
            throw new ResourceNotFoundException("Student not found in this course!");
        }
        studentEnrollmentRepository.deleteByCourseIdAndStudentId(courseId, studentId);
    }

    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob, String classGroupId) {
        User user = getUserById(userId);
        if (name != null && !name.isBlank()) {
            user.setName(name);
        }
        if (gender != null && !gender.isBlank()) {
            user.setGender(gender);
        }
        if (phone != null) {
            user.setPhone(phone);
        }
        if (dob != null) {
            user.setDob(dob);
        }
        if (classGroupId != null) {
            if (classGroupId.isBlank()) {
                user.setClassGroup(null);
            } else {
                ClassGroup nominalClass = classGroupRepository.findById(classGroupId).orElse(null);
                user.setClassGroup(nominalClass);
            }
        }
        return userRepository.save(user);
    }
}
