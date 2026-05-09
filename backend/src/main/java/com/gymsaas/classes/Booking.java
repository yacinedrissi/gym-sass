package com.gymsaas.classes;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * A member's booking for a specific {@link ClassSession}. Unique on
 * (session_id, member_id) so the same member can't book twice.
 */
@Entity
@Table(name = "class_bookings",
       uniqueConstraints = @UniqueConstraint(name = "uk_booking_session_member",
                                              columnNames = {"session_id", "member_id"}),
       indexes = {
               @Index(name = "idx_booking_tenant", columnList = "tenant_id"),
               @Index(name = "idx_booking_session", columnList = "session_id"),
               @Index(name = "idx_booking_member", columnList = "member_id")
       })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Booking extends TenantAwareEntity {

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Status status = Status.CONFIRMED;

    @Column(name = "booked_at", nullable = false)
    @Builder.Default
    private Instant bookedAt = Instant.now();

    @Column(name = "checked_in_at")
    private Instant checkedInAt;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    /** Position on waitlist (null if confirmed). */
    @Column(name = "waitlist_position")
    private Integer waitlistPosition;

    public enum Status { CONFIRMED, WAITLISTED, CANCELLED, ATTENDED, NO_SHOW }
}
