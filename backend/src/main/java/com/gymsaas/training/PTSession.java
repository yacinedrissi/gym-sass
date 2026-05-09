package com.gymsaas.training;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * A single scheduled or completed 1-on-1 personal training session.
 * Distinct from {@link com.gymsaas.classes.ClassSession} which is group-based.
 *
 * <p>Price + commission are snapshotted at booking time. If the trainer's
 * default rate or commission percentage changes later, completed sessions
 * keep their original numbers — important for accurate historical reports.
 */
@Entity
@Table(name = "pt_sessions", indexes = {
        @Index(name = "idx_pt_tenant", columnList = "tenant_id"),
        @Index(name = "idx_pt_member", columnList = "member_id"),
        @Index(name = "idx_pt_trainer", columnList = "trainer_id"),
        @Index(name = "idx_pt_starts", columnList = "tenant_id,starts_at"),
        @Index(name = "idx_pt_status", columnList = "tenant_id,status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PTSession extends TenantAwareEntity {

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    @Column(name = "trainer_id", nullable = false)
    private UUID trainerId;

    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Column(name = "duration_minutes", nullable = false)
    @Builder.Default
    private int durationMinutes = 60;

    /** Price the member is charged for this session, in tenant currency. */
    @Column(precision = 10, scale = 2, nullable = false)
    private BigDecimal price;

    @Column(length = 8, nullable = false)
    @Builder.Default
    private String currency = "MAD";

    /** Snapshotted from the trainer's profile at booking time. */
    @Enumerated(EnumType.STRING)
    @Column(name = "commission_type", nullable = false, length = 20)
    private TrainerProfile.CommissionType commissionType;

    @Column(name = "commission_value", precision = 10, scale = 2, nullable = false)
    private BigDecimal commissionValue;

    /** Computed at completion time and stored for fast reporting. */
    @Column(name = "trainer_payout", precision = 10, scale = 2)
    private BigDecimal trainerPayout;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Status status = Status.SCHEDULED;

    @Column(length = 500)
    private String notes;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    /** Optional — present once the session has been billed via an Invoice. */
    @Column(name = "invoice_id")
    private UUID invoiceId;

    public enum Status {
        SCHEDULED,
        COMPLETED,
        CANCELLED,
        NO_SHOW
    }
}
