package com.gymsaas.notification;

import com.gymsaas.billing.Subscription;
import com.gymsaas.billing.SubscriptionRepository;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.Gym;
import com.gymsaas.tenant.GymRepository;
import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Daily job that:
 * <ul>
 *   <li>Sends a warning SMS to members whose subscription expires within
 *       the configured window (default 3 days).</li>
 *   <li>Transitions ACTIVE subscriptions whose end date has passed to EXPIRED
 *       and sends an "expired" SMS.</li>
 * </ul>
 *
 * <p>De-duplicates by checking whether the same kind of notification was
 * already sent to the member in the last 24 hours.
 *
 * <p>Runs across all tenants — clears {@link TenantContext} between gyms so
 * Hibernate's tenant filter doesn't bleed.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SubscriptionExpiryJob {

    private final SubscriptionRepository subscriptionRepo;
    private final MemberRepository memberRepo;
    private final GymRepository gymRepo;
    private final NotificationService notifications;
    private final SystemAlertService alerts;

    @Value("${notifications.expiry.warning-days:3}")
    private int warningDays;

    @Value("${notifications.expiry.enabled:true}")
    private boolean enabled;

    /** Runs every day at 09:00 server time so members get morning notifications. */
    @Scheduled(cron = "${notifications.expiry.cron:0 0 9 * * *}")
    @Transactional
    public void runDaily() {
        if (!enabled) return;

        LocalDate today = LocalDate.now();
        LocalDate cutoff = today.plusDays(warningDays);

        log.info("Subscription expiry job starting (warningDays={}, today={})", warningDays, today);

        // 1. Warn members about subscriptions expiring soon
        List<Subscription> expiringSoon = subscriptionRepo.findExpiringBetween(today, cutoff);
        log.info("Found {} subscriptions expiring within {} days", expiringSoon.size(), warningDays);
        for (Subscription sub : expiringSoon) {
            try {
                processExpiringSoon(sub, today);
            } catch (Exception e) {
                log.error("Failed to process expiring subscription {}: {}", sub.getId(), e.getMessage());
            } finally {
                TenantContext.clear();
            }
        }

        // 2. Transition expired subscriptions and notify
        List<Subscription> expired = subscriptionRepo.findExpired(today);
        log.info("Found {} subscriptions past their end date", expired.size());
        for (Subscription sub : expired) {
            try {
                processExpired(sub);
            } catch (Exception e) {
                log.error("Failed to process expired subscription {}: {}", sub.getId(), e.getMessage());
            } finally {
                TenantContext.clear();
            }
        }

        log.info("Subscription expiry job complete");
    }

    private void processExpiringSoon(Subscription sub, LocalDate today) {
        TenantContext.setTenantId(sub.getTenantId());

        if (notifications.alreadySentRecently(sub.getMemberId(),
                Notification.Kind.SUBSCRIPTION_EXPIRING, Duration.ofHours(24))) {
            return;
        }

        Member member = memberRepo.findById(sub.getMemberId()).orElse(null);
        if (member == null || member.getPhone() == null || member.getPhone().isBlank()) {
            return;
        }
        Gym gym = gymRepo.findById(sub.getTenantId()).orElse(null);
        String gymName = gym != null ? gym.getName() : "your gym";

        long daysLeft = java.time.temporal.ChronoUnit.DAYS.between(today, sub.getEndDate());
        String body = String.format(
                "Hi %s, your %s membership expires on %s (%d day%s left). Renew at the front desk to keep training.",
                member.getFirstName(),
                gymName,
                sub.getEndDate().format(DateTimeFormatter.ISO_DATE),
                daysLeft,
                daysLeft == 1 ? "" : "s"
        );
        notifications.sendSmsToMember(sub.getMemberId(), Notification.Kind.SUBSCRIPTION_EXPIRING, body);

        Member exp = memberRepo.findById(sub.getMemberId()).orElse(null);
        if (exp != null) {
            alerts.emit(
                    SystemAlert.Kind.SUBSCRIPTION_EXPIRING,
                    SystemAlert.Severity.WARNING,
                    "Subscription expiring soon",
                    exp.getFirstName() + " " + exp.getLastName() + " · " + daysLeft + " day" +
                            (daysLeft == 1 ? "" : "s") + " left",
                    "/members/" + exp.getId(),
                    sub.getId());
        }
    }

    private void processExpired(Subscription sub) {
        TenantContext.setTenantId(sub.getTenantId());

        sub.setStatus(Subscription.SubscriptionStatus.EXPIRED);
        log.info("Subscription {} (member {}) marked EXPIRED", sub.getId(), sub.getMemberId());

        // Emit a system alert always (even if SMS was already sent recently —
        // the bell feed should reflect today's expirations).
        Member m = memberRepo.findById(sub.getMemberId()).orElse(null);
        if (m != null) {
            alerts.emit(
                    SystemAlert.Kind.SUBSCRIPTION_EXPIRED,
                    SystemAlert.Severity.ERROR,
                    "Subscription expired",
                    m.getFirstName() + " " + m.getLastName() + " (" + m.getMemberCode() + ") subscription expired today.",
                    "/members/" + m.getId(),
                    sub.getId());
        }

        if (notifications.alreadySentRecently(sub.getMemberId(),
                Notification.Kind.SUBSCRIPTION_EXPIRED, Duration.ofDays(7))) {
            return;
        }

        Member member = memberRepo.findById(sub.getMemberId()).orElse(null);
        if (member == null || member.getPhone() == null || member.getPhone().isBlank()) {
            return;
        }
        Gym gym = gymRepo.findById(sub.getTenantId()).orElse(null);
        String gymName = gym != null ? gym.getName() : "your gym";

        String body = String.format(
                "Hi %s, your %s membership has expired. Visit us to renew and resume training.",
                member.getFirstName(), gymName
        );
        notifications.sendSmsToMember(sub.getMemberId(), Notification.Kind.SUBSCRIPTION_EXPIRED, body);
    }
}
