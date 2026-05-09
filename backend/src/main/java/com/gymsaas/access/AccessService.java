package com.gymsaas.access;

import com.gymsaas.checkin.CheckIn;
import com.gymsaas.checkin.CheckInRepository;
import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class AccessService {

    private final AccessDeviceRepository deviceRepo;
    private final AccessLogRepository logRepo;
    private final MemberRepository memberRepo;
    private final CheckInRepository checkInRepo;
    private final com.gymsaas.billing.SubscriptionRepository subRepo;

    // ---- Device CRUD (used by the staff admin UI) -------------------------

    public AccessDtos.DeviceResponse createDevice(AccessDtos.CreateDeviceRequest req) {
        AccessDevice d = AccessDevice.builder()
                .name(req.name())
                .location(req.location())
                .ipAddress(req.ipAddress())
                .vendor(req.vendor() != null ? req.vendor() : AccessDevice.Vendor.GENERIC)
                .secretToken(generateToken())
                .active(true)
                .build();
        return AccessDtos.DeviceResponse.from(deviceRepo.save(d));
    }

    @Transactional(readOnly = true)
    public List<AccessDtos.DeviceResponse> listDevices() {
        return deviceRepo.findAllByOrderByCreatedAtAsc().stream()
                .map(AccessDtos.DeviceResponse::from).toList();
    }

    public AccessDtos.DeviceResponse updateDevice(UUID id, AccessDtos.UpdateDeviceRequest req) {
        AccessDevice d = deviceRepo.findById(id)
                .orElseThrow(() -> AppException.notFound("Device"));
        if (req.name() != null) d.setName(req.name());
        if (req.location() != null) d.setLocation(req.location());
        if (req.ipAddress() != null) d.setIpAddress(req.ipAddress());
        if (req.vendor() != null) d.setVendor(req.vendor());
        if (req.active() != null) d.setActive(req.active());
        return AccessDtos.DeviceResponse.from(d);
    }

    public AccessDtos.DeviceResponse rotateToken(UUID id) {
        AccessDevice d = deviceRepo.findById(id)
                .orElseThrow(() -> AppException.notFound("Device"));
        d.setSecretToken(generateToken());
        return AccessDtos.DeviceResponse.from(d);
    }

    public void deleteDevice(UUID id) {
        AccessDevice d = deviceRepo.findById(id)
                .orElseThrow(() -> AppException.notFound("Device"));
        deviceRepo.delete(d);
    }

    // ---- Device-facing check endpoint -----------------------------------

    /**
     * Resolve a scan request from a device into an allow/deny decision.
     * Called from the public {@code /api/v1/access/check} endpoint.
     *
     * @param secretToken what the device sent in the X-Access-Token header
     * @param presentedId member code (or device-side externalId if you map it)
     * @return decision + audit log entry
     */
    public AccessDtos.AccessCheckResponse check(String secretToken, String presentedId) {
        AccessDevice device = deviceRepo.findBySecretToken(secretToken)
                .orElseThrow(() -> AppException.unauthorized("Invalid device token"));

        // Set tenant context manually since this endpoint runs without JWT
        TenantContext.setTenantId(device.getTenantId());
        try {
            return doCheck(device, presentedId);
        } finally {
            TenantContext.clear();
        }
    }

    private AccessDtos.AccessCheckResponse doCheck(AccessDevice device, String presentedId) {
        if (!device.isActive()) {
            return logAndRespond(device, null, presentedId,
                    AccessLog.DenyReason.DEVICE_DISABLED,
                    "Device is disabled.", null);
        }

        device.setLastSeenAt(Instant.now());

        Member member = memberRepo.findByMemberCode(
                presentedId != null ? presentedId.trim().toUpperCase() : ""
        ).orElse(null);

        if (member == null) {
            return logAndRespond(device, null, presentedId,
                    AccessLog.DenyReason.UNKNOWN_CODE,
                    "Unknown member code.", null);
        }

        if (member.getStatus() == Member.MemberStatus.SUSPENDED) {
            return logAndRespond(device, member.getId(), presentedId,
                    AccessLog.DenyReason.MEMBER_SUSPENDED,
                    "Member is suspended.",
                    member.getFirstName() + " " + member.getLastName());
        }
        if (member.getStatus() == Member.MemberStatus.CANCELLED) {
            return logAndRespond(device, member.getId(), presentedId,
                    AccessLog.DenyReason.MEMBER_CANCELLED,
                    "Membership cancelled.",
                    member.getFirstName() + " " + member.getLastName());
        }

        // Subscription: must have an ACTIVE one with end_date in the future.
        var activeSubs = subRepo.findActiveByMember(member.getId());
        var validSub = activeSubs.stream()
                .filter(s -> s.getEndDate() == null || !s.getEndDate().isBefore(LocalDate.now()))
                .findFirst()
                .orElse(null);

        if (validSub == null) {
            return logAndRespond(device, member.getId(), presentedId,
                    AccessLog.DenyReason.NO_ACTIVE_SUBSCRIPTION,
                    "No active subscription.",
                    member.getFirstName() + " " + member.getLastName());
        }

        if (validSub.getEndDate() != null && validSub.getEndDate().isBefore(LocalDate.now())) {
            return logAndRespond(device, member.getId(), presentedId,
                    AccessLog.DenyReason.SUBSCRIPTION_EXPIRED,
                    "Subscription expired " + validSub.getEndDate(),
                    member.getFirstName() + " " + member.getLastName());
        }

        // All good — also drop a check-in row so the daily count and member
        // history reflect this entry.
        CheckIn ci = CheckIn.builder()
                .memberId(member.getId())
                .checkedInAt(Instant.now())
                .method(CheckIn.CheckInMethod.QR)  // closest match in the existing enum
                .location(device.getName())
                .build();
        checkInRepo.save(ci);

        return logAndRespond(device, member.getId(), presentedId,
                AccessLog.DenyReason.ALLOWED,
                "Welcome, " + member.getFirstName() + "!",
                member.getFirstName() + " " + member.getLastName(),
                validSub.getEndDate() != null ? validSub.getEndDate().toString() : null);
    }

    private AccessDtos.AccessCheckResponse logAndRespond(
            AccessDevice device, UUID memberId, String presentedId,
            AccessLog.DenyReason reason, String message, String memberName) {
        return logAndRespond(device, memberId, presentedId, reason, message, memberName, null);
    }

    private AccessDtos.AccessCheckResponse logAndRespond(
            AccessDevice device, UUID memberId, String presentedId,
            AccessLog.DenyReason reason, String message, String memberName, String validUntil) {
        boolean allowed = reason == AccessLog.DenyReason.ALLOWED;

        AccessLog row = AccessLog.builder()
                .deviceId(device.getId())
                .memberId(memberId)
                .presentedId(presentedId)
                .allowed(allowed)
                .reason(reason)
                .build();
        logRepo.save(row);

        return new AccessDtos.AccessCheckResponse(
                allowed, reason.name(), message, memberName, validUntil
        );
    }

    private String generateToken() {
        return "atk_" + UUID.randomUUID().toString().replace("-", "");
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<AccessLog> listLogs(int page, int size) {
        return logRepo.findAllByOrderByCreatedAtDesc(
                org.springframework.data.domain.PageRequest.of(page, Math.min(size, 100)));
    }
}
