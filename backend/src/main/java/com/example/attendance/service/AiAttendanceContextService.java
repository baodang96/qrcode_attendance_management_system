package com.example.attendance.service;

import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.entity.AttendanceScore;
import com.example.attendance.entity.AttendanceScoreConfig;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.User;
import com.example.attendance.entity.VerificationStatus;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.AttendanceScoreConfigRepository;
import com.example.attendance.repository.AttendanceScoreRepository;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.SemesterRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiAttendanceContextService {

  private static final int MAX_LECTURER_STUDENTS_PER_COURSE = 100;
  private static final ZoneId CAMPUS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

  private final StudentEnrollmentRepository enrollments;
  private final CourseRepository courses;
  private final SemesterRepository semesters;
  private final AttendanceRecordRepository records;
  private final AttendanceScoreRepository scores;
  private final AttendanceScoreConfigRepository scoreConfigs;
  private final ClassSessionRepository sessions;
  private final ObjectMapper objectMapper;

  public AiAttendanceContextService(
      StudentEnrollmentRepository enrollments,
      CourseRepository courses,
      SemesterRepository semesters,
      AttendanceRecordRepository records,
      AttendanceScoreRepository scores,
      AttendanceScoreConfigRepository scoreConfigs,
      ClassSessionRepository sessions,
      ObjectMapper objectMapper) {
    this.enrollments = enrollments;
    this.courses = courses;
    this.semesters = semesters;
    this.records = records;
    this.scores = scores;
    this.scoreConfigs = scoreConfigs;
    this.sessions = sessions;
    this.objectMapper = objectMapper;
  }

  @Transactional(readOnly = true)
  public String buildContext(User currentUser) {
    Semester currentSemester = findCurrentSemester();
    Map<String, Object> context = new LinkedHashMap<>();
    context.put("dataOwnerUserId", currentUser.getId());
    context.put("role", currentUser.getRole());
    context.put("readOnly", true);
    context.put("semesterScope", "CURRENT_SEMESTER_ONLY");
    context.put("currentSemesterId", currentSemester == null ? null : currentSemester.getId());
    context.put("currentSemester", currentSemester == null ? null : currentSemester.getName());

    if (currentUser.getRole() == Role.STUDENT) {
      context.put("scope", "SELF_ONLY");
      context.put(
          "courses",
          enrollments.findByStudentId(currentUser.getId()).stream()
              .filter(enrollment -> isInSemester(enrollment.getCourse(), currentSemester))
              .map(this::studentSummary)
              .toList());
    } else if (currentUser.getRole() == Role.LECTURER) {
      context.put("scope", "ASSIGNED_COURSES_ONLY");
      context.put(
          "courses",
          courses.findByLecturerId(currentUser.getId()).stream()
              .filter(course -> isInSemester(course, currentSemester))
              .map(this::lecturerCourseSummary)
              .toList());
    } else {
      context.put("scope", "NO_PERSONAL_ATTENDANCE_CONTEXT");
      context.put("courses", List.of());
    }

    try {
      return objectMapper.writeValueAsString(context);
    } catch (JsonProcessingException ex) {
      throw new IllegalStateException("Không thể chuẩn bị dữ liệu chuyên cần cho AI", ex);
    }
  }

  private Semester findCurrentSemester() {
    LocalDate today = LocalDate.now(CAMPUS_ZONE);
    return semesters.findAll().stream()
        .filter(semester -> semester.getStartDate() != null && semester.getEndDate() != null)
        .filter(
            semester ->
                !today.isBefore(semester.getStartDate()) && !today.isAfter(semester.getEndDate()))
        .max(java.util.Comparator.comparing(Semester::getStartDate))
        .orElse(null);
  }

  private boolean isInSemester(Course course, Semester semester) {
    return semester != null
        && course != null
        && course.getSemester() != null
        && semester.getId().equals(course.getSemester().getId());
  }

  private Map<String, Object> lecturerCourseSummary(Course course) {
    List<StudentEnrollment> courseEnrollments = enrollments.findByCourseId(course.getId());
    List<Map<String, Object>> studentSummaries =
        courseEnrollments.stream()
            .limit(MAX_LECTURER_STUDENTS_PER_COURSE)
            .map(this::studentSummary)
            .toList();

    long bannedStudents =
        courseEnrollments.stream().filter(StudentEnrollment::getExamBanned).count();
    long attendanceIssueStudents =
        studentSummaries.stream()
            .filter(summary -> "ATTENDANCE_ISSUE".equals(summary.get("riskLevel")))
            .count();

    Map<String, Object> result = courseIdentity(course);
    result.put("totalStudents", courseEnrollments.size());
    result.put("examBannedStudents", bannedStudents);
    result.put("attendanceIssueStudents", attendanceIssueStudents);
    result.put("students", studentSummaries);
    result.put("studentListTruncated", courseEnrollments.size() > MAX_LECTURER_STUDENTS_PER_COURSE);
    return result;
  }

  private Map<String, Object> studentSummary(StudentEnrollment enrollment) {
    Course course = enrollment.getCourse();
    User student = enrollment.getStudent();
    int heldSessions = sessions.findByCourseId(course.getId()).size();
    List<AttendanceRecord> studentRecords =
        records.findByStudentIdAndCourseId(student.getId(), course.getId());

    long present = countStatus(studentRecords, VerificationStatus.VERIFIED);
    long late = countStatus(studentRecords, VerificationStatus.LATE);
    long excused = countStatus(studentRecords, VerificationStatus.EXCUSED);
    long explicitlyAbsent = countStatus(studentRecords, VerificationStatus.ABSENT);
    long rejected =
        studentRecords.stream()
            .filter(
                record ->
                    record.getVerificationStatus() == VerificationStatus.REJECTED
                        || record.getVerificationStatus() == VerificationStatus.DUPLICATE)
            .count();
    long recordedSessions = present + late + excused + explicitlyAbsent + rejected;
    long absent = explicitlyAbsent + rejected + Math.max(0, heldSessions - recordedSessions);
    double attendanceScore = attendanceScore(student.getId(), course.getId());
    boolean examBanned = enrollment.getExamBanned();
    String riskLevel = examBanned ? "BANNED" : absent > 0 ? "ATTENDANCE_ISSUE" : "NORMAL";

    Map<String, Object> result = courseIdentity(course);
    result.put("studentId", student.getId());
    result.put("studentCode", student.getStudentCode());
    result.put("studentName", student.getName());
    result.put("heldSessions", heldSessions);
    result.put("presentSessions", present);
    result.put("lateSessions", late);
    result.put("excusedSessions", excused);
    result.put("absentSessions", absent);
    result.put("attendanceScore", attendanceScore);
    result.put("examBanned", examBanned);
    result.put("riskLevel", riskLevel);
    return result;
  }

  private Map<String, Object> courseIdentity(Course course) {
    Map<String, Object> result = new LinkedHashMap<>();
    result.put("courseId", course.getId());
    result.put("courseCode", course.getCode());
    result.put("courseName", course.getName());
    result.put("subjectName", course.getSubject() == null ? "" : course.getSubject().getName());
    result.put("semester", course.getSemester() == null ? "" : course.getSemester().getName());
    return result;
  }

  private double attendanceScore(Long studentId, Long courseId) {
    AttendanceScoreConfig config = scoreConfigs.findByCourseId(courseId).orElse(null);
    double defaultScore =
        config != null && config.getDefaultScore() != null ? config.getDefaultScore() : 10.0;
    List<AttendanceScore> studentScores =
        scores.findByStudentIdAndSession_Course_Id(studentId, courseId);
    double adjustments =
        studentScores.stream()
            .map(AttendanceScore::getScore)
            .filter(java.util.Objects::nonNull)
            .mapToDouble(Double::doubleValue)
            .sum();
    return Math.round(Math.max(0.0, Math.min(10.0, defaultScore + adjustments)) * 100.0) / 100.0;
  }

  private long countStatus(List<AttendanceRecord> source, VerificationStatus status) {
    return source.stream().filter(record -> record.getVerificationStatus() == status).count();
  }
}
