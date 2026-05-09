package com.gymsaas.platform;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.tenant.Gym;
import com.gymsaas.tenant.GymRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

/**
 * Platform-level billing for the SaaS operator.
 *
 * <p>Runs a daily scheduled job that:
 * <ul>
 *   <li>Marks OPEN invoices as OVERDUE when {@code due_at < today}.</li>
 *   <li>Moves the gym's status to {@code PAST_DUE} if any invoice is overdue.</li>
 *   <li>Auto-suspends any gym that has been past due for more than the
 *       configured threshold (default 7 days).</li>
 * </ul>
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class PlatformBillingService {

    private final PlatformInvoiceRepository invoiceRepo;
    private final GymRepository gymRepo;

    /** Configurable via application.yml: platform.billing.suspend-after-days */
    @Value("${platform.billing.suspend-after-days:7}")
    private int suspendAfterDays;

    /** When false, the daily job runs but does not actually suspend gyms (dry-run). */
    @Value("${platform.billing.auto-suspend-enabled:true}")
    private boolean autoSuspendEnabled;

    // ---- public API for super-admin -----------------------------------

    @Transactional
    public PlatformInvoice issueInvoice(UUID gymId, BigDecimal amount, String currency,
                                        LocalDate periodStart, LocalDate periodEnd,
                                        LocalDate dueAt) {
        Gym gym = gymRepo.findById(gymId).orElseThrow(() -> AppException.notFound("Gym"));
        PlatformInvoice inv = PlatformInvoice.builder()
                .gymId(gymId)
                .invoiceNumber(nextInvoiceNumber())
                .periodStart(periodStart)
                .periodEnd(periodEnd)
                .amount(amount)
                .currency(currency != null ? currency : gym.getCurrency())
                .issuedAt(LocalDate.now())
                .dueAt(dueAt)
                .status(PlatformInvoice.Status.OPEN)
                .build();

        gym.setNextPaymentDueAt(dueAt);
        return invoiceRepo.save(inv);
    }

    @Transactional
    public PlatformInvoice markPaid(UUID invoiceId, String note) {
        PlatformInvoice inv = invoiceRepo.findById(invoiceId)
                .orElseThrow(() -> AppException.notFound("Platform invoice"));
        if (inv.getStatus() == PlatformInvoice.Status.PAID) {
            throw AppException.badRequest("Invoice already paid");
        }
        if (inv.getStatus() == PlatformInvoice.Status.VOID) {
            throw AppException.badRequest("Voided invoices cannot be marked paid");
        }
        inv.setStatus(PlatformInvoice.Status.PAID);
        inv.setPaidAt(Instant.now());
        if (note != null) inv.setNotes(note);

        // Update gym's billing health
        Gym gym = gymRepo.findById(inv.getGymId())
                .orElseThrow(() -> AppException.notFound("Gym"));
        gym.setLastPaymentAt(Instant.now());

        // If gym was past due / suspended due to billing AND no other open overdue invoices remain,
        // restore to ACTIVE.
        boolean hasOtherOverdue = invoiceRepo.findOverdue(LocalDate.now()).stream()
                .anyMatch(other -> other.getGymId().equals(gym.getId())
                        && !other.getId().equals(invoiceId));
        if (!hasOtherOverdue
                && (gym.getStatus() == Gym.GymStatus.PAST_DUE
                    || gym.getStatus() == Gym.GymStatus.SUSPENDED)) {
            gym.setStatus(Gym.GymStatus.ACTIVE);
            gym.setSuspendedAt(null);
            gym.setBillingNote("Reactivated after payment of " + inv.getInvoiceNumber());
            log.info("Gym {} reactivated after payment of invoice {}", gym.getId(), inv.getInvoiceNumber());
        }
        return inv;
    }

    @Transactional
    public PlatformInvoice voidInvoice(UUID invoiceId) {
        PlatformInvoice inv = invoiceRepo.findById(invoiceId)
                .orElseThrow(() -> AppException.notFound("Platform invoice"));
        if (inv.getStatus() == PlatformInvoice.Status.PAID) {
            throw AppException.badRequest("Cannot void a paid invoice");
        }
        inv.setStatus(PlatformInvoice.Status.VOID);
        return inv;
    }

    @Transactional(readOnly = true)
    public Page<PlatformInvoice> list(PlatformInvoice.Status status, UUID gymId, Pageable pageable) {
        return invoiceRepo.search(status, gymId, pageable);
    }

    @Transactional(readOnly = true)
    public List<PlatformInvoice> listForGym(UUID gymId) {
        return invoiceRepo.findByGymIdOrderByIssuedAtDesc(gymId);
    }

    // ---- daily scheduled job ------------------------------------------

    /**
     * Runs every day at 02:00 server time. Cron: sec min hour dom month dow.
     */
    @Scheduled(cron = "${platform.billing.cron:0 0 2 * * *}")
    @Transactional
    public void runDailyBillingCheck() {
        LocalDate today = LocalDate.now();
        log.info("Platform billing daily check starting for {}", today);

        // 1. Mark OPEN invoices that are past due → OVERDUE
        List<PlatformInvoice> nowOverdue = invoiceRepo.findOverdue(today);
        for (PlatformInvoice inv : nowOverdue) {
            inv.setStatus(PlatformInvoice.Status.OVERDUE);
            log.info("Invoice {} is now OVERDUE (gym {}, due {})",
                    inv.getInvoiceNumber(), inv.getGymId(), inv.getDueAt());

            Gym gym = gymRepo.findById(inv.getGymId()).orElse(null);
            if (gym != null && gym.getStatus() == Gym.GymStatus.ACTIVE) {
                gym.setStatus(Gym.GymStatus.PAST_DUE);
                gym.setBillingNote("Invoice " + inv.getInvoiceNumber() + " past due");
            }
        }

        // 2. Auto-suspend gyms whose oldest overdue invoice is older than threshold
        if (autoSuspendEnabled) {
            List<Gym> pastDueGyms = gymRepo.findByStatus(Gym.GymStatus.PAST_DUE);
            for (Gym gym : pastDueGyms) {
                List<PlatformInvoice> gymOverdue = invoiceRepo.findByGymIdOrderByIssuedAtDesc(gym.getId())
                        .stream()
                        .filter(i -> i.getStatus() == PlatformInvoice.Status.OVERDUE)
                        .toList();
                if (gymOverdue.isEmpty()) continue;

                LocalDate oldestDueAt = gymOverdue.stream()
                        .map(PlatformInvoice::getDueAt)
                        .min(LocalDate::compareTo)
                        .orElse(today);

                long daysPastDue = ChronoUnit.DAYS.between(oldestDueAt, today);
                if (daysPastDue >= suspendAfterDays) {
                    gym.setStatus(Gym.GymStatus.SUSPENDED);
                    gym.setSuspendedAt(Instant.now());
                    gym.setBillingNote("Auto-suspended after " + daysPastDue + " days past due");
                    log.warn("Auto-suspended gym {} ({}) — {} days past due",
                            gym.getId(), gym.getName(), daysPastDue);
                }
            }
        }

        log.info("Platform billing daily check complete");
    }

    // ---- helpers -------------------------------------------------------

    private String nextInvoiceNumber() {
        String prefix = "PLAT-" + Year.now().getValue() + "-";
        Integer max = invoiceRepo.findMaxSequenceForPrefix(prefix + "%");
        int next = (max == null ? 0 : max) + 1;
        return prefix + String.format("%04d", next);
    }
}
