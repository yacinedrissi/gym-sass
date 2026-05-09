package com.gymsaas.notification;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications")
@PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
public class NotificationController {

    private final NotificationService service;
    private final SubscriptionExpiryJob expiryJob;

    public record SendSmsRequest(
            @NotNull UUID memberId,
            @NotBlank @Size(max = 480) String body
    ) {}

    public record NotificationResponse(
            UUID id, Notification.Channel channel, Notification.Kind kind,
            UUID memberId, String recipient, String body,
            Notification.Status status, Instant sentAt, String providerId,
            String errorMessage, BigDecimal cost, Instant createdAt
    ) {
        public static NotificationResponse from(Notification n) {
            return new NotificationResponse(
                    n.getId(), n.getChannel(), n.getKind(),
                    n.getMemberId(), n.getRecipient(), n.getBody(),
                    n.getStatus(), n.getSentAt(), n.getProviderId(),
                    n.getErrorMessage(), n.getCost(), n.getCreatedAt()
            );
        }
    }

    @GetMapping
    public Page<NotificationResponse> list(
            @RequestParam(required = false) Notification.Status status,
            @RequestParam(required = false) Notification.Kind kind,
            @RequestParam(required = false) UUID memberId,
            @PageableDefault(size = 30, sort = "createdAt") Pageable pageable) {
        return service.list(status, kind, memberId, pageable).map(NotificationResponse::from);
    }

    @GetMapping("/by-member/{memberId}")
    public List<NotificationResponse> historyForMember(@PathVariable UUID memberId) {
        return service.historyFor(memberId).stream().map(NotificationResponse::from).toList();
    }

    @PostMapping("/sms")
    public NotificationResponse sendSms(@Valid @RequestBody SendSmsRequest req) {
        var n = service.sendSmsToMember(req.memberId(), Notification.Kind.MANUAL, req.body());
        return NotificationResponse.from(n);
    }

    /**
     * Manual trigger of the expiry job — useful for testing without waiting
     * for the cron schedule. Restricted to GYM_OWNER.
     */
    @PostMapping("/run-expiry-job")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','GYM_OWNER')")
    public ResponseEntity<String> runExpiryNow() {
        expiryJob.runDaily();
        return ResponseEntity.ok("Expiry job complete");
    }
}
