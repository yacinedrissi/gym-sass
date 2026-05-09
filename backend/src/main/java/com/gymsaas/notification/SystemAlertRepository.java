package com.gymsaas.notification;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;

public interface SystemAlertRepository extends JpaRepository<SystemAlert, UUID> {

    /** Recent alerts for the current tenant — Hibernate filter handles scope. */
    Page<SystemAlert> findAllByOrderByCreatedAtDesc(Pageable pageable);

    long countByReadAtIsNull();

    @Modifying
    @Query("UPDATE SystemAlert a SET a.readAt = :now WHERE a.readAt IS NULL")
    int markAllRead(@Param("now") Instant now);

    @Modifying
    @Query("UPDATE SystemAlert a SET a.readAt = :now WHERE a.id = :id AND a.readAt IS NULL")
    int markRead(@Param("id") UUID id, @Param("now") Instant now);
}
