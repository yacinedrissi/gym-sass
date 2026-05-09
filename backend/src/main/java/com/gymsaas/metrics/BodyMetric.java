package com.gymsaas.metrics;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A single body-measurement reading for a member on a specific date.
 * One row per measurement type per date — keeps the schema flexible without
 * sprouting columns every time someone wants to track wrist circumference.
 */
@Entity
@Table(name = "body_metrics", indexes = {
        @Index(name = "idx_metric_tenant", columnList = "tenant_id"),
        @Index(name = "idx_metric_member_date", columnList = "tenant_id,member_id,recorded_on")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BodyMetric extends TenantAwareEntity {

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MetricKind kind;

    @Column(nullable = false, precision = 8, scale = 2)
    private BigDecimal value;

    /** Unit string for transparency — kg, lb, cm, in, %, bpm, etc. */
    @Column(nullable = false, length = 12)
    private String unit;

    @Column(name = "recorded_on", nullable = false)
    private LocalDate recordedOn;

    @Column(length = 500)
    private String notes;

    public enum MetricKind {
        WEIGHT,
        BODY_FAT_PCT,
        MUSCLE_MASS,
        BMI,
        WAIST,
        CHEST,
        HIPS,
        ARM,
        THIGH,
        NECK,
        RESTING_HR,
        BLOOD_PRESSURE_SYS,
        BLOOD_PRESSURE_DIA,
        OTHER
    }
}
