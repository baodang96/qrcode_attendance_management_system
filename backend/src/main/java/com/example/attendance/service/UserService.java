package com.example.attendance.service;

import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.ClassGroup;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.User;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.ClassGroupRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.ClassSessionRepository;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ClassGroupRepository classGroupRepository;
    private final CourseRepository courseRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final ClassSessionRepository classSessionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final com.example.attendance.repository.SemesterRepository semesterRepository;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       ClassGroupRepository classGroupRepository,
                       CourseRepository courseRepository,
                       StudentEnrollmentRepository studentEnrollmentRepository,
                       ClassSessionRepository classSessionRepository,
                       AttendanceRecordRepository attendanceRecordRepository,
                       com.example.attendance.repository.SemesterRepository semesterRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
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
        return createUser(name, email, password, role, "Nam", null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender) {
        return createUser(name, email, password, role, gender, null, null);
    }

    public User createUser(String name, String email, String password, Role role, String gender, String phone, java.time.LocalDate dob) {
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }
        String pwdToEncode = (password != null && !password.isBlank()) ? password : "1111";
        User user = new User(name, email, passwordEncoder.encode(pwdToEncode), role, gender, phone, dob);
        user.setStatus(true);
        return userRepository.save(user);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, Boolean status) {
        return updateUser(id, name, email, role, gender, null, null, status);
    }

    public User updateUser(String id, String name, String email, Role role, String gender, String phone, java.time.LocalDate dob, Boolean status) {
        User user = getUserById(id);
        if (name != null && !name.isBlank()) user.setName(name);
        if (email != null && !email.isBlank()) user.setEmail(email);
        if (role != null) user.setRole(role);
        if (gender != null && !gender.isBlank()) user.setGender(gender);
        if (phone != null) user.setPhone(phone);
        if (dob != null) user.setDob(dob);
        if (status != null) user.setStatus(status);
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

        User defaultLecturer = userRepository.findByRole(Role.LECTURER).stream().findFirst().orElse(null);
        Course defaultCourse = courseRepository.findAll().stream().findFirst().orElse(null);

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

            if (dto.getClassGroupName() != null && !dto.getClassGroupName().isBlank()) {
                String groupName = dto.getClassGroupName().trim();
                ClassGroup classGroup = classGroupRepository.findByName(groupName).orElse(null);
                if (classGroup == null && defaultCourse != null) {
                    classGroup = new ClassGroup();
                    classGroup.setName(groupName);
                    classGroup.setCourse(defaultCourse);
                    classGroup.setLecturer(defaultLecturer);
                    classGroup = classGroupRepository.save(classGroup);
                }

                if (classGroup != null && !studentEnrollmentRepository.existsByClassGroupIdAndStudentId(classGroup.getId(), student.getId())) {
                    studentEnrollmentRepository.save(new StudentEnrollment(classGroup, student));
                    enrolledCount++;
                }
            }
        }

        Map<String, Object> response = new HashMap<>();
        response.put("importedCount", importedCount);
        response.put("enrolledCount", enrolledCount);
        response.put("totalProcessed", dtos.size());
        response.put("message", "Đã nhập thành công " + importedCount + " sinh viên mới và ghi danh " + enrolledCount + " lượt vào lớp học phần.");
        return response;
    }

    @Transactional
    public Map<String, Object> importStudentsToClass(String classGroupId, List<StudentImportDto> dtos) {
        ClassGroup classGroup = classGroupRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + classGroupId));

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

            if (!studentEnrollmentRepository.existsByClassGroupIdAndStudentId(classGroup.getId(), student.getId())) {
                studentEnrollmentRepository.save(new StudentEnrollment(classGroup, student));
                enrolledCount++;
            }
        }

        Map<String, Object> response = new HashMap<>();
        response.put("classGroupId", classGroup.getId());
        response.put("classGroupName", classGroup.getName());
        response.put("importedCount", importedCount);
        response.put("enrolledCount", enrolledCount);
        response.put("totalProcessed", dtos.size());
        response.put("message", "Đã thêm thành công " + enrolledCount + " sinh viên vào lớp " + classGroup.getName());
        return response;
    }

    @Transactional
    public ClassGroup createClassGroup(String name, String courseId, String lecturerId) {
        Course course = (courseId != null && !courseId.isBlank())
                ? courseRepository.findById(courseId).orElse(null)
                : courseRepository.findAll().stream().findFirst().orElse(null);

        if (course == null) {
            com.example.attendance.entity.Semester semester = semesterRepository.findByName("HK2-2026").orElseGet(() ->
                    semesterRepository.save(new com.example.attendance.entity.Semester("HK2-2026", java.time.LocalDate.of(2026, 6, 1), java.time.LocalDate.of(2026, 10, 15)))
            );
            course = courseRepository.save(new Course("Công Nghệ Thông Tin", "CNTT101", semester));
        }

        User lecturer = (lecturerId != null && !lecturerId.isBlank())
                ? userRepository.findById(lecturerId).orElse(null)
                : userRepository.findByRole(Role.LECTURER).stream().findFirst().orElse(null);

        if (lecturer == null) {
            lecturer = userRepository.save(new User("Giảng Viên Mới", "lecturer.new@attendance.com", passwordEncoder.encode("lecturer123"), Role.LECTURER));
        }

        ClassGroup classGroup = new ClassGroup(course, name, lecturer);
        return classGroupRepository.save(classGroup);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getStudentsInClassGroup(String classGroupId) {
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByClassGroupId(classGroupId);
        long totalSessions = classSessionRepository.findByClassGroupIdOrderByStartedAtDesc(classGroupId).size();

        return enrollments.stream().map(e -> {
            User s = e.getStudent();
            long attendedCount = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(s.getId(), classGroupId);
            Map<String, Object> map = new HashMap<>();
            map.put("id", s.getId());
            map.put("studentId", s.getId());
            map.put("name", s.getName());
            map.put("email", s.getEmail());
            map.put("gender", s.getGender() != null ? s.getGender() : "Nam");
            map.put("enrolledAt", e.getEnrolledAt());
            map.put("examBanned", e.getExamBanned());
            map.put("attendedCount", attendedCount);
            map.put("totalSessions", totalSessions);
            return map;
        }).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> updateStudentInClassGroup(String classGroupId, String studentId, String name, String email, String gender, Boolean examBanned) {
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
        userRepository.save(student);

        StudentEnrollment enrollment = studentEnrollmentRepository
                .findByClassGroupIdAndStudentId(classGroupId, studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student is not enrolled in class group: " + classGroupId));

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
        result.put("examBanned", enrollment.getExamBanned());
        result.put("message", "Cập nhật thông tin sinh viên thành công!");
        return result;
    }

    @Transactional
    public void removeStudentFromClassGroup(String classGroupId, String studentId) {
        if (!studentEnrollmentRepository.existsByClassGroupIdAndStudentId(classGroupId, studentId)) {
            throw new ResourceNotFoundException("Student not found in this class group!");
        }
        studentEnrollmentRepository.deleteByClassGroupIdAndStudentId(classGroupId, studentId);
    }


    public User updateUser(String id, String name, String email) {
        User user = getUserById(id);
        if (name != null) user.setName(name);
        if (email != null) {
            if (!email.equals(user.getEmail()) && userRepository.existsByEmail(email)) {
                throw new IllegalArgumentException("Email already in use: " + email);
            }
            user.setEmail(email);
        }
        return userRepository.save(user);
    }

    @Transactional
    public User updateUserProfile(String userId, String name, String gender, String phone, java.time.LocalDate dob) {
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
        return userRepository.save(user);
    }
}


