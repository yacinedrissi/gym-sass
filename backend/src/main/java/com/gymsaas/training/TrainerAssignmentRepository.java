package com.gymsaas.training;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TrainerAssignmentRepository extends JpaRepository<TrainerAssignment, UUID> {

    /** Currently active assignment for a member (end_date IS NULL). */
    @Query("""
            SELECT a FROM TrainerAssignment a
            WHERE a.memberId = :memberId AND a.endDate IS NULL
            ORDER BY a.startDate DESC
            """)
    Optional<TrainerAssignment> findCurrentForMember(@Param("memberId") UUID memberId);

    List<TrainerAssignment> findByMemberIdOrderByStartDateDesc(UUID memberId);

    /** All members currently assigned to a trainer. */
    @Query("""
            SELECT a FROM TrainerAssignment a
            WHERE a.trainerId = :trainerId AND a.endDate IS NULL
            ORDER BY a.startDate DESC
            """)
    List<TrainerAssignment> findActiveByTrainer(@Param("trainerId") UUID trainerId);
}
