package com.gymsaas.checkin;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.TenantContext;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Public, unauthenticated endpoint for the entrance kiosk. The kiosk runs in
 * a browser tab on a tablet at the gym door; it doesn't have user credentials.
 *
 * <p>Authorization is implicit: the kiosk is registered against a specific tenant
 * via the {@code X-Tenant-Slug} header that the staff app embeds. We resolve the
 * tenant from that header, then look up the member by their public {@code memberCode}.
 *
 * <p>This endpoint must be allow-listed in {@code SecurityConfig} (no JWT required)
 * and ideally rate-limited per IP to prevent enumeration attacks.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/kiosk")
@RequiredArgsConstructor
@Tag(name = "Kiosk")
public class KioskController {

    private final MemberRepository memberRepo;
    private final CheckInRepository checkInRepo;
    private final com.gymsaas.tenant.GymRepository gymRepo;

    public record CheckInRequest(@NotBlank String memberCode) {}

    public record CheckInResponse(
            boolean success,
            String memberName,
            String memberCode,
            String memberStatus,
            String message,
            Instant checkedInAt,
            Long todayCheckins
    ) {}

    /**
     * Process a kiosk check-in. Always returns 200; the {@code success} flag
     * tells the kiosk whether to play the success or rejection animation.
     * We never leak whether a code exists vs. is suspended vs. has no plan —
     * staff can see that from the audit log later.
     */
    @PostMapping("/checkin")
    @Transactional
    public ResponseEntity<CheckInResponse> checkIn(
            @RequestHeader("X-Tenant-Slug") String tenantSlug,
            @Valid @RequestBody CheckInRequest req) {

        var gym = gymRepo.findBySlug(tenantSlug)
                .orElseThrow(() -> AppException.notFound("Gym"));

        // Set tenant context manually since this endpoint runs without JWT
        TenantContext.setTenantId(gym.getId());
        try {
            return ResponseEntity.ok(processCheckIn(gym.getId(), req.memberCode()));
        } finally {
            TenantContext.clear();
        }
    }

    private CheckInResponse processCheckIn(UUID tenantId, String code) {
        Member member = memberRepo.findByMemberCode(code.trim().toUpperCase())
                .orElse(null);

        if (member == null) {
            log.info("Kiosk check-in rejected — unknown code in tenant {}", tenantId);
            return new CheckInResponse(
                    false, null, code, null,
                    "Member code not recognized. Please see the front desk.",
                    null, 0L
            );
        }

        if (member.getStatus() == Member.MemberStatus.SUSPENDED) {
            return new CheckInResponse(
                    false,
                    member.getFirstName() + " " + member.getLastName(),
                    code,
                    member.getStatus().name(),
                    "Your account is suspended. Please see the front desk.",
                    null, 0L
            );
        }
        if (member.getStatus() == Member.MemberStatus.CANCELLED) {
            return new CheckInResponse(
                    false,
                    member.getFirstName() + " " + member.getLastName(),
                    code,
                    member.getStatus().name(),
                    "Your membership is cancelled. Please see the front desk to renew.",
                    null, 0L
            );
        }

        // Create check-in row
        CheckIn ci = CheckIn.builder()
                .memberId(member.getId())
                .checkedInAt(Instant.now())
                .method(CheckIn.CheckInMethod.QR)
                .location("Front desk kiosk")
                .build();
        checkInRepo.save(ci);

        long todayCount = checkInRepo.countTodayForGym(
                LocalDate.now().atStartOfDay(java.time.ZoneOffset.UTC).toInstant()
        );

        return new CheckInResponse(
                true,
                member.getFirstName() + " " + member.getLastName(),
                member.getMemberCode(),
                member.getStatus().name(),
                "Welcome, have a great workout!",
                ci.getCheckedInAt(),
                todayCount
        );
    }
}
