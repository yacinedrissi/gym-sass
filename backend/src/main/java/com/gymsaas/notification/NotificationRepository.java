package com.gymsaas.notification;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {

    List<Notification> findByMemberIdOrderByCreatedAtDesc(UUID memberId);

    @Query("""
            SELECT n FROM Notification n
            WHERE (:status IS NULL OR n.status = :status)
            AND (:kind IS NULL OR n.kind = :kind)
            AND (:memberId IS NULL OR n.memberId = :memberId)
            ORDER BY n.createdAt DESC
            """)
    Page<Notification> search(@Param("status") Notification.Status status,
                              @Param("kind") Notification.Kind kind,
                              @Param("memberId") UUID memberId,
                              Pageable pageable);

    /** Counts how many non-failed notifications of a kind have already been sent
     *  to a member after a cutoff (for de-duplication of expiry warnings). */
    @Query("""
            SELECT COUNT(n) FROM Notification n
            WHERE n.memberId = :memberId
            AND n.kind = :kind
            AND n.status IN (com.gymsaas.notification.Notification$Status.SENT,
                             com.gymsaas.notification.Notification$Status.QUEUED)
            AND n.createdAt > :since
            """)
    long countSentSince(@Param("memberId") UUID memberId,
                        @Param("kind") Notification.Kind kind,
                        @Param("since") Instant since);
}
