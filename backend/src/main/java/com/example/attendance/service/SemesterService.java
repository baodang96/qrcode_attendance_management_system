package com.example.attendance.service;

import com.example.attendance.config.CacheNames;
import com.example.attendance.entity.Semester;
import com.example.attendance.repository.SemesterRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Dịch vụ quản lý và cache danh mục học kỳ trên Redis (dữ liệu đọc rất nhiều, ít thay đổi).
 */
@Service
public class SemesterService {

    private final SemesterRepository semesterRepository;

    public SemesterService(SemesterRepository semesterRepository) {
        this.semesterRepository = semesterRepository;
    }

    /**
     * Lấy toàn bộ danh sách học kỳ sắp xếp theo ID tăng dần (được cache trên Redis).
     */
    @Cacheable(value = CacheNames.SEMESTERS, key = "'all'")
    public List<Semester> getAllSemestersOrdered() {
        return semesterRepository.findAllByOrderByIdAsc();
    }

    /**
     * Tạo mới học kỳ (nếu chưa tồn tại) và tự động xóa cache danh sách học kỳ trên Redis.
     */
    @Transactional
    @CacheEvict(value = CacheNames.SEMESTERS, allEntries = true)
    public Semester createSemester(String name, LocalDate startDate, LocalDate endDate) {
        Semester existing = semesterRepository.findByName(name).orElse(null);
        if (existing != null) {
            return existing;
        }
        Semester semester = new Semester(name, startDate, endDate);
        return semesterRepository.save(semester);
    }
}
