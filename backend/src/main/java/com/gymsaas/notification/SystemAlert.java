package com.gymsaas.notification;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * In-app notification shown in the staff/admin bell dropdown.
 * Distinct from {@link Notification} which is the outbound SMS/email queue
 * sent TO members.
 *
 * <p>Each SystemAlert is scoped per tenant (via {@link TenantAwareEntity})
 * and has a per-user-readMap so each staff member sees their own unread count.
 *
 * <p>Common producers: subscription expiry job, billing job, suspended-tenant
 * filter, member status changes, failed login attempts (for security alerts).
 */
@Entity
@Table(name = "system_alerts", indexes = {
        @Index(name = "idx_alert_tenant_created", columnList = "tenant_id,created_at"),
        @Index(name = "idx_alert_unread", columnList = "tenant_id,read_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SystemAlert extends TenantAwareEntity {

    /** What triggered this — drives icon/color in the dropdown. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Severity severity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private Kind kind;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 1000)
    private String message;

    /** Optional deep-link path the bell item navigates to when clicked. */
    @Column(name = "link_path", length = 200)
    private String linkPath;

    /** Optional related entity (member, invoice, etc.) for filtering. */
    @Column(name = "related_id")
    private UUID relatedId;

    /**
     * Tenant-wide read marker. When a staff member clicks the alert, we set
     * this to "now" — the simplest model. For per-user read state we'd need
     * a separate read-receipts table; not needed for v1.
     */
    @Column(name = "read_at")
    private Instant readAt;

    public enum Severity { INFO, WARNING, ERROR, SUCCESS }

    public enum Kind {
        SUBSCRIPTION_EXPIRING,
        SUBSCRIPTION_EXPIRED,
        MEMBER_SUSPENDED,
        MEMBER_REACTIVATED,
        PAYMENT_RECEIVED,
        PAYMENT_FAILED,
        PLATFORM_INVOICE_DUE,
        PLATFORM_INVOICE_PAID,
        TENANT_SUSPENDED,
        SECURITY_LOGIN_LOCKED,
        OTHER
    }
}
