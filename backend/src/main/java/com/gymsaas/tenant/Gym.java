package com.gymsaas.tenant;

import com.gymsaas.common.audit.BaseEntity;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "gyms", indexes = {
        @Index(name = "idx_gyms_slug", columnList = "slug", unique = true),
        @Index(name = "idx_gyms_status", columnList = "status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Gym extends BaseEntity {

    @NotBlank
    @Column(nullable = false, length = 120)
    private String name;

    @NotBlank
    @Column(nullable = false, length = 80, unique = true)
    private String slug;

    @Column(length = 200)
    private String address;

    @Column(length = 60)
    private String city;

    @Column(length = 60)
    private String country;

    @Column(length = 60)
    private String phone;

    @Column(length = 120)
    private String contactEmail;

    @Column(length = 8)
    private String currency;

    @Column(length = 60)
    private String timezone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private GymStatus status;

    @Column(name = "stripe_customer_id", length = 80)
    private String stripeCustomerId;

    @Column(name = "stripe_subscription_id", length = 80)
    private String stripeSubscriptionId;

    @Column(name = "platform_plan", length = 40)
    private String platformPlan; // STARTER, GROWTH, SCALE

    @Column(name = "trial_ends_at")
    private Instant trialEndsAt;

    /** Monthly fee Anthropic-style operator charges this gym for the platform. */
    @Column(name = "platform_monthly_fee", precision = 12, scale = 2)
    private java.math.BigDecimal platformMonthlyFee;

    /** Last successful platform-fee payment from this gym. */
    @Column(name = "last_payment_at")
    private Instant lastPaymentAt;

    /** When the next platform invoice is due (set when an invoice is issued). */
    @Column(name = "next_payment_due_at")
    private java.time.LocalDate nextPaymentDueAt;

    /** When the auto-suspend job decided to suspend this gym. */
    @Column(name = "suspended_at")
    private Instant suspendedAt;

    /** Optional human-readable note on suspension/reactivation. */
    @Column(name = "billing_note", length = 500)
    private String billingNote;

    // ---- Branding & invoice customization ----------------------------------

    /** Relative URL like /uploads/logo/<uuid>.png. Rendered on invoices. */
    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    /** Tax ID / VAT number printed on invoices (Morocco: ICE / IF). */
    @Column(name = "tax_id", length = 80)
    private String taxId;

    /** Free-text block printed at the top of invoices, under the gym name.
     *  Supports plain text with line breaks. */
    @Column(name = "invoice_header", columnDefinition = "TEXT")
    private String invoiceHeader;

    /** Free-text block printed at the bottom of invoices (terms, thank-you note, etc.). */
    @Column(name = "invoice_footer", columnDefinition = "TEXT")
    private String invoiceFooter;

    public enum GymStatus { TRIAL, ACTIVE, PAST_DUE, SUSPENDED, CANCELLED }
}
