package com.gymsaas.access;

import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.UUID;

public final class AccessDtos {
    private AccessDtos() {}

    public record CreateDeviceRequest(
            @NotBlank String name,
            String location,
            String ipAddress,
            AccessDevice.Vendor vendor
    ) {}

    public record UpdateDeviceRequest(
            String name,
            String location,
            String ipAddress,
            AccessDevice.Vendor vendor,
            Boolean active
    ) {}

    public record DeviceResponse(
            UUID id, String name, String location, String ipAddress,
            AccessDevice.Vendor vendor, String secretToken,
            boolean active, Instant lastSeenAt, Instant createdAt
    ) {
        public static DeviceResponse from(AccessDevice d) {
            return new DeviceResponse(d.getId(), d.getName(), d.getLocation(), d.getIpAddress(),
                    d.getVendor(), d.getSecretToken(),
                    d.isActive(), d.getLastSeenAt(), d.getCreatedAt());
        }
    }

    /** Sent by the device on every scan. */
    public record AccessCheckRequest(
            @NotBlank String memberCode
    ) {}

    /** Sent back to the device. The device reads {@code allowed} and triggers
     *  the door relay accordingly. */
    public record AccessCheckResponse(
            boolean allowed,
            String reason,
            String message,
            String memberName,
            String validUntil
    ) {}

    public record LogResponse(
            UUID id, UUID deviceId, String deviceName, UUID memberId, String memberName,
            String presentedId, boolean allowed, AccessLog.DenyReason reason,
            Instant createdAt
    ) {}
}
