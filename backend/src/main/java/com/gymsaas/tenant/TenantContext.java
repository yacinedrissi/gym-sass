package com.gymsaas.tenant;

import java.util.UUID;

/**
 * Holds the current tenant (gym) ID for the request thread.
 * Set by {@link TenantFilter} from the JWT, and read by Hibernate filters,
 * services, and repositories to scope all queries to the current gym.
 */
public final class TenantContext {

    private static final ThreadLocal<UUID> CURRENT_TENANT = new ThreadLocal<>();

    private TenantContext() {}

    public static void setTenantId(UUID tenantId) {
        CURRENT_TENANT.set(tenantId);
    }

    public static UUID getTenantId() {
        return CURRENT_TENANT.get();
    }

    public static UUID requireTenantId() {
        UUID id = CURRENT_TENANT.get();
        if (id == null) {
            throw new IllegalStateException("No tenant context set for current thread");
        }
        return id;
    }

    public static boolean hasTenant() {
        return CURRENT_TENANT.get() != null;
    }

    public static void clear() {
        CURRENT_TENANT.remove();
    }
}
