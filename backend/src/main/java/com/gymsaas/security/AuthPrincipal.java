package com.gymsaas.security;

import java.util.Set;
import java.util.UUID;

/**
 * Lightweight principal stored in the {@code SecurityContext}. Carries the
 * authenticated user's id, the tenant they're operating under (null for
 * SUPER_ADMIN making global calls), email, and roles.
 */
public record AuthPrincipal(
        UUID userId,
        UUID tenantId,
        String email,
        Set<Role> roles
) {
    public boolean hasRole(Role role) {
        return roles.contains(role);
    }

    public boolean isSuperAdmin() {
        return roles.contains(Role.SUPER_ADMIN);
    }

    /** True when the user is a MEMBER and not also staff (some users have
     *  both — e.g. a trainer who is also a member at their gym). When both,
     *  treat as staff. */
    public boolean isMember() {
        return roles.contains(Role.MEMBER)
                && !roles.contains(Role.GYM_OWNER)
                && !roles.contains(Role.GYM_STAFF)
                && !roles.contains(Role.SUPER_ADMIN);
    }
}
