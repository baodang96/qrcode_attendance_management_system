package com.example.attendance.controller;

import com.example.attendance.entity.Semester;
import com.example.attendance.repository.SemesterRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import org.springframework.security.access.prepost.PreAuthorize;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/semesters")
public class SemesterController {

    private final SemesterRepository semesterRepository;

    public SemesterController(SemesterRepository semesterRepository) {
        this.semesterRepository = semesterRepository;
    }

    @GetMapping
    public ResponseEntity<List<Semester>> getAllSemesters() {
        return ResponseEntity.ok(semesterRepository.findAllByOrderByIdAsc());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Semester> createSemester(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String startDateStr = body.get("startDate");
        String endDateStr = body.get("endDate");

        java.time.LocalDate startDate = (startDateStr != null && !startDateStr.isBlank())
                ? java.time.LocalDate.parse(startDateStr) : java.time.LocalDate.now();
        java.time.LocalDate endDate = (endDateStr != null && !endDateStr.isBlank())
                ? java.time.LocalDate.parse(endDateStr) : startDate.plusMonths(4);

        Semester existing = semesterRepository.findByName(name).orElse(null);
        if (existing != null) {
            return ResponseEntity.ok(existing);
        }

        Semester semester = new Semester(name, startDate, endDate);
        return ResponseEntity.ok(semesterRepository.save(semester));
    }
}
