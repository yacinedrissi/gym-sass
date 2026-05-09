package com.gymsaas.classes;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    Optional<Booking> findBySessionIdAndMemberId(UUID sessionId, UUID memberId);

    List<Booking> findBySessionId(UUID sessionId);

    @Query("""
            SELECT b FROM Booking b
            WHERE b.memberId = :memberId
            AND b.status IN (com.gymsaas.classes.Booking$Status.CONFIRMED,
                             com.gymsaas.classes.Booking$Status.WAITLISTED)
            ORDER BY b.bookedAt DESC
            """)
    List<Booking> findActiveByMember(@Param("memberId") UUID memberId);

    /**
     * Joins booking → session to get only the member's bookings whose session is upcoming.
     */
    @Query("""
            SELECT b FROM Booking b, ClassSession s
            WHERE b.sessionId = s.id
            AND b.memberId = :memberId
            AND s.startsAt > :now
            AND b.status IN (com.gymsaas.classes.Booking$Status.CONFIRMED,
                             com.gymsaas.classes.Booking$Status.WAITLISTED)
            ORDER BY s.startsAt ASC
            """)
    List<Booking> findUpcomingByMember(@Param("memberId") UUID memberId,
                                       @Param("now") Instant now);

    @Query("""
            SELECT MAX(b.waitlistPosition) FROM Booking b
            WHERE b.sessionId = :sessionId
            AND b.status = com.gymsaas.classes.Booking$Status.WAITLISTED
            """)
    Integer maxWaitlistPositionForSession(@Param("sessionId") UUID sessionId);
}
