package com.gymsaas.billing;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "invoices", indexes = {
        @Index(name = "idx_inv_tenant", columnList = "tenant_id"),
        @Index(name = "idx_inv_subscription", columnList = "subscription_id"),
        @Index(name = "idx_inv_member", columnList = "member_id"),
        @Index(name = "idx_inv_status", columnList = "tenant_id,status"),
        @Index(name = "idx_inv_number", columnList = "tenant_id,invoice_number", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Invoice extends TenantAwareEntity {

    @Column(name = "invoice_number", nullable = false, length = 40)
    private String invoiceNumber;

    @Column(name = "subscription_id")
    private UUID subscriptionId;

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    /** Snapshot of recipient for the invoice (independent of member edits). */
    @Column(name = "billed_to_name", length = 200)
    private String billedToName;

    @Column(name = "billed_to_email", length = 160)
    private String billedToEmail;

    @Column(name = "billed_to_address", length = 500)
    private String billedToAddress;

    @Column(name = "billed_to_tax_id", length = 60)
    private String billedToTaxId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal tax = BigDecimal.ZERO;

    @Column(precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal discount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    @Column(precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal amountPaid = BigDecimal.ZERO;

    @Column(nullable = false, length = 8)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InvoiceStatus status;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private InvoiceSource source = InvoiceSource.MANUAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", length = 20)
    private PaymentMethod paymentMethod;

    @Column(name = "issued_at", nullable = false)
    private LocalDate issuedAt;

    @Column(name = "due_at")
    private LocalDate dueAt;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(length = 1000)
    private String notes;

    @Column(length = 500)
    private String terms;

    /** ISO 639-1 code: en, fr, ar — used for PDF generation. */
    @Column(length = 4)
    @Builder.Default
    private String locale = "en";

    @Column(name = "stripe_invoice_id", length = 80)
    private String stripeInvoiceId;

    @Column(name = "hosted_invoice_url", length = 500)
    private String hostedInvoiceUrl;

    @Column(name = "pdf_url", length = 500)
    private String pdfUrl;

    /** Stripe PaymentIntent id when the invoice has been (or is being) paid online.
     *  Used to make /pay-online idempotent — repeated calls return the same intent
     *  rather than creating duplicates. */
    @Column(name = "stripe_payment_intent_id", length = 80)
    private String stripePaymentIntentId;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true,
               fetch = FetchType.EAGER)
    @OrderBy("position ASC")
    @Builder.Default
    private List<InvoiceLineItem> lineItems = new ArrayList<>();

    public void addLineItem(InvoiceLineItem item) {
        item.setInvoice(this);
        item.setPosition(this.lineItems.size());
        this.lineItems.add(item);
    }

    public boolean isEditable() {
        return status == InvoiceStatus.DRAFT;
    }

    public enum InvoiceStatus { DRAFT, OPEN, PAID, PARTIALLY_PAID, VOID, UNCOLLECTIBLE }
    public enum InvoiceSource { MANUAL, STRIPE_AUTO }
    public enum PaymentMethod { CASH, BANK_TRANSFER, CARD, CHECK, OTHER }
}
