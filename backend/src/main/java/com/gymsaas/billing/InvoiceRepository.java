package com.gymsaas.billing;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    Optional<Invoice> findByStripeInvoiceId(String stripeInvoiceId);

    /** Used by the {@link StripeWebhookController} payment_intent.succeeded handler. */
    Optional<Invoice> findByStripePaymentIntentId(String stripePaymentIntentId);

    List<Invoice> findByMemberIdOrderByIssuedAtDesc(UUID memberId);

    @Query("""
            SELECT i FROM Invoice i
            WHERE (:status IS NULL OR i.status = :status)
            AND (:memberId IS NULL OR i.memberId = :memberId)
            AND (:from IS NULL OR i.issuedAt >= :from)
            AND (:to IS NULL OR i.issuedAt <= :to)
            """)
    Page<Invoice> search(@Param("status") Invoice.InvoiceStatus status,
                         @Param("memberId") UUID memberId,
                         @Param("from") LocalDate from,
                         @Param("to") LocalDate to,
                         Pageable pageable);

    @Query("SELECT COALESCE(SUM(i.amountPaid), 0) FROM Invoice i " +
           "WHERE i.status = com.gymsaas.billing.Invoice$InvoiceStatus.PAID " +
           "AND i.paidAt BETWEEN :from AND :to")
    BigDecimal sumPaidBetween(@Param("from") Instant from, @Param("to") Instant to);

    /**
     * Returns the highest invoice sequence number used this year for the given tenant.
     * Used by InvoiceNumberGenerator. Format: INV-YYYY-NNNN.
     */
    @Query(value = """
            SELECT COALESCE(MAX(
                CAST(SUBSTRING(invoice_number FROM '\\d+$') AS INTEGER)
            ), 0)
            FROM invoices
            WHERE tenant_id = :tenantId
            AND invoice_number LIKE :prefix
            """, nativeQuery = true)
    int findMaxSequenceForPrefix(@Param("tenantId") UUID tenantId,
                                 @Param("prefix") String prefix);
}
