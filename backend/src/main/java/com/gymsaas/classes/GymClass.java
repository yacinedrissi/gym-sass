package com.gymsaas.classes;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.UUID;

/**
 * A recurring class definition (e.g. "Vinyasa Yoga, Mondays 6:00 PM, 60 min, capacity 20").
 * From this template, concrete {@link ClassSession} instances are generated for each
 * date in the schedule. Members book sessions, not classes directly.
 */
@Entity
@Table(name = "gym_classes", indexes = {
        @Index(name = "idx_class_tenant", columnList = "tenant_id"),
        @Index(name = "idx_class_active", columnList = "tenant_id,active")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GymClass extends TenantAwareEntity {

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    /** Free-form discipline label: yoga, hiit, spin, crossfit, boxing, etc. */
    @Column(length = 40)
    private String discipline;

    /** Optional trainer (User) running the class. */
    @Column(name = "trainer_id")
    private UUID trainerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "day_of_week", nullable = false, length = 12)
    private DayOfWeek dayOfWeek;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Column(nullable = false)
    @Builder.Default
    private int capacity = 20;

    @Column(length = 80)
    private String room;

    @Column(name = "color_hex", length = 9)
    @Builder.Default
    private String colorHex = "#e63946";

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;
}
