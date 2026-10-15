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
    public ResponseEntity<List<Map<String, Object>>> getAllSemesters() {
        List<Semester> list = semesterRepository.findAllByOrderByIdAsc();
        java.time.LocalDate today = java.time.LocalDate.now();

        // Find active semester matching today
        Semester activeMatch = list.stream()
                .filter(s -> s.getStartDate() != null && s.getEndDate() != null
                        && !today.isBefore(s.getStartDate()) && !today.isAfter(s.getEndDate()))
                .findFirst().orElse(null);

        // Fallback: if none matches today, pick the last non-expired one or the latest one
        if (activeMatch == null && !list.isEmpty()) {
            activeMatch = list.stream()
                    .filter(s -> s.getEndDate() != null && !today.isAfter(s.getEndDate()))
                    .findFirst()
                    .orElse(list.get(list.size() - 1));
        }

        final Long currentId = activeMatch != null ? activeMatch.getId() : null;

        List<Map<String, Object>> result = list.stream().map(s -> {
            Map<String, Object> map = new java.util.HashMap<>();
            map.put("id", s.getId());
            map.put("name", s.getName());
            map.put("startDate", s.getStartDate());
            map.put("endDate", s.getEndDate());
            map.put("isCurrent", currentId != null && currentId.equals(s.getId()));
            return map;
        }).collect(java.util.stream.Collectors.toList());

        return ResponseEntity.ok(result);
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
