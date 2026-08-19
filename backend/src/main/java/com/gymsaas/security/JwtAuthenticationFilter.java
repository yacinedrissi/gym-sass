package com.gymsaas.security;

import com.gymsaas.tenant.TenantContext;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.stream.Collectors;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length()).trim();
            try {
                var claims = jwtService.parse(token);
                if (!jwtService.isAccessToken(claims)) {
                    log.debug("Refresh token used as access token");
                } else {
                    AuthPrincipal principal = jwtService.toPrincipal(claims);
                    var auth = new UsernamePasswordAuthenticationToken(
                            principal,
                            null,
                            principal.roles().stream().map(Role::asAuthority).collect(Collectors.toSet())
                    );
                    SecurityContextHolder.getContext().setAuthentication(auth);
                    if (principal.tenantId() != null) {
                        TenantContext.setTenantId(principal.tenantId());
                    }
                }
            } catch (io.jsonwebtoken.ExpiredJwtException ex) {
                // Common case — frontend interceptor will catch the 401 and
                // try the refresh endpoint. Logging at debug to avoid noise.
                log.debug("JWT expired at {}: {}", ex.getClaims().getExpiration(), ex.getMessage());
                SecurityContextHolder.clearContext();
            } catch (JwtException ex) {
                // Malformed / wrong signature — more interesting; could be tampering
                log.warn("JWT invalid: {}", ex.getMessage());
                SecurityContextHolder.clearContext();
            }
        }

        try {
            chain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }
}
