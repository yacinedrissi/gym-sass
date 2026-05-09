package com.gymsaas.access;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * A physical access-control device on the gym premises (fingerprint reader,
 * RFID/NFC card scanner, QR scanner, turnstile, etc.). Identified primarily
 * by IP address — owners register the device's static IP so the access-check
 * endpoint can attribute scan events to the right door.
 *
 * <p>Auth: each device gets a generated secret token at registration. The
 * device must send {@code X-Access-Token: <secret>} on every check request.
 * That token is the only credential — devices don't have user accounts.
 *
 * <p>Device-side configuration: the vendor's app (BioStar, ZKAccess, Hikvision)
 * is configured to call our endpoint as an HTTP webhook on every scan. We don't
 * push to the device — it pulls (asks "is this person allowed?").
 *
 * <p>Per-member fingerprint enrollment is NOT done in this app — that happens
 * on the device itself. We only store the mapping {@code memberId ↔ externalId}
 * (the ID the device knows the person by) so we can look the member up when
 * the device reports a scan.
 */
@Entity
@Table(name = "access_devices", indexes = {
        @Index(name = "idx_device_tenant", columnList = "tenant_id"),
        @Index(name = "idx_device_ip", columnList = "tenant_id,ip_address"),
        @Index(name = "idx_device_token", columnList = "secret_token", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccessDevice extends TenantAwareEntity {

    /** Display name shown in the device list. e.g. "Front entrance". */
    @Column(nullable = false, length = 80)
    private String name;

    @Column(length = 80)
    private String location;

    @Column(name = "ip_address", length = 64)
    private String ipAddress;

    /** Vendor identifier — purely informational. */
    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private Vendor vendor;

    /** Secret the device sends in the X-Access-Token header. UUID-based. */
    @Column(name = "secret_token", nullable = false, length = 80, unique = true)
    private String secretToken;

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    @Column(name = "last_seen_at")
    private Instant lastSeenAt;

    public enum Vendor {
        ZKTECO,
        SUPREMA,
        HIKVISION,
        DAHUA,
        GENERIC,
        SIMULATOR
    }
}
