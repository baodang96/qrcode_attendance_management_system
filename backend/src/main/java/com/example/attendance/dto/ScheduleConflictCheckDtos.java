package com.example.attendance.dto;

import java.time.LocalDate;
import java.util.List;

/**
 * Các DTO phục vụ kiểm tra trùng lịch giảng viên và trùng lịch học sinh viên.
 */
public class ScheduleConflictCheckDtos {

    public static class LecturerClassCheckItem {
        private String rowKey;
        private String className;
        private Long lecturerId;
        private Long excludeCourseId;
        private List<CourseLessonDto> lessons;

        public LecturerClassCheckItem() {}

        public String getRowKey() { return rowKey; }
        public void setRowKey(String rowKey) { this.rowKey = rowKey; }

        public String getClassName() { return className; }
        public void setClassName(String className) { this.className = className; }

        public Long getLecturerId() { return lecturerId; }
        public void setLecturerId(Long lecturerId) { this.lecturerId = lecturerId; }

        public Long getExcludeCourseId() { return excludeCourseId; }
        public void setExcludeCourseId(Long excludeCourseId) { this.excludeCourseId = excludeCourseId; }

        public List<CourseLessonDto> getLessons() { return lessons; }
        public void setLessons(List<CourseLessonDto> lessons) { this.lessons = lessons; }
    }

    public static class LecturerConflictCheckRequest {
        private List<LecturerClassCheckItem> classes;

        public LecturerConflictCheckRequest() {}

        public List<LecturerClassCheckItem> getClasses() { return classes; }
        public void setClasses(List<LecturerClassCheckItem> classes) { this.classes = classes; }
    }

    public static class LecturerConflictDto {
        private String rowKey;
        private Integer lessonIndex;
        private LocalDate lessonDate;
        private Integer startPeriod;
        private Integer endPeriod;
        private Long lecturerId;
        private String lecturerName;
        private String conflictCourseName;
        private String conflictSubjectName;
        private Integer conflictStartPeriod;
        private Integer conflictEndPeriod;
        private String conflictSource;
        private String message;

        public LecturerConflictDto() {}

        public String getRowKey() { return rowKey; }
        public void setRowKey(String rowKey) { this.rowKey = rowKey; }

        public Integer getLessonIndex() { return lessonIndex; }
        public void setLessonIndex(Integer lessonIndex) { this.lessonIndex = lessonIndex; }

        public LocalDate getLessonDate() { return lessonDate; }
        public void setLessonDate(LocalDate lessonDate) { this.lessonDate = lessonDate; }

        public Integer getStartPeriod() { return startPeriod; }
        public void setStartPeriod(Integer startPeriod) { this.startPeriod = startPeriod; }

        public Integer getEndPeriod() { return endPeriod; }
        public void setEndPeriod(Integer endPeriod) { this.endPeriod = endPeriod; }

        public Long getLecturerId() { return lecturerId; }
        public void setLecturerId(Long lecturerId) { this.lecturerId = lecturerId; }

        public String getLecturerName() { return lecturerName; }
        public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }

        public String getConflictCourseName() { return conflictCourseName; }
        public void setConflictCourseName(String conflictCourseName) { this.conflictCourseName = conflictCourseName; }

        public String getConflictSubjectName() { return conflictSubjectName; }
        public void setConflictSubjectName(String conflictSubjectName) { this.conflictSubjectName = conflictSubjectName; }

        public Integer getConflictStartPeriod() { return conflictStartPeriod; }
        public void setConflictStartPeriod(Integer conflictStartPeriod) { this.conflictStartPeriod = conflictStartPeriod; }

        public Integer getConflictEndPeriod() { return conflictEndPeriod; }
        public void setConflictEndPeriod(Integer conflictEndPeriod) { this.conflictEndPeriod = conflictEndPeriod; }

