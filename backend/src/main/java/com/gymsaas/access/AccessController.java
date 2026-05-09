package com.gymsaas.access;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Tag(name = "Access control")
public class AccessController {

    private final AccessService service;

    // ---- Admin endpoints (staff app) -------------------------------------

    @GetMapping("/api/v1/access/devices")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public List<AccessDtos.DeviceResponse> listDevices() {
        return service.listDevices();
    }

    @PostMapping("/api/v1/access/devices")
    @PreAuthorize("hasRole('GYM_OWNER')")
    public AccessDtos.DeviceResponse createDevice(@Valid @RequestBody AccessDtos.CreateDeviceRequest req) {
        return service.createDevice(req);
    }

    @PutMapping("/api/v1/access/devices/{id}")
    @PreAuthorize("hasRole('GYM_OWNER')")
    public AccessDtos.DeviceResponse updateDevice(@PathVariable UUID id,
                                                  @Valid @RequestBody AccessDtos.UpdateDeviceRequest req) {
        return service.updateDevice(id, req);
    }

    @PostMapping("/api/v1/access/devices/{id}/rotate-token")
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Operation(summary = "Rotate the device's secret token",
               description = "Use after a token leak or when revoking access for an old reader.")
    public AccessDtos.DeviceResponse rotateToken(@PathVariable UUID id) {
        return service.rotateToken(id);
    }

    @DeleteMapping("/api/v1/access/devices/{id}")
    @PreAuthorize("hasRole('GYM_OWNER')")
    public ResponseEntity<Void> deleteDevice(@PathVariable UUID id) {
        service.deleteDevice(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/v1/access/logs")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public org.springframework.data.domain.Page<AccessDtos.LogResponse> logs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        // Map raw entity → DTO so we don't leak tenant_id, version, etc.
        return service.listLogs(page, size).map(l -> new AccessDtos.LogResponse(
                l.getId(), l.getDeviceId(), null, l.getMemberId(), null,
                l.getPresentedId(), l.isAllowed(), l.getReason(), l.getCreatedAt()
        ));
    }

    // ---- Device-facing endpoint (public) ---------------------------------

    /**
     * Called by physical access-control devices on every scan. Identified by
     * the {@code X-Access-Token} header — no JWT, no tenant header. The token
     * itself encodes which gym the device belongs to.
     *
     * <p>Always responds 200 with {@code allowed: true/false}. Devices that
     * see HTTP errors should fail-closed (deny) but typically log them.
     */
    @PostMapping("/api/v1/access/check")
    public AccessDtos.AccessCheckResponse check(
            @RequestHeader(value = "X-Access-Token", required = false) String token,
            @Valid @RequestBody AccessDtos.AccessCheckRequest req,
            HttpServletRequest http) {
        if (token == null || token.isBlank()) {
            return new AccessDtos.AccessCheckResponse(
                    false, "DEVICE_NOT_FOUND", "Missing device token.", null, null);
        }
        return service.check(token, req.memberCode());
    }
}
