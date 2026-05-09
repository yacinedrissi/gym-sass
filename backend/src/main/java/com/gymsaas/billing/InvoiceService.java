package com.gymsaas.billing;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.Gym;
import com.gymsaas.tenant.GymRepository;
import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class InvoiceService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final int MONEY_SCALE = 2;

    private final InvoiceRepository repo;
    private final InvoiceNumberGenerator numberGen;
    private final MemberRepository memberRepo;
    private final GymRepository gymRepo;

    public InvoiceDtos.InvoiceResponse create(InvoiceDtos.CreateInvoiceRequest req) {
        Member member = memberRepo.findById(req.memberId())
                .orElseThrow(() -> AppException.notFound("Member"));

        Invoice inv = Invoice.builder()
                .invoiceNumber(numberGen.next())
                .memberId(member.getId())
                .subscriptionId(req.subscriptionId())
                .currency(req.currency())
                .issuedAt(req.issuedAt() != null ? req.issuedAt() : LocalDate.now())
                .dueAt(req.dueAt())
                .billedToName(req.billedToName() != null ? req.billedToName()
                        : member.getFirstName() + " " + member.getLastName())
                .billedToEmail(req.billedToEmail() != null ? req.billedToEmail() : member.getEmail())
                .billedToAddress(req.billedToAddress() != null ? req.billedToAddress() : member.getAddress())
                .billedToTaxId(req.billedToTaxId())
                .notes(req.notes())
                .terms(req.terms())
                .locale(req.locale() != null ? req.locale() : defaultLocale())
                .discount(req.discount() != null ? req.discount() : BigDecimal.ZERO)
                .status(Invoice.InvoiceStatus.DRAFT)
                .source(Invoice.InvoiceSource.MANUAL)
                .subtotal(BigDecimal.ZERO)
                .total(BigDecimal.ZERO)
                .build();

        for (var li : req.lineItems()) {
            inv.addLineItem(buildLineItem(li));
        }
        recomputeTotals(inv);
        return InvoiceDtos.InvoiceResponse.from(repo.save(inv));
    }

    public InvoiceDtos.InvoiceResponse update(UUID id, InvoiceDtos.UpdateInvoiceRequest req) {
        Invoice inv = find(id);
        if (!inv.isEditable()) {
            throw AppException.badRequest("Invoice is " + inv.getStatus() + " and cannot be edited");
        }

        if (req.issuedAt() != null) inv.setIssuedAt(req.issuedAt());
        if (req.dueAt() != null) inv.setDueAt(req.dueAt());
        if (req.billedToName() != null) inv.setBilledToName(req.billedToName());
        if (req.billedToEmail() != null) inv.setBilledToEmail(req.billedToEmail());
        if (req.billedToAddress() != null) inv.setBilledToAddress(req.billedToAddress());
        if (req.billedToTaxId() != null) inv.setBilledToTaxId(req.billedToTaxId());
        if (req.notes() != null) inv.setNotes(req.notes());
        if (req.terms() != null) inv.setTerms(req.terms());
        if (req.locale() != null) inv.setLocale(req.locale());
        if (req.discount() != null) inv.setDiscount(req.discount());

        if (req.lineItems() != null) {
            inv.getLineItems().clear();
            int pos = 0;
            for (var li : req.lineItems()) {
                var item = buildLineItem(li);
                item.setPosition(pos++);
                item.setInvoice(inv);
                inv.getLineItems().add(item);
            }
        }

        recomputeTotals(inv);
        return InvoiceDtos.InvoiceResponse.from(inv);
    }

    public InvoiceDtos.InvoiceResponse issue(UUID id) {
        Invoice inv = find(id);
        if (inv.getStatus() != Invoice.InvoiceStatus.DRAFT) {
            throw AppException.badRequest("Only DRAFT invoices can be issued");
        }
        if (inv.getLineItems().isEmpty()) {
            throw AppException.badRequest("Cannot issue an invoice with no line items");
        }
        inv.setStatus(Invoice.InvoiceStatus.OPEN);
        return InvoiceDtos.InvoiceResponse.from(inv);
    }

    public InvoiceDtos.InvoiceResponse recordPayment(UUID id, InvoiceDtos.RecordPaymentRequest req) {
        Invoice inv = find(id);
        if (inv.getStatus() == Invoice.InvoiceStatus.VOID
                || inv.getStatus() == Invoice.InvoiceStatus.PAID) {
            throw AppException.badRequest("Invoice cannot accept payments in status " + inv.getStatus());
        }

        BigDecimal newPaid = inv.getAmountPaid().add(req.amount()).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        if (newPaid.compareTo(inv.getTotal()) > 0) {
            throw AppException.badRequest("Payment exceeds invoice total");
        }
        inv.setAmountPaid(newPaid);
        inv.setPaymentMethod(req.method());

        if (newPaid.compareTo(inv.getTotal()) == 0) {
            inv.setStatus(Invoice.InvoiceStatus.PAID);
            inv.setPaidAt(Instant.now());
        } else {
            inv.setStatus(Invoice.InvoiceStatus.PARTIALLY_PAID);
        }
        return InvoiceDtos.InvoiceResponse.from(inv);
    }

    public InvoiceDtos.InvoiceResponse voidInvoice(UUID id) {
        Invoice inv = find(id);
        if (inv.getStatus() == Invoice.InvoiceStatus.PAID) {
            throw AppException.badRequest("Cannot void a fully paid invoice; issue a credit note instead");
        }
        inv.setStatus(Invoice.InvoiceStatus.VOID);
        return InvoiceDtos.InvoiceResponse.from(inv);
    }

    public void delete(UUID id) {
        Invoice inv = find(id);
        if (inv.getStatus() != Invoice.InvoiceStatus.DRAFT) {
            throw AppException.badRequest("Only DRAFT invoices can be deleted");
        }
        repo.delete(inv);
    }

    @Transactional(readOnly = true)
    public Page<InvoiceDtos.InvoiceResponse> list(Invoice.InvoiceStatus status, UUID memberId,
                                                  LocalDate from, LocalDate to, Pageable pageable) {
        return repo.search(status, memberId, from, to, pageable)
                .map(InvoiceDtos.InvoiceResponse::from);
    }

    @Transactional(readOnly = true)
    public InvoiceDtos.InvoiceResponse get(UUID id) {
        return InvoiceDtos.InvoiceResponse.from(find(id));
    }

    @Transactional(readOnly = true)
    public Invoice findEntity(UUID id) {
        return find(id);
    }

    /**
     * Like {@link #findEntity(UUID)} but enforces that the current user can
     * see this invoice. Members can only see invoices billed to their own
     * member record; staff/owner see anything in their tenant.
     *
     * <p>Distinct from {@link #findEntity} so internal jobs (PDF rendering,
     * webhooks) bypass the role check.
     */
    @Transactional(readOnly = true)
    public Invoice findEntityForCurrentUser(UUID id) {
        Invoice inv = find(id);
        com.gymsaas.security.AuthPrincipal me = currentPrincipal();
        if (me.isMember()) {
            // Resolve member by user id; allow only own invoices
            UUID mineMemberId = memberRepo.findByUserId(me.userId())
                    .map(Member::getId)
                    .orElseThrow(() -> AppException.forbidden("No member record"));
            if (!mineMemberId.equals(inv.getMemberId())) {
                throw AppException.forbidden("Not your invoice");
            }
        }
        return inv;
    }

    private com.gymsaas.security.AuthPrincipal currentPrincipal() {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof com.gymsaas.security.AuthPrincipal p)) {
            throw AppException.forbidden("Not authenticated");
        }
        return p;
    }

    @Transactional(readOnly = true)
    public Member findMember(UUID memberId) {
        return memberRepo.findById(memberId).orElseThrow(() -> AppException.notFound("Member"));
    }

    @Transactional(readOnly = true)
    public Gym findGym(UUID tenantId) {
        return gymRepo.findById(tenantId).orElseThrow(() -> AppException.notFound("Gym"));
    }

    // ---- internal helpers -------------------------------------------------

    private Invoice find(UUID id) {
        return repo.findById(id).orElseThrow(() -> AppException.notFound("Invoice"));
    }

    private InvoiceLineItem buildLineItem(InvoiceDtos.LineItemRequest req) {
        BigDecimal qty = req.quantity().setScale(3, RoundingMode.HALF_UP);
        BigDecimal unit = req.unitPrice().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal taxRate = req.taxRate() != null ? req.taxRate() : BigDecimal.ZERO;

        BigDecimal lineSub = qty.multiply(unit).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal lineTax = lineSub.multiply(taxRate)
                .divide(HUNDRED, MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal lineTotal = lineSub.add(lineTax);

        return InvoiceLineItem.builder()
                .description(req.description())
                .quantity(qty)
                .unitPrice(unit)
                .taxRate(taxRate)
                .lineSubtotal(lineSub)
                .lineTax(lineTax)
                .lineTotal(lineTotal)
                .build();
    }

    private void recomputeTotals(Invoice inv) {
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal tax = BigDecimal.ZERO;
        for (var li : inv.getLineItems()) {
            subtotal = subtotal.add(li.getLineSubtotal());
            tax = tax.add(li.getLineTax());
        }
        BigDecimal discount = inv.getDiscount() != null ? inv.getDiscount() : BigDecimal.ZERO;
        BigDecimal total = subtotal.add(tax).subtract(discount);
        if (total.signum() < 0) total = BigDecimal.ZERO;

        inv.setSubtotal(subtotal.setScale(MONEY_SCALE, RoundingMode.HALF_UP));
        inv.setTax(tax.setScale(MONEY_SCALE, RoundingMode.HALF_UP));
        inv.setTotal(total.setScale(MONEY_SCALE, RoundingMode.HALF_UP));
    }

    private String defaultLocale() {
        UUID tenantId = TenantContext.getTenantId();
        if (tenantId == null) return "en";
        return gymRepo.findById(tenantId)
                .map(g -> {
                    String country = g.getCountry();
                    if ("MA".equalsIgnoreCase(country)) return "fr";
                    return "en";
                })
                .orElse("en");
    }
}
