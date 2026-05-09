package com.gymsaas.platform;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymsaas.security.AuthPrincipal;
import com.gymsaas.tenant.Gym;
import com.gymsaas.tenant.GymRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

/**
 * Rejects API calls from gyms that are in {@link Gym.GymStatus#SUSPENDED}
 * status due to platform-billing non-payment.
 *
 * <p>Runs after the {@code JwtAuthenticationFilter} populates the security
 * context. Uses the {@code gym-status} cache (5-minute TTL is fine: when a
 * super-admin reactivates a gym, the next page load will pick it up after
 * the cache evicts).
 *
 * <p>SUPER_ADMIN bypasses this filter so the operator can always still log
 * into the admin app and manage suspended tenants.
 *
 * <p>Auth and login endpoints are exempt so a suspended gym's owner can
 * still authenticate (and see the "your gym is suspended" error from the
 * frontend's specific endpoint check).
 */
@Slf4j
@Component
@Order(Ordered.LOWEST_PRECEDENCE - 100)
@RequiredArgsConstructor
public class SuspendedTenantFilter extends OncePerRequestFilter {

    private final GymRepository gymRepo;
    private final CacheManager cacheManager;
    private final ObjectMapper jackson;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String path = request.getRequestURI();

        // Always allow auth endpoints and admin endpoints
        if (path.startsWith("/api/v1/auth/")
                || path.startsWith("/api/v1/admin/")
                || path.startsWith("/v3/api-docs")
                || path.startsWith("/swagger-ui")
                || path.equals("/actuator/health")) {
            chain.doFilter(request, response);
            return;
        }

        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthPrincipal principal)) {
            chain.doFilter(request, response);
            return;
        }

        // Super admins always pass
        if (principal.isSuperAdmin()) {
            chain.doFilter(request, response);
            return;
        }

        UUID tenantId = principal.tenantId();
        if (tenantId == null) {
            chain.doFilter(request, response);
            return;
        }

        Gym.GymStatus status = lookupStatus(tenantId);
        if (status == Gym.GymStatus.SUSPENDED) {
            log.debug("Rejecting request to {} from suspended gym {}", path, tenantId);
            response.setStatus(HttpServletResponse.SC_PAYMENT_REQUIRED);   // 402
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            jackson.writeValue(response.getWriter(), Map.of(
                    "type", "https://gym-saas.io/errors/gym-suspended",
                    "title", "Gym suspended",
                    "status", 402,
                    "detail", "This gym account is suspended due to non-payment. " +
                              "Please contact support to reactivate."
            ));
            return;
        }
        if (status == Gym.GymStatus.CANCELLED) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            jackson.writeValue(response.getWriter(), Map.of(
                    "type", "https://gym-saas.io/errors/gym-cancelled",
                    "title", "Gym cancelled",
                    "status", 403,
                    "detail", "This gym account has been cancelled."
            ));
            return;
        }

        chain.doFilter(request, response);
    }

    private Gym.GymStatus lookupStatus(UUID tenantId) {
        Cache cache = cacheManager.getCache("gym-status");
        if (cache != null) {
            Cache.ValueWrapper hit = cache.get(tenantId);
            if (hit != null) {
                return (Gym.GymStatus) hit.get();
            }
        }
        Gym.GymStatus status = gymRepo.findById(tenantId)
                .map(Gym::getStatus)
                .orElse(Gym.GymStatus.CANCELLED);  // ghost tenants get treated as cancelled
        if (cache != null) cache.put(tenantId, status);
        return status;
    }
}
