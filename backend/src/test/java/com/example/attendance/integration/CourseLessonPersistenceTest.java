package com.example.attendance.integration;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.service.CourseLessonService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@ActiveProfiles("test")
class CourseLessonPersistenceTest {

    private static final ZoneId VN = CourseLessonService.VN_ZONE;

    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private SemesterRepository semesterRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private CourseLessonRepository lessonRepository;
    @Autowired private StudyPeriodRepository studyPeriodRepository;
    @Autowired private ClassSessionRepository sessionRepository;
    @Autowired private AttendanceRecordRepository attendanceRecordRepository;
    @Autowired private StudentEnrollmentRepository enrollmentRepository;

    private CourseLessonService courseLessonService;
    private Course savedCourse;

    @BeforeEach
    void setUp() {
        Clock fixedClock = Clock.fixed(
                ZonedDateTime.of(LocalDate.of(2026, 9, 1), LocalTime.of(8, 0), VN).toInstant(), VN);
        courseLessonService = new CourseLessonService(
                lessonRepository, studyPeriodRepository, courseRepository,
                sessionRepository, attendanceRecordRepository, enrollmentRepository, fixedClock
        );

        Department dept = departmentRepository.save(new Department("CNTT", "Khoa CNTT"));
        Subject subject = subjectRepository.save(new Subject("CS201", "Lập Trình Web", dept, 3));
        Semester sem = semesterRepository.save(new Semester("HK1-2026-2027", LocalDate.of(2026, 8, 1), LocalDate.of(2026, 12, 31)));
        User lecturer = userRepository.save(new User("TS. A", "lec.test@iuh.edu.vn", "pass", Role.LECTURER, "Nam"));

        Course c = new Course(subject, "DHKTPM17A - Test", "CS201-01", sem, lecturer, 3);
        c.setTotalPeriods(9);
        savedCourse = courseRepository.save(c);
    }

    private static CourseLessonDto dto(LocalDate date, int start, int num) {
        CourseLessonDto d = new CourseLessonDto();
        d.setLessonDate(date);
        d.setStartPeriod(start);
        d.setNumPeriods(num);
        return d;
    }

    @Test
    @DisplayName("Integration H2: Tạo buổi học & đổi lịch chéo không vi phạm UNIQUE(course_id, lesson_order)")
    void createAndReorderLessonsWithoutUniqueConstraintViolation() {
        List<CourseLesson> created = courseLessonService.createLessonsForCourse(savedCourse, List.of(
                dto(LocalDate.of(2026, 9, 20), 1, 3),
                dto(LocalDate.of(2026, 9, 10), 1, 3),
                dto(LocalDate.of(2026, 9, 15), 1, 3)
        ));
        lessonRepository.flush();

        assertEquals(3, created.size());
        assertEquals(LocalDate.of(2026, 9, 10), created.get(0).getLessonDate());
        assertEquals(1, created.get(0).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 15), created.get(1).getLessonDate());
        assertEquals(2, created.get(1).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 20), created.get(2).getLessonDate());
        assertEquals(3, created.get(2).getLessonOrder());

        // Đổi Buổi 3 (20/09) lên sớm nhất (05/09, Tiết 7-9) -> kiểm tra 2-phase update trên DB thật (H2)
        Long lesson3Id = created.get(2).getId();
        List<CourseLessonDto> updated = courseLessonService.updateLessonSchedule(
                savedCourse.getId(), lesson3Id, LocalDate.of(2026, 9, 5), 7);

        assertEquals(3, updated.size());
        assertEquals(1, updated.get(0).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 5), updated.get(0).getLessonDate());
        assertEquals(7, updated.get(0).getStartPeriod());
        assertEquals(9, updated.get(0).getEndPeriod());

        assertEquals(2, updated.get(1).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 10), updated.get(1).getLessonDate());

        assertEquals(3, updated.get(2).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 15), updated.get(2).getLessonDate());
    }
}