package com.gymsaas.billing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class InvoiceDtos {
    private InvoiceDtos() {}

    public record LineItemRequest(
            @NotBlank @Size(max = 500) String description,
            @NotNull @DecimalMin("0.001") BigDecimal quantity,
            @NotNull @DecimalMin("0.00") BigDecimal unitPrice,
            @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal taxRate
    ) {}

    public record CreateInvoiceRequest(
            @NotNull UUID memberId,
            UUID subscriptionId,
            @NotBlank @Size(max = 8) String currency,
            @NotNull LocalDate issuedAt,
            LocalDate dueAt,
            String billedToName,
            String billedToEmail,
            String billedToAddress,
            String billedToTaxId,
            @NotEmpty @Valid List<LineItemRequest> lineItems,
            @DecimalMin("0.00") BigDecimal discount,
            String notes,
            String terms,
            @Pattern(regexp = "en|fr|ar") String locale
    ) {}

    public record UpdateInvoiceRequest(
            LocalDate issuedAt,
            LocalDate dueAt,
            String billedToName,
            String billedToEmail,
            String billedToAddress,
            String billedToTaxId,
            @Valid List<LineItemRequest> lineItems,
            @DecimalMin("0.00") BigDecimal discount,
            String notes,
            String terms,
            @Pattern(regexp = "en|fr|ar") String locale
    ) {}

    public record RecordPaymentRequest(
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull Invoice.PaymentMethod method,
            String reference
    ) {}

    public record LineItemResponse(
            UUID id, int position, String description,
            BigDecimal quantity, BigDecimal unitPrice, BigDecimal taxRate,
            BigDecimal lineSubtotal, BigDecimal lineTax, BigDecimal lineTotal
    ) {
        public static LineItemResponse from(InvoiceLineItem li) {
            return new LineItemResponse(
                    li.getId(), li.getPosition(), li.getDescription(),
                    li.getQuantity(), li.getUnitPrice(), li.getTaxRate(),
                    li.getLineSubtotal(), li.getLineTax(), li.getLineTotal()
            );
        }
    }

    public record InvoiceResponse(
            UUID id,
            String invoiceNumber,
            UUID memberId,
            UUID subscriptionId,
            String billedToName,
            String billedToEmail,
            String billedToAddress,
            String billedToTaxId,
            BigDecimal subtotal,
            BigDecimal tax,
            BigDecimal discount,
            BigDecimal total,
            BigDecimal amountPaid,
            String currency,
            Invoice.InvoiceStatus status,
            Invoice.InvoiceSource source,
            Invoice.PaymentMethod paymentMethod,
            LocalDate issuedAt,
            LocalDate dueAt,
            Instant paidAt,
            String notes,
            String terms,
            String locale,
            List<LineItemResponse> lineItems
    ) {
        public static InvoiceResponse from(Invoice i) {
            return new InvoiceResponse(
                    i.getId(), i.getInvoiceNumber(),
                    i.getMemberId(), i.getSubscriptionId(),
                    i.getBilledToName(), i.getBilledToEmail(),
                    i.getBilledToAddress(), i.getBilledToTaxId(),
                    i.getSubtotal(), i.getTax(), i.getDiscount(),
                    i.getTotal(), i.getAmountPaid(),
                    i.getCurrency(), i.getStatus(), i.getSource(),
                    i.getPaymentMethod(),
                    i.getIssuedAt(), i.getDueAt(), i.getPaidAt(),
                    i.getNotes(), i.getTerms(), i.getLocale(),
                    i.getLineItems().stream().map(LineItemResponse::from).toList()
            );
        }
    }
}
