package com.gymsaas.access;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

/**
 * Audit log of every access check. Useful for owners to investigate
 * "why didn't Karim get in this morning?" — they can see the exact reason
 * the system returned (suspended, expired, unknown code, wrong device, etc.).
 */
@Entity
@Table(name = "access_logs", indexes = {
        @Index(name = "idx_log_tenant_time", columnList = "tenant_id,created_at"),
        @Index(name = "idx_log_member", columnList = "member_id"),
        @Index(name = "idx_log_device", columnList = "device_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccessLog extends TenantAwareEntity {

    @Column(name = "device_id")
    private UUID deviceId;

    @Column(name = "member_id")
    private UUID memberId;

    /** What the device sent. May be a member_code, externalId, or unknown. */
    @Column(name = "presented_id", length = 80)
    private String presentedId;

    @Column(nullable = false)
    private boolean allowed;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private DenyReason reason;

    public enum DenyReason {
        ALLOWED,
        UNKNOWN_CODE,
        MEMBER_SUSPENDED,
        MEMBER_CANCELLED,
        SUBSCRIPTION_EXPIRED,
        NO_ACTIVE_SUBSCRIPTION,
        DEVICE_DISABLED,
        DEVICE_NOT_FOUND
    }
}
