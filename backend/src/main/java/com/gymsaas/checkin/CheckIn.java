package com.gymsaas.checkin;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "checkins", indexes = {
        @Index(name = "idx_checkins_tenant", columnList = "tenant_id"),
        @Index(name = "idx_checkins_member", columnList = "member_id"),
        @Index(name = "idx_checkins_time", columnList = "tenant_id,checked_in_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckIn extends TenantAwareEntity {

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    @Column(name = "checked_in_at", nullable = false)
    private Instant checkedInAt;

    @Column(name = "checked_out_at")
    private Instant checkedOutAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CheckInMethod method;

    @Column(length = 100)
    private String location;

    public enum CheckInMethod { QR, RFID, MANUAL, MOBILE }
}
