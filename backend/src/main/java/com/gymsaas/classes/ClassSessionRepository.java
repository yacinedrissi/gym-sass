package com.gymsaas.classes;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ClassSessionRepository extends JpaRepository<ClassSession, UUID> {

    @Query("""
            SELECT s FROM ClassSession s
            WHERE s.startsAt >= :from AND s.startsAt < :to
            AND (:classId IS NULL OR s.classId = :classId)
            ORDER BY s.startsAt ASC
            """)
    List<ClassSession> findInRange(@Param("from") Instant from,
                                   @Param("to") Instant to,
                                   @Param("classId") UUID classId);

    @Query("""
            SELECT s FROM ClassSession s
            WHERE s.startsAt >= :from
            AND s.status = com.gymsaas.classes.ClassSession$Status.SCHEDULED
            ORDER BY s.startsAt ASC
            """)
    Page<ClassSession> findUpcoming(@Param("from") Instant from, Pageable pageable);

    /** Used by the materialization job to skip dates that already have a session. */
    boolean existsByClassIdAndStartsAt(UUID classId, Instant startsAt);

    /** Used by capacity counter — counts CONFIRMED bookings for a session. */
    @Query("""
            SELECT COUNT(b) FROM Booking b
            WHERE b.sessionId = :sessionId
            AND b.status = com.gymsaas.classes.Booking$Status.CONFIRMED
            """)
    long countConfirmedBookings(@Param("sessionId") UUID sessionId);
}
