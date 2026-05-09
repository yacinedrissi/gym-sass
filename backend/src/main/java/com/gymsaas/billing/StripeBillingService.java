package com.gymsaas.billing;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.plan.MembershipPlan;
import com.gymsaas.plan.MembershipPlanRepository;
import com.stripe.exception.StripeException;
import com.stripe.model.Customer;
import com.stripe.model.PaymentIntent;
import com.stripe.model.Price;
import com.stripe.model.Product;
import com.stripe.param.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

/**
 * Bridges {@link MembershipPlan}/{@link Subscription}/{@link Invoice} entities to
 * Stripe Products, Prices, Subscriptions, and PaymentIntents.
 *
 * <h2>Configuration-driven</h2>
 * Every Stripe call is gated by {@link #isConfigured()}. When the {@code app.stripe.api-key}
 * property is missing or starts with the placeholder {@code "sk_test_replace_me"}, all
 * methods become no-ops returning sensible defaults — so the rest of the app
 * (plan CRUD, manual cash invoices) keeps working in dev/demo without a real key.
 *
 * <h2>Stripe-side data model</h2>
 * <ul>
 *   <li>{@link MembershipPlan} → Stripe {@link Product} (one-time created) + {@link Price}
 *     (replaced on every price change since Prices are immutable in Stripe).</li>
 *   <li>{@link Member} → Stripe {@link Customer}, id stored on Member.stripeCustomerId.</li>
 *   <li>{@link Subscription} → Stripe Subscription, id stored on Subscription.stripeSubscriptionId.</li>
 *   <li>{@link Invoice} → for manual invoices we use {@link PaymentIntent} (one-shot charge);
 *     for auto-recurring ones the Stripe Subscription handles invoicing.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class StripeBillingService {

    private final StripeProperties props;
    private final MemberRepository memberRepo;
    private final MembershipPlanRepository planRepo;
    private final SubscriptionRepository subRepo;

    /** True if we have a real Stripe API key configured. Used to gate every
     *  outbound call so demo deployments don't crash on placeholder keys. */
    public boolean isConfigured() {
        String key = props.apiKey();
        return key != null && !key.isBlank()
                && !key.startsWith("sk_test_replace_me")
                && !key.startsWith("sk_replace_me");
    }

    /** Frontend reads this to instantiate Stripe.js. Returns the configured
     *  publishable key, or empty string when Stripe isn't configured. */
    public String publishableKey() {
        String pk = props.publishableKey();
        return (pk == null || pk.isBlank() || pk.startsWith("pk_test_replace_me")) ? "" : pk;
    }

    // ---- Plans ----------------------------------------------------------

    /**
     * Create a Stripe Product + Price for a plan and return the Price ID.
     * Returns null if Stripe isn't configured (the caller should accept this
     * and continue — manual cash billing still works).
     */
    public String createPriceForPlan(MembershipPlan plan) {
        if (!isConfigured()) {
            log.debug("Stripe not configured; skipping createPriceForPlan({})", plan.getId());
            return null;
        }
        try {
            // 1. Create a Product representing the plan (we re-use one Product
            //    per plan name; price is what carries the actual amount/interval).
            Product product = Product.create(ProductCreateParams.builder()
                    .setName(plan.getName())
                    .setDescription(plan.getDescription() != null ? plan.getDescription() : plan.getName())
                    .putMetadata("plan_id", plan.getId().toString())
                    .putMetadata("tenant_id", String.valueOf(plan.getTenantId()))
                    .build());

            // 2. Create a Price tied to the Product. recurring{} sets the cadence;
            //    Stripe expects amount in *minor units* (cents), so multiply by 100
            //    for currencies with two decimals. Currencies like JPY/BHD are
            //    intentionally NOT special-cased here — see the caveat below.
            long unitAmount = toMinorUnits(plan.getPrice());

            PriceCreateParams.Recurring recurring = PriceCreateParams.Recurring.builder()
                    .setInterval(toStripeInterval(plan.getBillingInterval()))
                    .setIntervalCount((long) Math.max(1, plan.getIntervalCount()))
                    .build();

            Price price = Price.create(PriceCreateParams.builder()
                    .setProduct(product.getId())
                    .setCurrency(plan.getCurrency().toLowerCase())
                    .setUnitAmount(unitAmount)
                    .setRecurring(recurring)
                    .putMetadata("plan_id", plan.getId().toString())
                    .build());

            log.info("Stripe: created price {} for plan {}", price.getId(), plan.getId());
            return price.getId();
        } catch (StripeException e) {
            log.error("Failed to create Stripe price for plan {}: {}", plan.getId(), e.getMessage());
            // Don't fail the whole plan creation — caller continues without Stripe.
            // The plan can be re-synced later via a "reconnect" admin action.
            return null;
        }
    }

    /** Archive a Stripe Price. Existing subscriptions on it keep working;
     *  it just stops being available for new sign-ups. */
    public void archivePrice(String priceId) {
        if (!isConfigured() || priceId == null || priceId.isBlank()) return;
        try {
            Price price = Price.retrieve(priceId);
            price.update(PriceUpdateParams.builder().setActive(false).build());
            log.info("Stripe: archived price {}", priceId);
        } catch (StripeException e) {
            log.warn("Failed to archive Stripe price {}: {}", priceId, e.getMessage());
        }
    }

    // ---- Members / Customers --------------------------------------------

    /** Ensure a Stripe Customer exists for this member. Stores the customer
     *  id on the Member row so we don't create duplicates across requests. */
    public String ensureCustomerId(Member member) {
        if (!isConfigured()) return null;
        if (member.getStripeCustomerId() != null && !member.getStripeCustomerId().isBlank()) {
            return member.getStripeCustomerId();
        }
        try {
            Customer customer = Customer.create(CustomerCreateParams.builder()
                    .setEmail(member.getEmail())
                    .setName(trimToNull(member.getFirstName() + " " + member.getLastName()))
                    .setPhone(member.getPhone())
                    .putMetadata("member_id", member.getId().toString())
                    .putMetadata("tenant_id", String.valueOf(member.getTenantId()))
                    .build());
            member.setStripeCustomerId(customer.getId());
            return customer.getId();
        } catch (StripeException e) {
            log.error("Failed to create Stripe customer for member {}: {}", member.getId(), e.getMessage());
            return null;
        }
    }

    // ---- Manual invoice payment via PaymentIntent -----------------------

    /**
     * Create a Stripe PaymentIntent for an open invoice. Returns the
     * client_secret the frontend uses to confirm the card payment via
     * Stripe Elements.
     *
     * <p>Idempotent: if the invoice already has a stripePaymentIntentId, we
     * retrieve and return its existing secret rather than creating another.
     */
    public String createPaymentIntentForInvoice(Invoice invoice) {
        if (!isConfigured()) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Online payments are not configured. Mark this invoice paid manually instead.");
        }
        if (invoice.getStatus() != Invoice.InvoiceStatus.OPEN
                && invoice.getStatus() != Invoice.InvoiceStatus.PARTIALLY_PAID) {
            throw AppException.badRequest("Only OPEN or PARTIALLY_PAID invoices can be paid online.");
        }
        BigDecimal due = invoice.getTotal().subtract(
                invoice.getAmountPaid() != null ? invoice.getAmountPaid() : BigDecimal.ZERO);
        if (due.signum() <= 0) {
            throw AppException.badRequest("Nothing to pay — invoice is already settled.");
        }

        try {
            // Reuse existing intent if we already created one for this invoice
            if (invoice.getStripePaymentIntentId() != null && !invoice.getStripePaymentIntentId().isBlank()) {
                PaymentIntent existing = PaymentIntent.retrieve(invoice.getStripePaymentIntentId());
                if ("requires_payment_method".equals(existing.getStatus())
                        || "requires_confirmation".equals(existing.getStatus())
                        || "requires_action".equals(existing.getStatus())) {
                    return existing.getClientSecret();
                }
            }

            // Resolve member → customer (so payment shows up on their Stripe profile)
            Member member = invoice.getMemberId() != null
                    ? memberRepo.findById(invoice.getMemberId()).orElse(null) : null;
            String customerId = member != null ? ensureCustomerId(member) : null;

            PaymentIntentCreateParams.Builder b = PaymentIntentCreateParams.builder()
                    .setAmount(toMinorUnits(due))
                    .setCurrency(invoice.getCurrency().toLowerCase())
                    .setDescription("Invoice " + invoice.getInvoiceNumber())
                    .putMetadata("invoice_id", invoice.getId().toString())
                    .putMetadata("invoice_number", invoice.getInvoiceNumber())
                    .setAutomaticPaymentMethods(
                        PaymentIntentCreateParams.AutomaticPaymentMethods.builder()
                            .setEnabled(true).build());
            if (customerId != null) b.setCustomer(customerId);

            PaymentIntent pi = PaymentIntent.create(b.build());
            invoice.setStripePaymentIntentId(pi.getId());
            return pi.getClientSecret();

        } catch (StripeException e) {
            log.error("Failed to create payment intent for invoice {}: {}", invoice.getId(), e.getMessage());
            throw new AppException(HttpStatus.BAD_GATEWAY, "Payment provider error: " + e.getMessage());
        }
    }

    // ---- Recurring subscription via Stripe Subscriptions ---------------

    /**
     * Subscribe a member to a plan via Stripe — creates a Customer (if
     * needed) + Subscription. The frontend confirms with Stripe Elements
     * using the returned client_secret on the latest_invoice.payment_intent.
     */
    public Subscription subscribeMember(UUID memberId, UUID planId, String paymentMethodId) {
        Member member = memberRepo.findById(memberId)
                .orElseThrow(() -> AppException.notFound("Member"));
        MembershipPlan plan = planRepo.findById(planId)
                .orElseThrow(() -> AppException.notFound("Plan"));
        if (!isConfigured()) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "Online billing is not configured.");
        }
        if (plan.getStripePriceId() == null || plan.getStripePriceId().isBlank()) {
            throw AppException.badRequest("Plan is not synced to Stripe — try editing it to trigger sync.");
        }

        try {
            String customerId = ensureCustomerId(member);

            // Attach the payment method to the customer so Stripe can charge it
            if (paymentMethodId != null && !paymentMethodId.isBlank()) {
                com.stripe.model.PaymentMethod pm = com.stripe.model.PaymentMethod.retrieve(paymentMethodId);
                pm.attach(PaymentMethodAttachParams.builder().setCustomer(customerId).build());
                Customer.retrieve(customerId).update(CustomerUpdateParams.builder()
                        .setInvoiceSettings(CustomerUpdateParams.InvoiceSettings.builder()
                                .setDefaultPaymentMethod(paymentMethodId).build())
                        .build());
            }

            SubscriptionCreateParams.Builder b = SubscriptionCreateParams.builder()
                    .setCustomer(customerId)
                    .addItem(SubscriptionCreateParams.Item.builder()
                            .setPrice(plan.getStripePriceId()).build())
                    .setPaymentBehavior(SubscriptionCreateParams.PaymentBehavior.DEFAULT_INCOMPLETE)
                    .addExpand("latest_invoice.payment_intent");
            if (plan.getTrialDays() > 0) {
                b.setTrialPeriodDays((long) plan.getTrialDays());
            }

            com.stripe.model.Subscription stripeSub = com.stripe.model.Subscription.create(b.build());

            Subscription local = Subscription.builder()
                    .memberId(memberId)
                    .planId(planId)
                    .stripeSubscriptionId(stripeSub.getId())
                    .stripeCustomerId(customerId)
                    .status(mapStatus(stripeSub.getStatus()))
                    .startDate(LocalDate.now())
                    .build();
            return subRepo.save(local);

        } catch (StripeException ex) {
            log.error("Stripe error subscribing member {}", memberId, ex);
            throw new AppException(HttpStatus.BAD_GATEWAY, "Payment provider error: " + ex.getMessage());
        }
    }

    /** Cancel a Stripe Subscription. Default is "at period end" so the member
     *  retains access through the period they paid for. */
    public Subscription cancelSubscription(UUID subscriptionId, boolean immediate) {
        Subscription sub = subRepo.findById(subscriptionId)
                .orElseThrow(() -> AppException.notFound("Subscription"));

        if (sub.getStripeSubscriptionId() == null || !isConfigured()) {
            // Local-only subscription (manual/cash flow). Just mark it.
            sub.setStatus(Subscription.SubscriptionStatus.CANCELLED);
            sub.setCancelledAt(java.time.Instant.now());
            return sub;
        }

        try {
            com.stripe.model.Subscription stripe =
                    com.stripe.model.Subscription.retrieve(sub.getStripeSubscriptionId());
            if (immediate) {
                stripe.cancel();
                sub.setStatus(Subscription.SubscriptionStatus.CANCELLED);
                sub.setCancelledAt(java.time.Instant.now());
            } else {
                stripe.update(SubscriptionUpdateParams.builder().setCancelAtPeriodEnd(true).build());
                sub.setCancelAtPeriodEnd(true);
            }
            return sub;
        } catch (StripeException ex) {
            throw new AppException(HttpStatus.BAD_GATEWAY, "Failed to cancel: " + ex.getMessage());
        }
    }

    // ---- Helpers --------------------------------------------------------

    /**
     * Convert a {@link BigDecimal} amount to Stripe's minor-units integer.
     * <p>Caveat: assumes a 2-decimal currency (USD, EUR, MAD, GBP, etc.). For
     * 0-decimal (JPY) or 3-decimal (BHD/OMR) currencies you'd need a lookup table.
     * I'm leaving that as a TODO since Moroccan/EU markets are 2-decimal.
     */
    private static long toMinorUnits(BigDecimal amount) {
        return amount.movePointRight(2).setScale(0, java.math.RoundingMode.HALF_UP).longValueExact();
    }

    private static PriceCreateParams.Recurring.Interval toStripeInterval(MembershipPlan.BillingInterval i) {
        return switch (i) {
            case DAY -> PriceCreateParams.Recurring.Interval.DAY;
            case WEEK -> PriceCreateParams.Recurring.Interval.WEEK;
            case MONTH -> PriceCreateParams.Recurring.Interval.MONTH;
            case YEAR -> PriceCreateParams.Recurring.Interval.YEAR;
        };
    }

    static Subscription.SubscriptionStatus mapStatus(String stripeStatus) {
        return switch (stripeStatus) {
            case "trialing" -> Subscription.SubscriptionStatus.TRIALING;
            case "active" -> Subscription.SubscriptionStatus.ACTIVE;
            case "past_due" -> Subscription.SubscriptionStatus.PAST_DUE;
            case "canceled" -> Subscription.SubscriptionStatus.CANCELLED;
            case "unpaid" -> Subscription.SubscriptionStatus.UNPAID;
            case "incomplete", "incomplete_expired" -> Subscription.SubscriptionStatus.INCOMPLETE;
            case "paused" -> Subscription.SubscriptionStatus.PAUSED;
            default -> Subscription.SubscriptionStatus.INCOMPLETE;
        };
    }

    private static String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}
