package com.gymsaas.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

public enum Role {
    SUPER_ADMIN,   // platform owner — sees all gyms
    GYM_OWNER,     // owns a gym, full control over their tenant
    GYM_STAFF,     // front desk, member management
    TRAINER,       // class scheduling, assigned members
    MEMBER;        // gym customer

    public GrantedAuthority asAuthority() {
        return new SimpleGrantedAuthority("ROLE_" + name());
    }
}
