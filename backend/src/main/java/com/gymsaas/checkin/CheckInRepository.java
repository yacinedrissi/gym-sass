package com.gymsaas.checkin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.UUID;

public interface CheckInRepository extends JpaRepository<CheckIn, UUID> {
    Page<CheckIn> findByMemberId(UUID memberId, Pageable pageable);
    long countByCheckedInAtBetween(Instant from, Instant to);

    /** All check-ins since `since` for the current tenant (filter applied by Hibernate). */
    @org.springframework.data.jpa.repository.Query(
        "SELECT COUNT(c) FROM CheckIn c WHERE c.checkedInAt >= :since"
    )
    long countTodayForGym(@org.springframework.data.repository.query.Param("since") Instant since);
}
