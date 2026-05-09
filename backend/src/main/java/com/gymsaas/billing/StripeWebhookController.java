package com.gymsaas.billing;

import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.net.Webhook;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/v1/webhooks")
@RequiredArgsConstructor
public class StripeWebhookController {

    private final StripeProperties props;
    private final SubscriptionRepository subRepo;
    private final InvoiceRepository invoiceRepo;

    @PostMapping("/stripe")
    public ResponseEntity<String> handle(@RequestBody String payload,
                                         @RequestHeader("Stripe-Signature") String sigHeader) {
        Event event;
        try {
            event = Webhook.constructEvent(payload, sigHeader, props.webhookSecret());
        } catch (SignatureVerificationException ex) {
            log.warn("Stripe webhook signature verification failed");
            return ResponseEntity.badRequest().body("invalid signature");
        }

        log.info("Stripe event received: {}", event.getType());
        EventDataObjectDeserializer deser = event.getDataObjectDeserializer();

        switch (event.getType()) {
            case "customer.subscription.created",
                 "customer.subscription.updated",
                 "customer.subscription.deleted" -> deser.getObject().ifPresent(obj -> {
                if (obj instanceof com.stripe.model.Subscription s) {
                    subRepo.findByStripeSubscriptionId(s.getId()).ifPresent(local -> {
                        local.setStatus(StripeBillingService.mapStatus(s.getStatus()));
                        local.setCancelAtPeriodEnd(Boolean.TRUE.equals(s.getCancelAtPeriodEnd()));
                        subRepo.save(local);
                    });
                }
            });
            case "invoice.payment_succeeded" -> deser.getObject().ifPresent(obj -> {
                if (obj instanceof com.stripe.model.Invoice inv) {
                    invoiceRepo.findByStripeInvoiceId(inv.getId()).ifPresent(local -> {
                        local.setStatus(Invoice.InvoiceStatus.PAID);
                        local.setPaidAt(java.time.Instant.now());
                        invoiceRepo.save(local);
                    });
                }
            });
            case "invoice.payment_failed" -> deser.getObject().ifPresent(obj -> {
                if (obj instanceof com.stripe.model.Invoice inv) {
                    invoiceRepo.findByStripeInvoiceId(inv.getId()).ifPresent(local -> {
                        local.setStatus(Invoice.InvoiceStatus.OPEN);
                        invoiceRepo.save(local);
                    });
                }
            });

            // ---- Manual one-shot invoice payments via PaymentIntent ----
            case "payment_intent.succeeded" -> deser.getObject().ifPresent(obj -> {
                if (obj instanceof com.stripe.model.PaymentIntent pi) {
                    invoiceRepo.findByStripePaymentIntentId(pi.getId()).ifPresent(inv -> {
                        // Mark paid + populate amount/method from the Stripe payload.
                        // Stripe amounts are in minor units (cents); convert back.
                        java.math.BigDecimal paid = java.math.BigDecimal.valueOf(pi.getAmountReceived())
                                .movePointLeft(2);
                        java.math.BigDecimal already = inv.getAmountPaid() != null
                                ? inv.getAmountPaid() : java.math.BigDecimal.ZERO;
                        inv.setAmountPaid(already.add(paid));
                        inv.setStatus(inv.getAmountPaid().compareTo(inv.getTotal()) >= 0
                                ? Invoice.InvoiceStatus.PAID
                                : Invoice.InvoiceStatus.PARTIALLY_PAID);
                        if (inv.getStatus() == Invoice.InvoiceStatus.PAID) {
                            inv.setPaidAt(java.time.Instant.now());
                        }
                        inv.setPaymentMethod(Invoice.PaymentMethod.CARD);
                        invoiceRepo.save(inv);
                        log.info("Invoice {} marked PAID via payment_intent.succeeded", inv.getInvoiceNumber());
                    });
                }
            });
            case "payment_intent.payment_failed" -> deser.getObject().ifPresent(obj -> {
                if (obj instanceof com.stripe.model.PaymentIntent pi) {
                    log.warn("Stripe payment failed for intent {}: {}",
                            pi.getId(),
                            pi.getLastPaymentError() != null ? pi.getLastPaymentError().getMessage() : "unknown");
                    // Don't change invoice status — it was OPEN and stays OPEN.
                    // Frontend will see the error from Stripe Elements directly.
                }
            });
            default -> log.debug("Unhandled Stripe event type: {}", event.getType());
        }

        return ResponseEntity.ok("ok");
    }
}
