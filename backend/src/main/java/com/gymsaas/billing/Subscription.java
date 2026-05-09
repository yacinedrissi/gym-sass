package com.gymsaas.billing;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "subscriptions", indexes = {
        @Index(name = "idx_subs_tenant", columnList = "tenant_id"),
        @Index(name = "idx_subs_member", columnList = "member_id"),
        @Index(name = "idx_subs_status", columnList = "tenant_id,status"),
        @Index(name = "idx_subs_stripe", columnList = "stripe_subscription_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Subscription extends TenantAwareEntity {

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SubscriptionStatus status;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "current_period_start")
    private Instant currentPeriodStart;

    @Column(name = "current_period_end")
    private Instant currentPeriodEnd;

    @Column(name = "trial_end")
    private Instant trialEnd;

    @Column(name = "cancel_at_period_end", nullable = false)
    @Builder.Default
    private boolean cancelAtPeriodEnd = false;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "stripe_subscription_id", length = 80)
    private String stripeSubscriptionId;

    @Column(name = "stripe_customer_id", length = 80)
    private String stripeCustomerId;

    public enum SubscriptionStatus {
        TRIALING, ACTIVE, PAST_DUE, CANCELLED, UNPAID, INCOMPLETE, PAUSED, EXPIRED
    }
}
