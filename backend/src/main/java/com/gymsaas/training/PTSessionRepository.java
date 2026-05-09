package com.gymsaas.training;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface PTSessionRepository extends JpaRepository<PTSession, UUID> {

    @Query("""
            SELECT s FROM PTSession s
            WHERE s.startsAt >= :from AND s.startsAt < :to
            AND (:trainerId IS NULL OR s.trainerId = :trainerId)
            AND (:memberId IS NULL OR s.memberId = :memberId)
            ORDER BY s.startsAt ASC
            """)
    List<PTSession> findInRange(@Param("from") Instant from,
                                @Param("to") Instant to,
                                @Param("trainerId") UUID trainerId,
                                @Param("memberId") UUID memberId);

    @Query("""
            SELECT s FROM PTSession s
            WHERE s.trainerId = :trainerId
            AND s.status = com.gymsaas.training.PTSession$Status.COMPLETED
            AND s.completedAt >= :from AND s.completedAt < :to
            """)
    List<PTSession> findCompletedForTrainer(@Param("trainerId") UUID trainerId,
                                            @Param("from") Instant from,
                                            @Param("to") Instant to);

    @Query("""
            SELECT s FROM PTSession s
            WHERE s.memberId = :memberId
            AND s.startsAt >= :now
            AND s.status = com.gymsaas.training.PTSession$Status.SCHEDULED
            ORDER BY s.startsAt ASC
            """)
    List<PTSession> findUpcomingForMember(@Param("memberId") UUID memberId,
                                          @Param("now") Instant now);
}
