package com.example.attendance.service;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.CourseLesson;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.StudyPeriod;
import com.example.attendance.entity.Subject;
import com.example.attendance.entity.User;
import com.example.attendance.entity.VerificationStatus;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseLessonRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.StudyPeriodRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.*;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CourseLessonServiceTest {

    private static final ZoneId VN = CourseLessonService.VN_ZONE;

    @Mock private CourseLessonRepository lessonRepository;
    @Mock private StudyPeriodRepository studyPeriodRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private ClassSessionRepository sessionRepository;
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    @Mock private StudentEnrollmentRepository enrollmentRepository;

    private CourseLessonService service;

    @BeforeEach
    void setUp() {
        // Default fixed clock: 2026-09-10 08:00 VN
        Clock fixedClock = Clock.fixed(vnInstant(2026, 9, 10, 8, 0), VN);
        service = new CourseLessonService(
                lessonRepository,
                studyPeriodRepository,
                courseRepository,
                sessionRepository,
                attendanceRecordRepository,
                enrollmentRepository,
                fixedClock
        );
    }

    private static Instant vnInstant(int y, int m, int d, int hh, int mm) {
        return ZonedDateTime.of(LocalDate.of(y, m, d), LocalTime.of(hh, mm), VN).toInstant();
    }

    private static Course makeCourse(Long id, int totalSessions, int totalPeriods) {
        Course c = new Course();
        c.setId(id);
        c.setName("DHKTPM17A - Nhóm 1");
        c.setTotalSessions(totalSessions);
        c.setTotalPeriods(totalPeriods);
        c.setStatus(true);
        c.setIsActive(true);
        return c;
    }

    private static CourseLessonDto makeLessonDto(LocalDate date, int startPeriod, int numPeriods) {
        CourseLessonDto dto = new CourseLessonDto();
        dto.setLessonDate(date);
        dto.setStartPeriod(startPeriod);
        dto.setNumPeriods(numPeriods);
        return dto;
    }

    @Nested
    @DisplayName("1. Khung 16 tiết học chuẩn (test/thoi-gian-hoc.md)")
    class StudyPeriodsTests {

        @Test
        @DisplayName("Tất cả 16 tiết học khớp hoàn toàn về giờ bắt đầu, giờ kết thúc và ca học")
        void all16PeriodsMatchSpecification() {
            when(studyPeriodRepository.findAllByOrderByPeriodNumberAsc()).thenReturn(Collections.emptyList());

            List<StudyPeriod> periods = service.getAllStudyPeriods();
            assertEquals(16, periods.size());

            Object[][] expected = {
                    // Sáng
                    {1, "SANG", LocalTime.of(6, 30), LocalTime.of(7, 20)},
                    {2, "SANG", LocalTime.of(7, 20), LocalTime.of(8, 10)},
                    {3, "SANG", LocalTime.of(8, 10), LocalTime.of(9, 0)},
                    {4, "SANG", LocalTime.of(9, 10), LocalTime.of(10, 0)},
                    {5, "SANG", LocalTime.of(10, 0), LocalTime.of(10, 50)},
                    {6, "SANG", LocalTime.of(10, 50), LocalTime.of(11, 40)},
                    // Chiều
                    {7, "CHIEU", LocalTime.of(12, 30), LocalTime.of(13, 20)},
                    {8, "CHIEU", LocalTime.of(13, 20), LocalTime.of(14, 10)},
                    {9, "CHIEU", LocalTime.of(14, 10), LocalTime.of(15, 0)},
                    {10, "CHIEU", LocalTime.of(15, 10), LocalTime.of(16, 0)},
                    {11, "CHIEU", LocalTime.of(16, 0), LocalTime.of(16, 50)},
                    {12, "CHIEU", LocalTime.of(16, 50), LocalTime.of(17, 40)},
                    // Tối
                    {13, "TOI", LocalTime.of(18, 0), LocalTime.of(18, 50)},
                    {14, "TOI", LocalTime.of(18, 50), LocalTime.of(19, 40)},
                    {15, "TOI", LocalTime.of(19, 50), LocalTime.of(20, 40)},
                    {16, "TOI", LocalTime.of(20, 40), LocalTime.of(21, 30)}
            };

            for (int i = 0; i < expected.length; i++) {
                StudyPeriod sp = periods.get(i);
                assertEquals(expected[i][0], sp.getPeriodNumber(), "Sai số tiết tại index " + i);
                assertEquals(expected[i][1], sp.getShift(), "Sai ca học tại tiết " + (i + 1));
                assertEquals(expected[i][2], sp.getStartTime(), "Sai giờ bắt đầu tại tiết " + (i + 1));
                assertEquals(expected[i][3], sp.getEndTime(), "Sai giờ kết thúc tại tiết " + (i + 1));
            }
        }
    }

    @Nested
    @DisplayName("2. Tạo lớp mới kèm danh sách buổi học (createLessonsForCourse)")
    class CreateLessonsTests {

        @Test
        @DisplayName("Hợp lệ: 10 buổi, 30 tiết (3 tiết/buổi), tự động sắp xếp tăng dần theo ngày & tiết")
        void valid10Sessions30PeriodsSortedAutomatically() {
            Course course = makeCourse(1L, 10, 30);
            List<CourseLessonDto> input = new ArrayList<>();
            // Cố tình đưa thứ tự lộn xộn (ngày muộn trước, cùng ngày tiết sau trước)
            input.add(makeLessonDto(LocalDate.of(2026, 9, 25), 7, 3));
            input.add(makeLessonDto(LocalDate.of(2026, 9, 15), 4, 3)); // cùng ngày 15/09 nhưng tiết 4-6
            input.add(makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3)); // cùng ngày 15/09 nhưng tiết 1-3
            for (int i = 0; i < 7; i++) {
                input.add(makeLessonDto(LocalDate.of(2026, 10, 1 + i * 3), 1, 3));
            }

            when(lessonRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

            List<CourseLesson> saved = service.createLessonsForCourse(course, input);
            assertEquals(10, saved.size());

            // Kiểm tra thứ tự sau sắp xếp
            assertEquals(1, saved.get(0).getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 15), saved.get(0).getLessonDate());
            assertEquals(1, saved.get(0).getStartPeriod());
            assertEquals(3, saved.get(0).getEndPeriod());

            assertEquals(2, saved.get(1).getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 15), saved.get(1).getLessonDate());
            assertEquals(4, saved.get(1).getStartPeriod());
            assertEquals(6, saved.get(1).getEndPeriod());

            assertEquals(3, saved.get(2).getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 25), saved.get(2).getLessonDate());
            assertEquals(7, saved.get(2).getStartPeriod());
            assertEquals(9, saved.get(2).getEndPeriod());

            assertEquals(10, saved.get(9).getLessonOrder());
            assertEquals(LocalDate.of(2026, 10, 19), saved.get(9).getLessonDate());
        }

        @Test
        @DisplayName("Chặn khi sai số lượng buổi học so với totalSessions của lớp")
        void rejectWrongSessionCount() {
            Course course = makeCourse(1L, 10, 30);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3),
                    makeLessonDto(LocalDate.of(2026, 9, 16), 1, 3)
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("không khớp với Tổng số buổi học"));
        }

        @Test
        @DisplayName("Chặn khi sai tổng số tiết học so với totalPeriods của lớp")
        void rejectWrongTotalPeriods() {
            Course course = makeCourse(1L, 2, 6);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3),
                    makeLessonDto(LocalDate.of(2026, 9, 16), 1, 2) // tổng = 5 != 6
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("Tổng số tiết học trong lịch"));
        }

        @Test
        @DisplayName("Chặn khi tiết kết thúc vượt quá Tiết 16")
        void rejectEndPeriodExceeding16() {
            Course course = makeCourse(1L, 1, 3);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 15, 3) // 15 + 3 - 1 = 17 > 16
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vượt quá Tiết 16"));
        }

        @Test
        @DisplayName("Chặn khi trùng khung giờ trong cùng một ngày (kể cả chạm biên tiết 3)")
        void rejectOverlappingLessonsSameDay() {
            Course course = makeCourse(1L, 2, 6);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3), // Tiết 1-3
                    makeLessonDto(LocalDate.of(2026, 9, 15), 3, 3)  // Tiết 3-5 (trùng tiết 3)
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("bị trùng khung giờ"));
        }

        @Test
        @DisplayName("Chặn khi danh sách buổi học rỗng hoặc null")
        void rejectEmptyOrNullLessons() {
            Course course = makeCourse(1L, 10, 30);
            assertThrows(IllegalArgumentException.class, () -> service.createLessonsForCourse(course, null));
            assertThrows(IllegalArgumentException.class, () -> service.createLessonsForCourse(course, List.of()));
        }

        // ==================== M3: RÀNG BUỘC 1 BUỔI HỌC CHỈ TỒN TẠI TRONG 1 CA ====================

        @Test
        @DisplayName("M3 (createLessonsForCourse): Ca Sáng Tiết 1+6, Ca Chiều Tiết 7+6, Ca Tối Tiết 13+4 đều hợp lệ")
        void allowMaxPeriodsWithinSingleShiftOnCreate() {
            Course course = makeCourse(1L, 3, 16); // 6 + 6 + 4 = 16 tiết
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 6),  // Sáng: Tiết 1-6
                    makeLessonDto(LocalDate.of(2026, 9, 16), 7, 6),  // Chiều: Tiết 7-12
                    makeLessonDto(LocalDate.of(2026, 9, 17), 13, 4)  // Tối: Tiết 13-16
            );

            when(lessonRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

            List<CourseLesson> saved = service.createLessonsForCourse(course, input);
            assertEquals(3, saved.size());
            assertEquals(1, saved.get(0).getStartPeriod());
            assertEquals(6, saved.get(0).getEndPeriod());
            assertEquals(7, saved.get(1).getStartPeriod());
            assertEquals(12, saved.get(1).getEndPeriod());
            assertEquals(13, saved.get(2).getStartPeriod());
            assertEquals(16, saved.get(2).getEndPeriod());
        }

        @Test
        @DisplayName("M3 (createLessonsForCourse): Chặn Ca Sáng vắt sang Ca Chiều (Tiết 5 + 3 tiết -> Tiết 7)")
        void rejectMorningCrossingIntoAfternoonOnCreate() {
            Course course = makeCourse(1L, 1, 3);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 5, 3) // Tiết 5-7 (vắt Sáng -> Chiều)
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vắt qua nhiều ca học"));
        }

        @Test
        @DisplayName("M3 (createLessonsForCourse): Chặn Ca Chiều vắt sang Ca Tối (Tiết 11 + 3 tiết -> Tiết 13)")
        void rejectAfternoonCrossingIntoEveningOnCreate() {
            Course course = makeCourse(1L, 1, 3);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 11, 3) // Tiết 11-13 (vắt Chiều -> Tối)
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vắt qua nhiều ca học"));
        }

        @Test
        @DisplayName("M3 (createLessonsForCourse): Chặn Ca Tối vượt quá 4 tiết (Tiết 13 + 5 tiết -> Tiết 17)")
        void rejectEveningExceeding4PeriodsOnCreate() {
            Course course = makeCourse(1L, 1, 5);
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 13, 5) // Tiết 13-17 > 16
            );

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vượt quá Tiết 16"));
        }
    }

    @Nested
    @DisplayName("3. Admin chỉnh sửa buổi học (updateLessonSchedule)")
    class UpdateLessonScheduleTests {

        @Test
        @DisplayName("Chỉnh sửa buổi chưa diễn ra: tính lại tiết kết thúc và tự động sắp xếp lại lessonOrder")
        void editUpcomingLessonRecalculatesEndPeriodAndReorders() {
            // Clock = 2026-09-10 08:00 VN
            Course course = makeCourse(1L, 3, 9);
            CourseLesson l1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 12), 3, 1); l1.setId(101L);
            CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 19), 3, 1); l2.setId(102L);
            CourseLesson l3 = new CourseLesson(course, 3, LocalDate.of(2026, 9, 26), 3, 1); l3.setId(103L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(103L)).thenReturn(Optional.of(l3));
            when(sessionRepository.existsByLessonId(103L)).thenReturn(false);
            List<CourseLesson> all = new ArrayList<>(List.of(l1, l2, l3));
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(all);
            when(sessionRepository.findByCourseId(1L)).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(1L)).thenReturn(30L);

            // Đưa Buổi 3 (26/09) lên sớm nhất: 11/09 Tiết 7 (7..9)
            List<CourseLessonDto> result = service.updateLessonSchedule(1L, 103L, LocalDate.of(2026, 9, 11), 7);

            // l3 trở thành Buổi 1, l1 -> Buổi 2, l2 -> Buổi 3
            assertEquals(1, l3.getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 11), l3.getLessonDate());
            assertEquals(7, l3.getStartPeriod());
            assertEquals(9, l3.getEndPeriod());

            assertEquals(2, l1.getLessonOrder());
            assertEquals(3, l2.getLessonOrder());

            // Kiểm tra saveAll & flush được gọi 2 pha để tránh unique constraint violation
            verify(lessonRepository, times(2)).saveAll(anyList());
            verify(lessonRepository, times(2)).flush();
            assertEquals(3, result.size());
        }

        @Test
        @DisplayName("H4: Chặn chỉnh sửa buổi học trên lớp đã kết thúc (isActive == false)")
        void blockEditOnInactiveEndedCourse() {
            Course endedCourse = makeCourse(1L, 1, 3);
            endedCourse.setIsActive(false);
            CourseLesson futureLesson = new CourseLesson(endedCourse, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(endedCourse));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));

            IllegalStateException ex = assertThrows(IllegalStateException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 25), 1));
            assertTrue(ex.getMessage().contains("Lớp học phần đã kết thúc"));
            verify(lessonRepository, never()).save(any());
        }

        @Test
        @DisplayName("Khóa không cho chỉnh sửa buổi học đã diễn ra (kể cả chưa tạo mã QR)")
        void lockEditForPastOrStartedLessonWithoutQr() {
            // Clock = 2026-09-10 08:00 VN
            // Buổi học ngày 2026-09-10 Tiết 1-3 (06:30 - 09:00) -> đang diễn ra (now >= 06:30)
            Course course = makeCourse(1L, 1, 3);
            CourseLesson startedLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);
            startedLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(startedLesson));

            IllegalStateException ex = assertThrows(IllegalStateException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 20), 1));
            assertTrue(ex.getMessage().contains("đã diễn ra nên bị khóa"));
        }

        @Test
        @DisplayName("Khóa không cho chỉnh sửa buổi học đã có phiên QR")
        void lockEditForLessonWithExistingQrSession() {
            Course course = makeCourse(1L, 1, 3);
            CourseLesson futureLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));
            when(sessionRepository.existsByLessonId(101L)).thenReturn(true);

            IllegalStateException ex = assertThrows(IllegalStateException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 25), 1));
            assertTrue(ex.getMessage().contains("đã diễn ra nên bị khóa"));
        }

        @Test
        @DisplayName("Chặn sửa ngày mới về quá khứ hoặc thời điểm hiện tại")
        void blockEditingToPastTime() {
            // Clock = 2026-09-10 08:00 VN
            Course course = makeCourse(1L, 1, 3);
            CourseLesson futureLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));
            when(sessionRepository.existsByLessonId(101L)).thenReturn(false);

            // Chuyển về ngày 2026-09-09 (quá khứ)
            IllegalArgumentException ex1 = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 9), 1));
            assertTrue(ex1.getMessage().contains("tương lai"));

            // Chuyển về hôm nay 2026-09-10 Tiết 1 (06:30 < 08:00)
            IllegalArgumentException ex2 = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 10), 1));
            assertTrue(ex2.getMessage().contains("tương lai"));
        }

        @Test
        @DisplayName("Chặn sửa tiết bắt đầu khiến tiết kết thúc vượt Tiết 16")
        void blockEditingExceedingPeriod16() {
            Course course = makeCourse(1L, 1, 3);
            CourseLesson futureLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));
            when(sessionRepository.existsByLessonId(101L)).thenReturn(false);

            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 20), 15)); // 15+3-1=17
            assertTrue(ex.getMessage().contains("vượt quá Tiết 16"));
        }

        @Test
        @DisplayName("Chặn sửa trùng khung giờ với buổi khác trong cùng ngày")
        void blockEditingOverlappingAnotherLesson() {
            Course course = makeCourse(1L, 2, 6);
            CourseLesson l1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 15), 3, 1); l1.setId(101L); // Tiết 1-3
            CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 20), 3, 1); l2.setId(102L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(102L)).thenReturn(Optional.of(l2));
            when(sessionRepository.existsByLessonId(102L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(List.of(l1, l2));

            // Đổi l2 sang 15/09 Tiết 2-4 -> trùng với l1 (Tiết 1-3)
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 102L, LocalDate.of(2026, 9, 15), 2));
            assertTrue(ex.getMessage().contains("bị trùng với Buổi 1"));
        }

        // ==================== M3 (updateLessonSchedule): RÀNG BUỘC 1 CA ====================

        @Test
        @DisplayName("M3 (updateLessonSchedule): Hợp lệ khi đổi sang Ca Sáng (1+6), Ca Chiều (7+6), Ca Tối (13+4)")
        void allowSingleShiftMaxPeriodsOnUpdate() {
            Course course = makeCourse(1L, 1, 6);
            CourseLesson lesson6 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 6, 1);
            lesson6.setId(201L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(201L)).thenReturn(Optional.of(lesson6));
            when(sessionRepository.existsByLessonId(201L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(new ArrayList<>(List.of(lesson6)));
            when(sessionRepository.findByCourseId(1L)).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(1L)).thenReturn(10L);

            // Đổi sang Ca Sáng Tiết 1..6
            service.updateLessonSchedule(1L, 201L, LocalDate.of(2026, 9, 21), 1);
            assertEquals(1, lesson6.getStartPeriod());
            assertEquals(6, lesson6.getEndPeriod());

            // Đổi sang Ca Chiều Tiết 7..12
            service.updateLessonSchedule(1L, 201L, LocalDate.of(2026, 9, 22), 7);
            assertEquals(7, lesson6.getStartPeriod());
            assertEquals(12, lesson6.getEndPeriod());

            // Buổi 4 tiết đổi sang Ca Tối Tiết 13..16
            CourseLesson lesson4 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 23), 4, 1);
            lesson4.setId(202L);
            when(lessonRepository.findById(202L)).thenReturn(Optional.of(lesson4));
            when(sessionRepository.existsByLessonId(202L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(new ArrayList<>(List.of(lesson4)));

            service.updateLessonSchedule(1L, 202L, LocalDate.of(2026, 9, 24), 13);
            assertEquals(13, lesson4.getStartPeriod());
            assertEquals(16, lesson4.getEndPeriod());
        }

        @Test
        @DisplayName("M3 (updateLessonSchedule): Chặn đổi lịch vắt ca Sáng->Chiều (5+3), Chiều->Tối (11+3), Tối vượt 4 tiết (13+5)")
        void rejectCrossShiftAndEveningOverflowOnUpdate() {
            Course course = makeCourse(1L, 1, 3);
            CourseLesson lesson3 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            lesson3.setId(301L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(301L)).thenReturn(Optional.of(lesson3));
            when(sessionRepository.existsByLessonId(301L)).thenReturn(false);

            // Sáng -> Chiều: Tiết 5 + 3 tiết (5..7)
            IllegalArgumentException exMorning = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 301L, LocalDate.of(2026, 9, 21), 5));
            assertTrue(exMorning.getMessage().contains("vắt qua nhiều ca học"));

            // Chiều -> Tối: Tiết 11 + 3 tiết (11..13)
            IllegalArgumentException exAfternoon = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 301L, LocalDate.of(2026, 9, 21), 11));
            assertTrue(exAfternoon.getMessage().contains("vắt qua nhiều ca học"));

            // Tối vượt 4 tiết: buổi 5 tiết đặt ở Tiết 13 (13..17)
            CourseLesson lesson5 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 5, 1);
            lesson5.setId(302L);
            when(lessonRepository.findById(302L)).thenReturn(Optional.of(lesson5));
            when(sessionRepository.existsByLessonId(302L)).thenReturn(false);

            IllegalArgumentException exEvening = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 302L, LocalDate.of(2026, 9, 21), 13));
            assertTrue(exEvening.getMessage().contains("vượt quá Tiết 16"));
        }
    }

    @Nested
    @DisplayName("4. Kiểm tra điều kiện gia hạn đi trễ & trạng thái DTO")
    class ReopenConditionAndDtoTests {

        @Test
        @DisplayName("canSessionReopenWithinLesson kiểm tra đúng đủ 4 điều kiện")
        void canSessionReopenWithinLessonChecksAllConstraints() {
            Course course = makeCourse(1L, 1, 3);
            // Tiết 1-3: 06:30 - 09:00
            CourseLesson lesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);

            ClassSession s = new ClassSession();
            s.setLesson(lesson);
            s.setStatus(SessionStatus.EXPIRED);
            s.setStartedAt(vnInstant(2026, 9, 10, 7, 0));

            // 1. Hợp lệ: 07:45 (< 08:00 và <= 09:00)
            assertTrue(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 7, 45)));

            // 2. Quá 1 giờ kể từ startedAt: 08:00 (đúng mốc +1h -> không trước 1h) & 08:01
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 8, 0)));
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 8, 1)));

            // 3. Quá giờ kết thúc buổi học dù chưa đủ 1 giờ từ startedAt
            s.setStartedAt(vnInstant(2026, 9, 10, 8, 30));
            assertTrue(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 9, 0))); // biên cuối buổi
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 9, 1))); // quá giờ buổi

            // 4. Đã từng gia hạn 1 lần
            s.setReopenedAt(vnInstant(2026, 9, 10, 8, 45));
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 8, 50)));
        }

        @Test
        @DisplayName("toDto trả về đúng trạng thái UPCOMING/IN_PROGRESS/MISSED/COMPLETED và cờ editable")
        void toDtoStatusAndEditableFlag() {
            Course course = makeCourse(1L, 1, 3);
            CourseLesson lesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1); // 06:30 - 09:00
            lesson.setId(10L);

            CourseLessonDto upcoming = service.toDto(lesson, null, 20, vnInstant(2026, 9, 10, 6, 29));
            assertEquals("UPCOMING", upcoming.getStatus());
            assertTrue(upcoming.isEditable());

            CourseLessonDto inProgress = service.toDto(lesson, null, 20, vnInstant(2026, 9, 10, 7, 0));
            assertEquals("IN_PROGRESS", inProgress.getStatus());
            assertFalse(inProgress.isEditable());

            CourseLessonDto missed = service.toDto(lesson, null, 20, vnInstant(2026, 9, 10, 9, 1));
            assertEquals("MISSED", missed.getStatus());
            assertFalse(missed.isEditable());
        }
    }

    @Nested
    @DisplayName("5. Lấy lịch học / giảng dạy tổng hợp (/api/schedule)")
    class ScheduleForUserTests {

        @Test
        @DisplayName("Giảng viên nhận đủ thông tin môn học, cờ canCreateQr đúng giờ và session đã tạo")
        void lecturerScheduleIncludesAllCoursesAndCanCreateQr() {
            Subject subj = new Subject();
            subj.setCode("CS201");
            subj.setName("Lập Trình Web");

            User lecturer = new User();
            lecturer.setId(1L);
            lecturer.setName("TS. Nguyễn Văn A");

            Semester sem = new Semester();
            sem.setName("HK1-2026-2027");

            Course c = makeCourse(10L, 15, 45);
            c.setCode("CS201-01");
            c.setSubject(subj);
            c.setLecturer(lecturer);
            c.setSemester(sem);

            // Clock mặc định setUp là 2026-09-10 08:00 VN -> Buổi 1 (06:30-09:00) đang diễn ra
            CourseLesson activeLesson = new CourseLesson(c, 1, LocalDate.of(2026, 9, 10), 3, 1);
            activeLesson.setId(101L);

            CourseLesson upcomingLesson = new CourseLesson(c, 2, LocalDate.of(2026, 9, 17), 3, 1);
            upcomingLesson.setId(102L);

            when(courseRepository.findByLecturerId(1L)).thenReturn(List.of(c));
            when(lessonRepository.findByCourseIdInOrderByLessonDateAscStartPeriodAsc(List.of(10L)))
                    .thenReturn(List.of(activeLesson, upcomingLesson));
            when(sessionRepository.findByCourseIdIn(List.of(10L))).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(10L)).thenReturn(45L);

            List<CourseLessonDto> result = service.getScheduleForUser(1L, "ROLE_LECTURER", null, null, null);
            assertEquals(2, result.size());

            CourseLessonDto first = result.get(0);
            assertEquals("Lập Trình Web", first.getSubjectName());
            assertEquals("DHKTPM17A - Nhóm 1", first.getCourseName());
            assertEquals("TS. Nguyễn Văn A", first.getLecturerName());
            assertEquals("HK1-2026-2027", first.getSemesterName());
            assertEquals(45L, first.getEnrolledCount());
            assertEquals(Boolean.TRUE, first.getCanCreateQr());

            CourseLessonDto second = result.get(1);
            assertEquals(Boolean.FALSE, second.getCanCreateQr());
        }

        @Test
        @DisplayName("Sinh viên nhận trạng thái điểm danh cá nhân VERIFIED, ABSENT và NONE chính xác theo từng buổi")
        void studentSchedulePopulatesAttendanceStatuses() {
            Course c = makeCourse(20L, 15, 45);

            CourseLesson lessonVerified = new CourseLesson(c, 1, LocalDate.of(2026, 9, 3), 3, 1);
            lessonVerified.setId(201L);
            ClassSession s1 = new ClassSession();
            s1.setId(501L);
            s1.setCourse(c);
            s1.setLesson(lessonVerified);
            s1.setStatus(SessionStatus.CLOSED);

            CourseLesson lessonAbsent = new CourseLesson(c, 2, LocalDate.of(2026, 9, 8), 3, 1);
            lessonAbsent.setId(202L);
            ClassSession s2 = new ClassSession();
            s2.setId(502L);
            s2.setCourse(c);
            s2.setLesson(lessonAbsent);
            s2.setStatus(SessionStatus.CLOSED);

            CourseLesson lessonBlank = new CourseLesson(c, 3, LocalDate.of(2026, 9, 10), 3, 1);
            lessonBlank.setId(203L);

            StudentEnrollment enrollment = new StudentEnrollment();
            enrollment.setCourse(c);

            AttendanceRecord rec = new AttendanceRecord();
            rec.setSession(s1);
            rec.setVerificationStatus(VerificationStatus.VERIFIED);
            rec.setScannedAt(vnInstant(2026, 9, 3, 6, 45));

            when(enrollmentRepository.findByStudentId(4L)).thenReturn(List.of(enrollment));
            when(lessonRepository.findByCourseIdInOrderByLessonDateAscStartPeriodAsc(List.of(20L)))
                    .thenReturn(List.of(lessonVerified, lessonAbsent, lessonBlank));
            when(sessionRepository.findByCourseIdIn(List.of(20L))).thenReturn(List.of(s1, s2));
            when(enrollmentRepository.countByCourseId(20L)).thenReturn(30L);
            when(attendanceRecordRepository.findByStudentId(4L)).thenReturn(List.of(rec));

            List<CourseLessonDto> result = service.getScheduleForUser(4L, "ROLE_STUDENT", null, null, null);
            assertEquals(3, result.size());
            assertEquals("VERIFIED", result.get(0).getMyAttendanceStatus());
            assertNotNull(result.get(0).getMyScannedAt());
            assertEquals("ABSENT", result.get(1).getMyAttendanceStatus());
            assertEquals("NONE", result.get(2).getMyAttendanceStatus());
        }
    }
}