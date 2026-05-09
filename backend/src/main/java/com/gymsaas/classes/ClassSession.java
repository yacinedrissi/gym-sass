package com.gymsaas.classes;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * A specific scheduled occurrence of a {@link GymClass}, e.g.
 * "Vinyasa Yoga on 2026-05-12 18:00".
 */
@Entity
@Table(name = "class_sessions", indexes = {
        @Index(name = "idx_session_tenant", columnList = "tenant_id"),
        @Index(name = "idx_session_class", columnList = "class_id"),
        @Index(name = "idx_session_starts", columnList = "tenant_id,starts_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassSession extends TenantAwareEntity {

    @Column(name = "class_id", nullable = false)
    private UUID classId;

    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    private Instant endsAt;

    /** Capacity may be overridden per session (e.g. holiday week). */
    @Column(nullable = false)
    private int capacity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Status status = Status.SCHEDULED;

    @Column(name = "trainer_id")
    private UUID trainerId;

    @Column(length = 500)
    private String notes;

    public enum Status { SCHEDULED, CANCELLED, COMPLETED }
}
