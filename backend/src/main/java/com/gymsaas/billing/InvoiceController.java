package com.gymsaas.billing;

import com.gymsaas.billing.pdf.InvoicePdfService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/invoices")
@RequiredArgsConstructor
@Tag(name = "Invoices")
public class InvoiceController {

    private final InvoiceService service;
    private final InvoicePdfService pdfService;
    private final StripeBillingService stripe;

    @GetMapping
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public Page<InvoiceDtos.InvoiceResponse> list(
            @RequestParam(required = false) Invoice.InvoiceStatus status,
            @RequestParam(required = false) UUID memberId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @PageableDefault(size = 20, sort = "issuedAt") Pageable pageable) {
        return service.list(status, memberId, from, to, pageable);
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public InvoiceDtos.InvoiceResponse get(@PathVariable UUID id) {
        // Service does the per-role authorization (members can only see their own)
        return InvoiceDtos.InvoiceResponse.from(service.findEntityForCurrentUser(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Create a draft invoice with custom line items")
    public InvoiceDtos.InvoiceResponse create(@Valid @RequestBody InvoiceDtos.CreateInvoiceRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Edit a DRAFT invoice; OPEN/PAID/VOID invoices are immutable")
    public InvoiceDtos.InvoiceResponse update(@PathVariable UUID id,
                                              @Valid @RequestBody InvoiceDtos.UpdateInvoiceRequest req) {
        return service.update(id, req);
    }

    @PostMapping("/{id}/issue")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Move invoice from DRAFT to OPEN, locking it from edits")
    public InvoiceDtos.InvoiceResponse issue(@PathVariable UUID id) {
        return service.issue(id);
    }

    @PostMapping("/{id}/record-payment")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Record a manual payment (cash, transfer, card, etc.)")
    public InvoiceDtos.InvoiceResponse recordPayment(@PathVariable UUID id,
                                                     @Valid @RequestBody InvoiceDtos.RecordPaymentRequest req) {
        return service.recordPayment(id, req);
    }

    @PostMapping("/{id}/void")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public InvoiceDtos.InvoiceResponse voidInvoice(@PathVariable UUID id) {
        return service.voidInvoice(id);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping(value = "/{id}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Download the invoice as PDF in its configured locale")
    public ResponseEntity<byte[]> pdf(@PathVariable UUID id) {
        Invoice inv = service.findEntity(id);
        var gym = service.findGym(inv.getTenantId());
        byte[] bytes = pdfService.render(inv, gym);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"" + inv.getInvoiceNumber() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }

    /** Returns true if Stripe is configured for online payment. The frontend
     *  uses this to decide whether to show the "Pay online" button or fall
     *  back to "Mark paid manually". */
    @GetMapping("/payment-config")
    @PreAuthorize("isAuthenticated()")
    public java.util.Map<String, Object> paymentConfig() {
        return java.util.Map.of(
                "stripeEnabled", stripe.isConfigured(),
                "publishableKey", stripe.publishableKey()
        );
    }

    /**
     * Create a Stripe PaymentIntent for an OPEN invoice and return its
     * client_secret to the frontend. The frontend uses Stripe Elements with
     * this secret to capture card details and confirm the payment in the
     * browser. The webhook updates the invoice status when the charge clears.
     *
     * <p>Idempotent — calling twice on the same invoice returns the same intent.
     *
     * <p>Authorization: staff can pay any invoice; members can only pay their
     * own. The service-level check rejects members trying to pay someone
     * else's invoice with a 403.
     */
    @PostMapping("/{id}/pay-online")
    @PreAuthorize("isAuthenticated()")
    public java.util.Map<String, String> payOnline(@PathVariable UUID id) {
        Invoice inv = service.findEntityForCurrentUser(id);
        String clientSecret = stripe.createPaymentIntentForInvoice(inv);
        return java.util.Map.of(
                "clientSecret", clientSecret,
                "invoiceNumber", inv.getInvoiceNumber()
        );
    }
}
