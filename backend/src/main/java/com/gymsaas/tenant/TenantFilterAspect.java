package com.gymsaas.tenant;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.hibernate.Filter;
import org.hibernate.Session;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Enables Hibernate's {@code tenantFilter} on the active {@link Session}
 * so every query against a {@link com.gymsaas.common.audit.TenantAwareEntity}
 * is automatically scoped to {@link TenantContext#getTenantId()}.
 *
 * <h2>Why the order matters</h2>
 * Spring's {@code TransactionInterceptor} is configured at order 100 (see
 * {@code @EnableTransactionManagement(order = 100)} in the main application
 * class). This aspect runs at order 200, which means it executes
 * <em>inside</em> the transaction — by which point the JPA Session has been
 * opened and {@code entityManager.unwrap(Session.class)} returns the same
 * session that the upcoming query will use. With the previous {@code @Order(1)}
 * the aspect ran <em>before</em> the transaction interceptor, the unwrap()
 * created a throwaway session, the filter was set on that session, and the
 * actual query session ran <em>without</em> the filter — silently leaking
 * data across tenants.
 *
 * <h2>Pointcut scope</h2>
 * Matches every public method on classes whose name ends with
 * {@code Service}, {@code Controller}, or {@code Repository}. Wider than
 * just {@code @Transactional} because Spring Data repositories carry an
 * implicit transaction that doesn't show in the source.
 */
@Slf4j
@Aspect
@Component
@Order(200)
public class TenantFilterAspect {

    private static final String FILTER_NAME = "tenantFilter";

    @PersistenceContext
    private EntityManager entityManager;

    @Around(
        "execution(public * com.gymsaas..*Service.*(..)) || " +
        "execution(public * com.gymsaas..*Controller.*(..)) || " +
        "execution(public * com.gymsaas..*Repository+.*(..))"
    )
    public Object enableTenantFilter(ProceedingJoinPoint pjp) throws Throwable {
        if (TenantContext.hasTenant()) {
            try {
                Session session = entityManager.unwrap(Session.class);
                Filter f = session.getEnabledFilter(FILTER_NAME);
                if (f == null) {
                    session.enableFilter(FILTER_NAME)
                           .setParameter("tenantId", TenantContext.getTenantId());
                } else {
                    // A previous call in the same session set this; refresh in
                    // case the tenant changed (it shouldn't, but defensive).
                    f.setParameter("tenantId", TenantContext.getTenantId());
                }
            } catch (IllegalStateException e) {
                // No active session — typically a non-transactional path
                // (e.g. an early Spring infrastructure call). The next call
                // up the stack will open a session and a deeper invocation
                // of this aspect will set the filter. This is safe because
                // entities can't be loaded without a session.
                log.trace("Tenant filter not applied (no session yet): {}", e.getMessage());
            }
        }
        return pjp.proceed();
    }
}
