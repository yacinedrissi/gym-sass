package com.gymsaas.training;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Extends a {@link com.gymsaas.user.User} (with the TRAINER role) with
 * fields specific to running 1-on-1 sessions: pricing, commission, bio,
 * specialty tags. Kept separate from User so non-trainer staff don't
 * carry these columns around.
 *
 * <p>One profile per User. Created on first "promote to trainer" action.
 */
@Entity
@Table(name = "trainer_profiles", indexes = {
        @Index(name = "idx_trainer_tenant", columnList = "tenant_id"),
        @Index(name = "idx_trainer_user", columnList = "user_id", unique = true),
        @Index(name = "idx_trainer_active", columnList = "tenant_id,active")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TrainerProfile extends TenantAwareEntity {

    /** The User row this trainer belongs to. Always has the TRAINER role. */
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(length = 1000)
    private String bio;

    /** Comma-separated tags: "strength,powerlifting,nutrition". Kept simple,
     *  not normalized into a tags table — searching/filtering is rare. */
    @Column(length = 200)
    private String specialties;

    /** Default per-session price for this trainer's PT sessions, in tenant currency. */
    @Column(name = "default_session_price", precision = 10, scale = 2)
    private BigDecimal defaultSessionPrice;

    /** How much of the session price the trainer keeps. */
    @Enumerated(EnumType.STRING)
    @Column(name = "commission_type", nullable = false, length = 20)
    @Builder.Default
    private CommissionType commissionType = CommissionType.PERCENTAGE;

    /** For PERCENTAGE: 0..100. For FLAT: a fixed amount per session in tenant currency. */
    @Column(name = "commission_value", precision = 10, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal commissionValue = new BigDecimal("50.00");

    /** Visible to members in the trainer picker. */
    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    public enum CommissionType {
        /** Trainer earns commissionValue% of each session's price. */
        PERCENTAGE,
        /** Trainer earns commissionValue (currency amount) per completed session. */
        FLAT
    }
}
