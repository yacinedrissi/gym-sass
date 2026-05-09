package com.gymsaas.billing;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/subscriptions")
@RequiredArgsConstructor
@Tag(name = "Subscriptions")
@PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
public class SubscriptionController {

    private final SubscriptionRepository repo;
    private final StripeBillingService billing;

    public record SubscribeRequest(
            @NotNull UUID memberId,
            @NotNull UUID planId,
            String paymentMethodId
    ) {}

    @GetMapping
    public Page<Subscription> list(@PageableDefault(size = 20, sort = "createdAt") Pageable pageable) {
        return repo.findAll(pageable);
    }

    @GetMapping("/by-member/{memberId}")
    public List<Subscription> byMember(@PathVariable UUID memberId) {
        return repo.findByMemberId(memberId);
    }

    @PostMapping
    public Subscription subscribe(@Valid @RequestBody SubscribeRequest req) {
        return billing.subscribeMember(req.memberId(), req.planId(), req.paymentMethodId());
    }

    @PostMapping("/{id}/cancel")
    public Subscription cancel(@PathVariable UUID id,
                               @RequestParam(defaultValue = "false") boolean immediate) {
        return billing.cancelSubscription(id, immediate);
    }
}
