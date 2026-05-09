package com.gymsaas.tenant;

import com.gymsaas.billing.InvoiceRepository;
import com.gymsaas.billing.SubscriptionRepository;
import com.gymsaas.user.UserRepository;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@RestController
@RequestMapping("/api/v1/admin/stats")
@RequiredArgsConstructor
@Tag(name = "Admin - Stats")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class AdminStatsController {

    private final GymRepository gymRepo;
    private final UserRepository userRepo;
    private final SubscriptionRepository subRepo;
    private final InvoiceRepository invoiceRepo;

    public record PlatformStats(
            long totalGyms,
            long totalUsers,
            long activeSubscriptions,
            BigDecimal revenueLast30Days
    ) {}

    @GetMapping
    public PlatformStats overview() {
        Instant now = Instant.now();
        Instant thirtyDaysAgo = now.minus(30, ChronoUnit.DAYS);
        BigDecimal revenue = invoiceRepo.sumPaidBetween(thirtyDaysAgo, now);
        return new PlatformStats(
                gymRepo.count(),
                userRepo.count(),
                subRepo.countByStatus(com.gymsaas.billing.Subscription.SubscriptionStatus.ACTIVE),
                revenue == null ? BigDecimal.ZERO : revenue
        );
    }
}
