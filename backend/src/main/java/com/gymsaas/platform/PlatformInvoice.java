package com.gymsaas.platform;

import com.gymsaas.common.audit.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Platform-level invoice — the operator (you) billing a gym tenant for SaaS access.
 * Distinct from {@link com.gymsaas.billing.Invoice} which is gym-billing-its-members.
 *
 * <p>Not tenant-scoped: SUPER_ADMIN sees all of these globally.
 */
@Entity
@Table(name = "platform_invoices", indexes = {
        @Index(name = "idx_platinv_gym", columnList = "gym_id"),
        @Index(name = "idx_platinv_status", columnList = "status"),
        @Index(name = "idx_platinv_due", columnList = "due_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PlatformInvoice extends BaseEntity {

    @Column(name = "gym_id", nullable = false)
    private UUID gymId;

    @Column(name = "invoice_number", nullable = false, length = 40, unique = true)
    private String invoiceNumber;

    @Column(name = "period_start", nullable = false)
    private LocalDate periodStart;

    @Column(name = "period_end", nullable = false)
    private LocalDate periodEnd;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 8)
    private String currency;

    @Column(name = "issued_at", nullable = false)
    private LocalDate issuedAt;

    @Column(name = "due_at", nullable = false)
    private LocalDate dueAt;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status;

    @Column(length = 500)
    private String notes;

    public enum Status {
        OPEN,        // issued, not yet paid
        PAID,        // paid (manually marked or via Stripe)
        OVERDUE,     // past due_at, marked by daily job
        VOID
    }
}
