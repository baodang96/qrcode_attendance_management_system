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

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ClassGroupRepository classGroupRepository;
    private final CourseRepository courseRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       ClassGroupRepository classGroupRepository,
                       CourseRepository courseRepository,
                       StudentEnrollmentRepository studentEnrollmentRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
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
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }
        User user = new User(name, email, passwordEncoder.encode(password), role);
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
            course = courseRepository.save(new Course("Công Nghệ Thông Tin", "CNTT101", "HK2 (2025-2026)"));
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
        return enrollments.stream().map(e -> {
            User s = e.getStudent();
            Map<String, Object> map = new HashMap<>();
            map.put("id", s.getId());
            map.put("studentId", s.getId());
            map.put("name", s.getName());
            map.put("email", s.getEmail());
            map.put("gender", s.getGender() != null ? s.getGender() : "Nam");
            map.put("enrolledAt", e.getEnrolledAt());
            map.put("examBanned", e.getExamBanned());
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

    public void deleteUser(String id) {
        if (!userRepository.existsById(id)) {
            throw new ResourceNotFoundException("User not found: " + id);
        }
        userRepository.deleteById(id);
    }
}


