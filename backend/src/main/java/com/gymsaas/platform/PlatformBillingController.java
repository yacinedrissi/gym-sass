package com.gymsaas.platform;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/platform")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SUPER_ADMIN')")
@Tag(name = "Platform Billing")
public class PlatformBillingController {

    private final PlatformBillingService service;

    public record IssueInvoiceRequest(
            @NotNull UUID gymId,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            String currency,
            @NotNull LocalDate periodStart,
            @NotNull LocalDate periodEnd,
            @NotNull LocalDate dueAt
    ) {}

    public record MarkPaidRequest(String note) {}

    public record InvoiceResponse(
            UUID id, UUID gymId, String invoiceNumber,
            LocalDate periodStart, LocalDate periodEnd,
            BigDecimal amount, String currency,
            LocalDate issuedAt, LocalDate dueAt, Instant paidAt,
            PlatformInvoice.Status status, String notes,
            Instant createdAt
    ) {
        public static InvoiceResponse from(PlatformInvoice i) {
            return new InvoiceResponse(
                    i.getId(), i.getGymId(), i.getInvoiceNumber(),
                    i.getPeriodStart(), i.getPeriodEnd(),
                    i.getAmount(), i.getCurrency(),
                    i.getIssuedAt(), i.getDueAt(), i.getPaidAt(),
                    i.getStatus(), i.getNotes(),
                    i.getCreatedAt()
            );
        }
    }

    @GetMapping("/invoices")
    public Page<InvoiceResponse> list(
            @RequestParam(required = false) PlatformInvoice.Status status,
            @RequestParam(required = false) UUID gymId,
            @PageableDefault(size = 20, sort = "createdAt") Pageable pageable) {
        return service.list(status, gymId, pageable).map(InvoiceResponse::from);
    }

    @GetMapping("/invoices/by-gym/{gymId}")
    public List<InvoiceResponse> listForGym(@PathVariable UUID gymId) {
        return service.listForGym(gymId).stream().map(InvoiceResponse::from).toList();
    }

    @PostMapping("/invoices")
    public InvoiceResponse issue(@Valid @RequestBody IssueInvoiceRequest req) {
        return InvoiceResponse.from(service.issueInvoice(
                req.gymId(), req.amount(), req.currency(),
                req.periodStart(), req.periodEnd(), req.dueAt()));
    }

    @PostMapping("/invoices/{id}/mark-paid")
    public InvoiceResponse markPaid(@PathVariable UUID id, @RequestBody(required = false) MarkPaidRequest req) {
        return InvoiceResponse.from(
                service.markPaid(id, req != null ? req.note() : null));
    }

    @PostMapping("/invoices/{id}/void")
    public InvoiceResponse voidInvoice(@PathVariable UUID id) {
        return InvoiceResponse.from(service.voidInvoice(id));
    }

    @PostMapping("/run-daily-check")
    public ResponseEntity<String> runManually() {
        service.runDailyBillingCheck();
        return ResponseEntity.ok("Billing check complete");
    }
}
