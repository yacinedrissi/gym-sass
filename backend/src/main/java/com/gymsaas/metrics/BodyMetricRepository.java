package com.gymsaas.metrics;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BodyMetricRepository extends JpaRepository<BodyMetric, UUID> {

    @Query("""
            SELECT m FROM BodyMetric m
            WHERE m.memberId = :memberId
            AND (:kind IS NULL OR m.kind = :kind)
            AND (:from IS NULL OR m.recordedOn >= :from)
            AND (:to IS NULL OR m.recordedOn <= :to)
            ORDER BY m.recordedOn ASC, m.kind ASC
            """)
    List<BodyMetric> findForMember(@Param("memberId") UUID memberId,
                                   @Param("kind") BodyMetric.MetricKind kind,
                                   @Param("from") LocalDate from,
                                   @Param("to") LocalDate to);

    Optional<BodyMetric> findFirstByMemberIdAndKindOrderByRecordedOnDescCreatedAtDesc(
            UUID memberId, BodyMetric.MetricKind kind);
}
