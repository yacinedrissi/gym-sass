package com.gymsaas.billing;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {
    Optional<Subscription> findByStripeSubscriptionId(String stripeSubscriptionId);
    List<Subscription> findByMemberId(UUID memberId);
    Page<Subscription> findByStatus(Subscription.SubscriptionStatus status, Pageable pageable);
    long countByStatus(Subscription.SubscriptionStatus status);

    /** ACTIVE subscriptions for a member — typically zero or one. */
    @Query("""
            SELECT s FROM Subscription s
            WHERE s.memberId = :memberId
            AND s.status = com.gymsaas.billing.Subscription$SubscriptionStatus.ACTIVE
            ORDER BY s.endDate DESC NULLS LAST
            """)
    List<Subscription> findActiveByMember(@Param("memberId") UUID memberId);

    /** Active subscriptions that end on or before the given date — for expiry warnings. */
    @Query("""
            SELECT s FROM Subscription s
            WHERE s.status = com.gymsaas.billing.Subscription$SubscriptionStatus.ACTIVE
            AND s.endDate IS NOT NULL
            AND s.endDate <= :cutoff
            AND s.endDate >= :today
            """)
    List<Subscription> findExpiringBetween(@Param("today") LocalDate today,
                                           @Param("cutoff") LocalDate cutoff);

    /** Active subscriptions whose end date has already passed. */
    @Query("""
            SELECT s FROM Subscription s
            WHERE s.status = com.gymsaas.billing.Subscription$SubscriptionStatus.ACTIVE
            AND s.endDate IS NOT NULL
            AND s.endDate < :today
            """)
    List<Subscription> findExpired(@Param("today") LocalDate today);

    /** How many ACTIVE subscriptions reference this plan. Used by the plan
     *  delete check — refusing delete on plans with active subscribers
     *  protects historical billing data. */
    @Query("""
            SELECT COUNT(s) FROM Subscription s
            WHERE s.planId = :planId
            AND s.status = com.gymsaas.billing.Subscription$SubscriptionStatus.ACTIVE
            """)
    long countActiveByPlanId(@Param("planId") UUID planId);
}
