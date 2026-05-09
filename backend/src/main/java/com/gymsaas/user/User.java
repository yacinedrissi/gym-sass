package com.gymsaas.user;

import com.gymsaas.common.audit.BaseEntity;
import com.gymsaas.security.Role;
import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "users", indexes = {
        @Index(name = "idx_users_email", columnList = "email", unique = true),
        @Index(name = "idx_users_tenant", columnList = "tenant_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User extends BaseEntity {

    @Email
    @NotBlank
    @Column(nullable = false, unique = true, length = 160)
    private String email;

    @NotBlank
    @Column(name = "password_hash", nullable = false, length = 80)
    private String passwordHash;

    @Column(name = "first_name", length = 80)
    private String firstName;

    @Column(name = "last_name", length = 80)
    private String lastName;

    @Column(length = 30)
    private String phone;

    @Column(name = "photo_url", length = 500)
    private String photoUrl;

    /** UI preferences persisted across devices. Frontend mirrors them to
     *  localStorage; on login we sync back from the server so a user who
     *  switched themes on their phone sees the same theme in the office. */
    @Column(name = "preferred_theme", length = 20)
    private String preferredTheme;       // e.g. "dark", "light"

    @Column(name = "preferred_accent", length = 20)
    private String preferredAccent;      // e.g. "red", "blue", "ocean"

    @Column(name = "preferred_lang", length = 5)
    private String preferredLang;        // ISO code: "en", "fr", "ar"

    /**
     * Tenant the user belongs to. Null for SUPER_ADMIN.
     */
    @Column(name = "tenant_id")
    private UUID tenantId;

    @ElementCollection(targetClass = Role.class, fetch = FetchType.EAGER)
    @Enumerated(EnumType.STRING)
    @CollectionTable(name = "user_roles",
            joinColumns = @JoinColumn(name = "user_id"),
            indexes = @Index(name = "idx_user_roles_user", columnList = "user_id"))
    @Column(name = "role", length = 30)
    @Builder.Default
    private Set<Role> roles = new HashSet<>();

    @Column(nullable = false)
    @Builder.Default
    private boolean enabled = true;

    @Column(name = "email_verified", nullable = false)
    @Builder.Default
    private boolean emailVerified = false;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    @Column(name = "failed_login_attempts", nullable = false)
    @Builder.Default
    private int failedLoginAttempts = 0;

    @Column(name = "locked_until")
    private Instant lockedUntil;
}
