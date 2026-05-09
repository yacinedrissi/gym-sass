package com.gymsaas.billing;

import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Year;
import java.util.UUID;

/**
 * Generates per-tenant, per-year sequential invoice numbers in the format
 * {@code INV-YYYY-NNNN}. The query uses native SQL with an integer cast on the
 * trailing sequence, so non-conforming legacy numbers are ignored cleanly.
 *
 * <p>Concurrency: callers are expected to be inside a transaction. If two
 * concurrent transactions read the same MAX, one will fail at INSERT time on
 * the unique index {@code idx_inv_number(tenant_id, invoice_number)} — retry
 * the operation in that case (rare in practice).
 */
@Component
@RequiredArgsConstructor
public class InvoiceNumberGenerator {

    private final InvoiceRepository repo;

    public String next() {
        UUID tenantId = TenantContext.requireTenantId();
        String prefix = "INV-" + Year.now().getValue() + "-";
        int max = repo.findMaxSequenceForPrefix(tenantId, prefix + "%");
        return prefix + String.format("%04d", max + 1);
    }
}