        public String getConflictSource() { return conflictSource; }
        public void setConflictSource(String conflictSource) { this.conflictSource = conflictSource; }

        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
    }

    public static class StudentClassCheckItem {
        private String rowKey;
        private String className;
        private String subjectName;
        private List<CourseLessonDto> lessons;
        private List<StudentImportDto> students;

        public StudentClassCheckItem() {}

        public String getRowKey() { return rowKey; }
        public void setRowKey(String rowKey) { this.rowKey = rowKey; }

        public String getClassName() { return className; }
        public void setClassName(String className) { this.className = className; }

        public String getSubjectName() { return subjectName; }
        public void setSubjectName(String subjectName) { this.subjectName = subjectName; }

        public List<CourseLessonDto> getLessons() { return lessons; }
        public void setLessons(List<CourseLessonDto> lessons) { this.lessons = lessons; }

        public List<StudentImportDto> getStudents() { return students; }
        public void setStudents(List<StudentImportDto> students) { this.students = students; }
    }

    public static class StudentScheduleConflictCheckRequest {
        private Long courseId;
        private List<StudentImportDto> students;
        private List<StudentClassCheckItem> classes;

        public StudentScheduleConflictCheckRequest() {}

        public Long getCourseId() { return courseId; }
        public void setCourseId(Long courseId) { this.courseId = courseId; }

        public List<StudentImportDto> getStudents() { return students; }
        public void setStudents(List<StudentImportDto> students) { this.students = students; }

        public List<StudentClassCheckItem> getClasses() { return classes; }
        public void setClasses(List<StudentClassCheckItem> classes) { this.classes = classes; }
    }

    public static class StudentScheduleConflictDetailDto {
        private LocalDate lessonDate;
        private Integer targetStartPeriod;
        private Integer targetEndPeriod;
        private Integer conflictStartPeriod;
        private Integer conflictEndPeriod;
        private String conflictCourseName;
        private String conflictSubjectName;
        private String source;

        public StudentScheduleConflictDetailDto() {}

        public LocalDate getLessonDate() { return lessonDate; }
        public void setLessonDate(LocalDate lessonDate) { this.lessonDate = lessonDate; }

        public Integer getTargetStartPeriod() { return targetStartPeriod; }
        public void setTargetStartPeriod(Integer targetStartPeriod) { this.targetStartPeriod = targetStartPeriod; }

        public Integer getTargetEndPeriod() { return targetEndPeriod; }
        public void setTargetEndPeriod(Integer targetEndPeriod) { this.targetEndPeriod = targetEndPeriod; }

        public Integer getConflictStartPeriod() { return conflictStartPeriod; }
        public void setConflictStartPeriod(Integer conflictStartPeriod) { this.conflictStartPeriod = conflictStartPeriod; }

        public Integer getConflictEndPeriod() { return conflictEndPeriod; }
        public void setConflictEndPeriod(Integer conflictEndPeriod) { this.conflictEndPeriod = conflictEndPeriod; }

        public String getConflictCourseName() { return conflictCourseName; }
        public void setConflictCourseName(String conflictCourseName) { this.conflictCourseName = conflictCourseName; }

        public String getConflictSubjectName() { return conflictSubjectName; }
        public void setConflictSubjectName(String conflictSubjectName) { this.conflictSubjectName = conflictSubjectName; }

        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
    }

    public static class StudentScheduleConflictDto {
        private String rowKey;
        private Integer studentIndex;
        private String studentId;
        private String studentName;
        private String email;
        private List<String> conflictingSubjects;
        private String message;
        private List<StudentScheduleConflictDetailDto> details;

        public StudentScheduleConflictDto() {}

        public String getRowKey() { return rowKey; }
        public void setRowKey(String rowKey) { this.rowKey = rowKey; }

        public Integer getStudentIndex() { return studentIndex; }
        public void setStudentIndex(Integer studentIndex) { this.studentIndex = studentIndex; }

        public String getStudentId() { return studentId; }
        public void setStudentId(String studentId) { this.studentId = studentId; }

        public String getStudentName() { return studentName; }
        public void setStudentName(String studentName) { this.studentName = studentName; }

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public List<String> getConflictingSubjects() { return conflictingSubjects; }
        public void setConflictingSubjects(List<String> conflictingSubjects) { this.conflictingSubjects = conflictingSubjects; }

        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }

        public List<StudentScheduleConflictDetailDto> getDetails() { return details; }
        public void setDetails(List<StudentScheduleConflictDetailDto> details) { this.details = details; }
    }
}
