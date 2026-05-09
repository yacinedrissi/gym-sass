package com.gymsaas.training;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Links a member to a trainer for a period. A member can have multiple
 * assignments over time (history) but typically only one with no end date
 * (currently active). Querying "who is X's current trainer" = find the
 * assignment where end_date is null.
 *
 * <p>This is just a relationship — sessions live in {@link PTSession}.
 * Closing an assignment doesn't cancel scheduled sessions; staff handles
 * that explicitly so historical session ownership stays intact.
 */
@Entity
@Table(name = "trainer_assignments", indexes = {
        @Index(name = "idx_assign_tenant", columnList = "tenant_id"),
        @Index(name = "idx_assign_member", columnList = "member_id"),
        @Index(name = "idx_assign_trainer", columnList = "trainer_id"),
        @Index(name = "idx_assign_active", columnList = "tenant_id,member_id,end_date")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TrainerAssignment extends TenantAwareEntity {

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    /** Refers to a {@link TrainerProfile}'s id, not the underlying user. */
    @Column(name = "trainer_id", nullable = false)
    private UUID trainerId;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    /** Null = currently active. */
    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(length = 500)
    private String notes;
}
