package com.example.attendance.notification.repository;

import com.example.attendance.notification.entity.NotificationLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {

    List<NotificationLog> findByUserIdAndTypeNotOrderByCreatedAtDesc(Long userId, String excludedType, Pageable pageable);

    long countByUserIdAndIsReadFalseAndTypeNot(Long userId, String excludedType);

    Optional<NotificationLog> findByIdAndUserId(Long id, Long userId);

    @Modifying
    @Query("UPDATE NotificationLog n SET n.isRead = true WHERE n.userId = :userId AND n.isRead = false")
    int markAllAsReadByUserId(@Param("userId") Long userId);
}
