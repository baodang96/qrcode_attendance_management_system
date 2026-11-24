package com.example.attendance.repository;

import com.example.attendance.entity.StudyPeriod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StudyPeriodRepository extends JpaRepository<StudyPeriod, Integer> {
    List<StudyPeriod> findAllByOrderByPeriodNumberAsc();
}
