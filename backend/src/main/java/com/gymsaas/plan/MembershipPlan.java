package com.gymsaas.plan;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "membership_plans", indexes = {
        @Index(name = "idx_plans_tenant", columnList = "tenant_id"),
        @Index(name = "idx_plans_active", columnList = "tenant_id,active")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MembershipPlan extends TenantAwareEntity {

    @NotBlank
    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 500)
    private String description;

    @Positive
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(nullable = false, length = 8)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BillingInterval billingInterval;

    @Column(name = "interval_count", nullable = false)
    @Builder.Default
    private int intervalCount = 1;

    @Column(name = "trial_days")
    @Builder.Default
    private int trialDays = 0;

    @Column(name = "stripe_price_id", length = 80)
    private String stripePriceId;

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    public enum BillingInterval { DAY, WEEK, MONTH, YEAR }
}
