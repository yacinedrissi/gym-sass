package com.gymsaas.plan;

import com.gymsaas.common.exception.AppException;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/plans")
@RequiredArgsConstructor
@Tag(name = "Plans")
@PreAuthorize("isAuthenticated()")
public class MembershipPlanController {

    private final MembershipPlanRepository repo;
    private final com.gymsaas.billing.SubscriptionRepository subRepo;
    private final com.gymsaas.billing.StripeBillingService stripe;

    public record CreatePlanRequest(
            @NotBlank String name, String description,
            @Positive BigDecimal price, @NotBlank String currency,
            MembershipPlan.BillingInterval billingInterval,
            Integer intervalCount, Integer trialDays, String stripePriceId
    ) {}

    public record UpdatePlanRequest(
            String name, String description,
            BigDecimal price, String currency,
            MembershipPlan.BillingInterval billingInterval,
            Integer intervalCount, Integer trialDays
    ) {}

    public record PlanResponse(
            UUID id, String name, String description, BigDecimal price, String currency,
            MembershipPlan.BillingInterval billingInterval, int intervalCount,
            int trialDays, String stripePriceId, boolean active,
            // Number of active subscriptions on this plan — informs UI "delete vs deactivate"
            long activeSubscriptions
    ) {
        public static PlanResponse from(MembershipPlan p, long activeSubs) {
            return new PlanResponse(p.getId(), p.getName(), p.getDescription(),
                    p.getPrice(), p.getCurrency(), p.getBillingInterval(),
                    p.getIntervalCount(), p.getTrialDays(), p.getStripePriceId(),
                    p.isActive(), activeSubs);
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<PlanResponse> list(@RequestParam(defaultValue = "true") boolean activeOnly) {
        var plans = activeOnly ? repo.findByActiveTrue() : repo.findAll();
        return plans.stream().map(p -> {
            long subs = subRepo.countActiveByPlanId(p.getId());
            return PlanResponse.from(p, subs);
        }).toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Transactional
    public PlanResponse create(@Valid @RequestBody CreatePlanRequest req) {
        MembershipPlan p = MembershipPlan.builder()
                .name(req.name()).description(req.description())
                .price(req.price()).currency(req.currency())
                .billingInterval(req.billingInterval())
                .intervalCount(req.intervalCount() != null ? req.intervalCount() : 1)
                .trialDays(req.trialDays() != null ? req.trialDays() : 0)
                .stripePriceId(req.stripePriceId()).active(true).build();
        p = repo.save(p);

        // Mirror to Stripe as a Product + Price so we can charge online.
        // The service handles the case where Stripe isn't configured (returns null
        // and logs a warning) so demo deployments work without a real key.
        String priceId = stripe.createPriceForPlan(p);
        if (priceId != null) {
            p.setStripePriceId(priceId);
        }
        return PlanResponse.from(p, 0);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Transactional
    public PlanResponse update(@PathVariable UUID id, @Valid @RequestBody UpdatePlanRequest req) {
        MembershipPlan p = repo.findById(id).orElseThrow(() -> AppException.notFound("Plan"));

        // Track whether anything that would change Stripe pricing changed, so we
        // can deprecate the old Stripe Price and create a new one. Stripe Prices
        // are immutable — you can never edit a price, only archive and replace.
        BigDecimal oldPrice = p.getPrice();
        String oldCurrency = p.getCurrency();
        MembershipPlan.BillingInterval oldInterval = p.getBillingInterval();
        Integer oldCount = p.getIntervalCount();

        if (req.name() != null) p.setName(req.name());
        if (req.description() != null) p.setDescription(req.description());
        if (req.price() != null) p.setPrice(req.price());
        if (req.currency() != null) p.setCurrency(req.currency());
        if (req.billingInterval() != null) p.setBillingInterval(req.billingInterval());
        if (req.intervalCount() != null) p.setIntervalCount(req.intervalCount());
        if (req.trialDays() != null) p.setTrialDays(req.trialDays());

        boolean pricingChanged = !java.util.Objects.equals(oldPrice, p.getPrice())
                || !java.util.Objects.equals(oldCurrency, p.getCurrency())
                || oldInterval != p.getBillingInterval()
                || !java.util.Objects.equals(oldCount, p.getIntervalCount());

        if (pricingChanged && p.getStripePriceId() != null) {
            // Archive old Stripe Price, create new one. Existing subscriptions
            // on the old price keep working — Stripe doesn't auto-migrate.
            stripe.archivePrice(p.getStripePriceId());
            String newPriceId = stripe.createPriceForPlan(p);
            if (newPriceId != null) p.setStripePriceId(newPriceId);
        }

        long subs = subRepo.countActiveByPlanId(p.getId());
        return PlanResponse.from(p, subs);
    }

    @PostMapping("/{id}/activate")
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Transactional
    public PlanResponse activate(@PathVariable UUID id) {
        MembershipPlan p = repo.findById(id).orElseThrow(() -> AppException.notFound("Plan"));
        p.setActive(true);
        long subs = subRepo.countActiveByPlanId(p.getId());
        return PlanResponse.from(p, subs);
    }

    @PostMapping("/{id}/deactivate")
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Transactional
    public PlanResponse deactivate(@PathVariable UUID id) {
        MembershipPlan p = repo.findById(id).orElseThrow(() -> AppException.notFound("Plan"));
        p.setActive(false);
        long subs = subRepo.countActiveByPlanId(p.getId());
        return PlanResponse.from(p, subs);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Transactional
    public org.springframework.http.ResponseEntity<Void> delete(@PathVariable UUID id) {
        MembershipPlan p = repo.findById(id).orElseThrow(() -> AppException.notFound("Plan"));
        // Refuse to delete plans with active subscribers; force the user to deactivate
        // first, which keeps the historical record intact.
        long active = subRepo.countActiveByPlanId(p.getId());
        if (active > 0) {
            throw AppException.badRequest(
                "Cannot delete plan with " + active + " active subscriber(s). " +
                "Deactivate it instead — it will keep the history but hide it from new sign-ups.");
        }
        if (p.getStripePriceId() != null) stripe.archivePrice(p.getStripePriceId());
        repo.delete(p);
        return org.springframework.http.ResponseEntity.noContent().build();
    }
}
