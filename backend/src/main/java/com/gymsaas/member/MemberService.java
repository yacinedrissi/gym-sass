package com.gymsaas.member;

import java.time.LocalDate;
import java.time.Year;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.tenant.TenantContext;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class MemberService {

    private final MemberRepository repo;
    private final com.gymsaas.plan.MembershipPlanRepository planRepo;
    private final com.gymsaas.billing.SubscriptionRepository subRepo;
    private final com.gymsaas.billing.InvoiceRepository invoiceRepo;
    private final com.gymsaas.billing.InvoiceNumberGenerator invoiceNumbers;
    private final com.gymsaas.notification.SystemAlertService alerts;

    public MemberDtos.MemberResponse create(MemberDtos.CreateMemberRequest req) {
        Member m = Member.builder()
                .memberCode(generateMemberCode())
                .firstName(req.firstName())
                .lastName(req.lastName())
                .email(req.email())
                .phone(req.phone())
                .dateOfBirth(req.dateOfBirth())
                .gender(req.gender())
                .address(req.address())
                .emergencyContactName(req.emergencyContactName())
                .emergencyContactPhone(req.emergencyContactPhone())
                .notes(req.notes())
                .joinedAt(req.joinedAt() != null ? req.joinedAt() : LocalDate.now())
                .status(Member.MemberStatus.ACTIVE)
                .build();
        m = repo.save(m);

        // If a plan was selected at creation time, also create a subscription
        // and an invoice. Caller controls whether the invoice is marked paid.
        if (req.planId() != null) {
            attachSubscriptionAndInvoice(
                    m, req.planId(),
                    req.joinedAt() != null ? req.joinedAt() : LocalDate.now(),
                    Boolean.TRUE.equals(req.paid()),
                    req.paymentMethod());
        }
        return MemberDtos.MemberResponse.from(m);
    }

    /**
     * Subscribe an existing member to a plan and bill them.
     * Used both by the create-with-plan flow and the renew/upgrade action
     * on a member's detail page.
     */
    public MemberDtos.MemberResponse subscribe(UUID memberId, MemberDtos.SubscribeRequest req) {
        Member m = find(memberId);
        attachSubscriptionAndInvoice(
                m, req.planId(),
                req.startDate() != null ? req.startDate() : LocalDate.now(),
                Boolean.TRUE.equals(req.paid()),
                req.paymentMethod());
        // Subscribing reactivates a suspended/inactive member
        if (m.getStatus() != Member.MemberStatus.ACTIVE) {
            m.setStatus(Member.MemberStatus.ACTIVE);
        }
        return MemberDtos.MemberResponse.from(m);
    }

    private void attachSubscriptionAndInvoice(Member m, UUID planId, LocalDate startDate,
            boolean paid, String paymentMethod) {
        com.gymsaas.plan.MembershipPlan plan = planRepo.findById(planId)
                .orElseThrow(() -> AppException.notFound("Plan"));

        // Compute end date based on plan interval. Owner-controlled in the plan
        // (e.g. interval=MONTH, count=3 → +3 months from start).
        LocalDate endDate = computeEnd(startDate, plan);

        com.gymsaas.billing.Subscription sub = com.gymsaas.billing.Subscription.builder()
                .memberId(m.getId())
                .planId(plan.getId())
                .status(com.gymsaas.billing.Subscription.SubscriptionStatus.ACTIVE)
                .startDate(startDate)
                .endDate(endDate)
                .currentPeriodStart(startDate.atStartOfDay(java.time.ZoneOffset.UTC).toInstant())
                .currentPeriodEnd(endDate.atStartOfDay(java.time.ZoneOffset.UTC).toInstant())
                .cancelAtPeriodEnd(false)
                .build();
        subRepo.save(sub);

        // Generate one invoice for this subscription period.
        java.math.BigDecimal price = plan.getPrice();
        com.gymsaas.billing.Invoice inv = com.gymsaas.billing.Invoice.builder()
                .invoiceNumber(invoiceNumbers.next())
                .subscriptionId(sub.getId())
                .memberId(m.getId())
                .billedToName(m.getFirstName() + " " + m.getLastName())
                .billedToEmail(m.getEmail())
                .billedToAddress(m.getAddress())
                .subtotal(price)
                .total(price)
                .currency(plan.getCurrency())
                .status(paid ? com.gymsaas.billing.Invoice.InvoiceStatus.PAID
                        : com.gymsaas.billing.Invoice.InvoiceStatus.OPEN)
                .source(com.gymsaas.billing.Invoice.InvoiceSource.MANUAL)
                .issuedAt(LocalDate.now())
                .dueAt(LocalDate.now().plus(java.time.Period.ofDays(7)))
                .paidAt(paid ? java.time.Instant.now() : null)
                .paymentMethod(toPaymentMethod(paid, paymentMethod))
                .amountPaid(paid ? price : java.math.BigDecimal.ZERO)
                .build();
        com.gymsaas.billing.Invoice savedInv = invoiceRepo.save(inv);

        // Build the single line item for this plan period. The entity has
        // pre-computed columns for subtotal/tax/total — they're NOT NULL in
        // the schema so we MUST set them here, not rely on Hibernate to
        // derive them. Without this, the INSERT fails with:
        // ERROR: null value in column "line_subtotal" of relation "invoice_line_items"
        // because the previous version called a non-existent .total(price)
        // builder method which silently did nothing.
        java.math.BigDecimal qty = java.math.BigDecimal.ONE;
        java.math.BigDecimal lineSub = price; // qty (1) × unitPrice
        java.math.BigDecimal lineTax = java.math.BigDecimal.ZERO; // no tax for plan billing
        java.math.BigDecimal lineTot = lineSub.add(lineTax);
        com.gymsaas.billing.InvoiceLineItem line = com.gymsaas.billing.InvoiceLineItem.builder()
                .position(0)
                .description(plan.getName() + " — " + plan.getIntervalCount() + " " + plan.getBillingInterval())
                .quantity(qty)
                .unitPrice(price)
                .taxRate(java.math.BigDecimal.ZERO)
                .lineSubtotal(lineSub)
                .lineTax(lineTax)
                .lineTotal(lineTot)
                .build();
        savedInv.addLineItem(line);

        if (paid) {
            alerts.emit(
                    com.gymsaas.notification.SystemAlert.Kind.PAYMENT_RECEIVED,
                    com.gymsaas.notification.SystemAlert.Severity.SUCCESS,
                    "Payment received",
                    m.getFirstName() + " " + m.getLastName() + " · " + price + " " + plan.getCurrency()
                            + " · " + plan.getName(),
                    "/invoices/" + savedInv.getId(),
                    savedInv.getId());
        }
    }

    private LocalDate computeEnd(LocalDate start, com.gymsaas.plan.MembershipPlan plan) {
        int n = Math.max(1, plan.getIntervalCount());
        return switch (plan.getBillingInterval()) {
            case DAY -> start.plusDays(n);
            case WEEK -> start.plusWeeks(n);
            case MONTH -> start.plusMonths(n);
            case YEAR -> start.plusYears(n);
        };
    }

    /**
     * Convert the inbound paymentMethod string (from the frontend) to the
     * Invoice.PaymentMethod enum. Returns null when the invoice isn't being
     * marked paid. Falls back to OTHER for unrecognized values rather than
     * throwing — staff already chose to mark paid; refusing the entire request
     * over a typo is hostile UX.
     */
    private com.gymsaas.billing.Invoice.PaymentMethod toPaymentMethod(boolean paid, String raw) {
        if (!paid)
            return null;
        if (raw == null || raw.isBlank()) {
            return com.gymsaas.billing.Invoice.PaymentMethod.CASH;
        }
        try {
            return com.gymsaas.billing.Invoice.PaymentMethod.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return com.gymsaas.billing.Invoice.PaymentMethod.OTHER;
        }
    }

    @Transactional(readOnly = true)
    public Page<MemberDtos.MemberResponse> list(String search, Pageable pageable) {
        Page<Member> page = (search == null || search.isBlank())
                ? repo.findAll(pageable)
                : repo.search(search, pageable);
        return page.map(MemberDtos.MemberResponse::from);
    }

    @Transactional(readOnly = true)
    public MemberDtos.MemberResponse get(UUID id) {
        return MemberDtos.MemberResponse.from(find(id));
    }

    public MemberDtos.MemberResponse update(UUID id, MemberDtos.UpdateMemberRequest req) {
        Member m = find(id);
        if (req.firstName() != null)
            m.setFirstName(req.firstName());
        if (req.lastName() != null)
            m.setLastName(req.lastName());
        if (req.email() != null)
            m.setEmail(req.email());
        if (req.phone() != null)
            m.setPhone(req.phone());
        if (req.dateOfBirth() != null)
            m.setDateOfBirth(req.dateOfBirth());
        if (req.gender() != null)
            m.setGender(req.gender());
        if (req.address() != null)
            m.setAddress(req.address());
        if (req.emergencyContactName() != null)
            m.setEmergencyContactName(req.emergencyContactName());
        if (req.emergencyContactPhone() != null)
            m.setEmergencyContactPhone(req.emergencyContactPhone());
        if (req.notes() != null)
            m.setNotes(req.notes());
        if (req.status() != null)
            m.setStatus(req.status());
        return MemberDtos.MemberResponse.from(m);
    }

    public void delete(UUID id) {
        Member m = find(id);
        m.setStatus(Member.MemberStatus.CANCELLED);
    }

    /** Used by suspend/activate endpoints — narrower than full update. */
    public MemberDtos.MemberResponse setStatus(UUID id, Member.MemberStatus status) {
        Member m = find(id);
        Member.MemberStatus prev = m.getStatus();
        m.setStatus(status);
        if (prev != status) {
            String name = m.getFirstName() + " " + m.getLastName();
            String link = "/members/" + m.getId();
            if (status == Member.MemberStatus.SUSPENDED) {
                alerts.emit(
                        com.gymsaas.notification.SystemAlert.Kind.MEMBER_SUSPENDED,
                        com.gymsaas.notification.SystemAlert.Severity.WARNING,
                        "Member suspended",
                        name + " (" + m.getMemberCode() + ") was suspended.",
                        link, m.getId());
            } else if (status == Member.MemberStatus.ACTIVE && prev == Member.MemberStatus.SUSPENDED) {
                alerts.emit(
                        com.gymsaas.notification.SystemAlert.Kind.MEMBER_REACTIVATED,
                        com.gymsaas.notification.SystemAlert.Severity.SUCCESS,
                        "Member reactivated",
                        name + " (" + m.getMemberCode() + ") is back to active.",
                        link, m.getId());
            }
        }
        return MemberDtos.MemberResponse.from(m);
    }

    @Transactional(readOnly = true)
    public MemberStats stats() {
        TenantContext.requireTenantId();
        long active = repo.countByStatus(Member.MemberStatus.ACTIVE);
        long inactive = repo.countByStatus(Member.MemberStatus.INACTIVE);
        long suspended = repo.countByStatus(Member.MemberStatus.SUSPENDED);
        return new MemberStats(active, inactive, suspended, active + inactive + suspended);
    }

    private Member find(UUID id) {
        return repo.findById(id).orElseThrow(() -> AppException.notFound("Member"));
    }

    private String generateMemberCode() {
        // Format: GM-YYYY-XXXXXX
        int rand = ThreadLocalRandom.current().nextInt(100000, 999999);
        return "GM-" + Year.now().getValue() + "-" + rand;
    }

    public record MemberStats(long active, long inactive, long suspended, long total) {
    }
}
