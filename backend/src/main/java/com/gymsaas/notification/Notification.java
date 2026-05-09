package com.gymsaas.notification;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Audit record for every notification (SMS today; email later) sent
 * by the system. Lets staff see exactly what was sent to whom and when,
 * including provider responses and failures.
 */
@Entity
@Table(name = "notifications", indexes = {
        @Index(name = "idx_notif_tenant", columnList = "tenant_id"),
        @Index(name = "idx_notif_member", columnList = "member_id"),
        @Index(name = "idx_notif_status", columnList = "tenant_id,status"),
        @Index(name = "idx_notif_kind", columnList = "tenant_id,kind")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Notification extends TenantAwareEntity {

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Channel channel;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Kind kind;

    @Column(name = "member_id")
    private UUID memberId;

    /** Phone number or email at time of sending (snapshot). */
    @Column(nullable = false, length = 200)
    private String recipient;

    @Column(nullable = false, length = 1000)
    private String body;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status;

    @Column(name = "sent_at")
    private Instant sentAt;

    /** Provider message id (Twilio SID, etc.) when known. */
    @Column(name = "provider_id", length = 80)
    private String providerId;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    /** Cost recorded by provider for accounting (optional). */
    @Column(precision = 12, scale = 5)
    private java.math.BigDecimal cost;

    public enum Channel { SMS, EMAIL }

    public enum Kind {
        SUBSCRIPTION_EXPIRING,
        SUBSCRIPTION_EXPIRED,
        PAYMENT_FAILED,
        WELCOME,
        MANUAL,
        OTHER
    }

    public enum Status { QUEUED, SENT, FAILED }
}
