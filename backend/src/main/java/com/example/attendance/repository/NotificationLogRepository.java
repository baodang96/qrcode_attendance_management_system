package com.example.attendance.repository;

import com.example.attendance.entity.NotificationLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {

    @Query("SELECT n FROM NotificationLog n WHERE n.user.id = :userId AND n.type != 'MESSAGE' " +
           "ORDER BY CASE WHEN n.type = 'SYSTEM' OR (n.dataJson LIKE '%\"senderRole\":\"ADMIN\"%') THEN 0 ELSE 1 END ASC, " +
           "n.createdAt DESC")
    List<NotificationLog> findNotificationsForUser(@Param("userId") Long userId, Pageable pageable);

    @Query("SELECT COUNT(n) FROM NotificationLog n WHERE n.user.id = :userId AND n.isRead = false AND n.type != 'MESSAGE'")
    long countUnreadNotifications(@Param("userId") Long userId);

    @Modifying
    @Query("UPDATE NotificationLog n SET n.isRead = true WHERE n.user.id = :userId AND n.isRead = false AND n.type != 'MESSAGE'")
    int markAllAsRead(@Param("userId") Long userId);

    @Modifying
    @Query("DELETE FROM NotificationLog n WHERE n.type = 'MESSAGE'")
    int deleteLegacyMessageLogs();
}
