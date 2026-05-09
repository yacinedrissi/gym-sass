package com.gymsaas.user;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.security.AuthPrincipal;
import com.gymsaas.security.Role;
import com.gymsaas.tenant.GymRepository;
import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * Centralizes all user-account creation and modification.
 *
 * <p>Authorization rules enforced here (in addition to controller @PreAuthorize):
 * <ul>
 *   <li>SUPER_ADMIN can create users in any tenant, including other SUPER_ADMINs.</li>
 *   <li>GYM_OWNER can manage users in their own tenant only and may grant any role
 *       except SUPER_ADMIN.</li>
 *   <li>GYM_STAFF can create MEMBER and TRAINER accounts only.</li>
 *   <li>Nobody can demote themselves out of OWNER while still being the only owner
 *       (cheap safeguard: we just block self-demotion of the OWNER role).</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
@Transactional
public class UserService {

    private final UserRepository userRepo;
    private final GymRepository gymRepo;
    private final PasswordEncoder passwordEncoder;

    public UserDtos.UserResponse create(UserDtos.CreateUserRequest req) {
        AuthPrincipal me = currentPrincipal();
        UUID targetTenant = resolveTargetTenant(me, req.tenantId());
        validateRoleGrant(me, req.roles());

        if (userRepo.existsByEmailIgnoreCase(req.email())) {
            throw AppException.conflict("Email already in use");
        }
        if (targetTenant != null && gymRepo.findById(targetTenant).isEmpty()) {
            throw AppException.notFound("Tenant");
        }

        User u = User.builder()
                .email(req.email().trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(req.password()))
                .firstName(req.firstName())
                .lastName(req.lastName())
                .phone(req.phone())
                .tenantId(targetTenant)
                .roles(new HashSet<>(req.roles()))
                .enabled(true)
                .emailVerified(false)
                .build();
        return UserDtos.UserResponse.from(userRepo.save(u));
    }

    @Transactional(readOnly = true)
    public Page<UserDtos.UserResponse> list(String search, Pageable pageable) {
        AuthPrincipal me = currentPrincipal();
        Page<User> page;
        if (me.isSuperAdmin()) {
            page = userRepo.findAllOrByTenant(null, blank(search) ? null : search, pageable);
        } else {
            page = userRepo.findByTenant(me.tenantId(), blank(search) ? null : search, pageable);
        }
        return page.map(UserDtos.UserResponse::from);
    }

    @Transactional(readOnly = true)
    public UserDtos.UserResponse get(UUID id) {
        return UserDtos.UserResponse.from(findAuthorized(id));
    }

    public UserDtos.UserResponse update(UUID id, UserDtos.UpdateUserRequest req) {
        AuthPrincipal me = currentPrincipal();
        User u = findAuthorized(id);

        if (req.firstName() != null) u.setFirstName(req.firstName());
        if (req.lastName() != null) u.setLastName(req.lastName());
        if (req.phone() != null) u.setPhone(req.phone());

        if (req.roles() != null && !req.roles().isEmpty()) {
            validateRoleGrant(me, req.roles());
            // Block self-demotion out of OWNER (simple safeguard).
            if (id.equals(me.userId()) && u.getRoles().contains(Role.GYM_OWNER)
                    && !req.roles().contains(Role.GYM_OWNER)) {
                throw AppException.badRequest("You cannot remove your own GYM_OWNER role");
            }
            u.setRoles(new HashSet<>(req.roles()));
        }

        if (req.enabled() != null) {
            if (id.equals(me.userId()) && !req.enabled()) {
                throw AppException.badRequest("You cannot disable your own account");
            }
            u.setEnabled(req.enabled());
            if (req.enabled()) {
                u.setLockedUntil(null);
                u.setFailedLoginAttempts(0);
            }
        }

        return UserDtos.UserResponse.from(u);
    }

    public void resetPassword(UUID id, String newPassword) {
        User u = findAuthorized(id);
        u.setPasswordHash(passwordEncoder.encode(newPassword));
        u.setFailedLoginAttempts(0);
        u.setLockedUntil(null);
    }

    public void delete(UUID id) {
        AuthPrincipal me = currentPrincipal();
        if (id.equals(me.userId())) {
            throw AppException.badRequest("You cannot delete your own account");
        }
        User u = findAuthorized(id);
        // Soft delete via disable; preserves audit trail and FK integrity.
        u.setEnabled(false);
        u.setEmail(u.getEmail() + ".deleted-" + System.currentTimeMillis());
    }

    // ---- helpers ----------------------------------------------------------

    private User findAuthorized(UUID id) {
        AuthPrincipal me = currentPrincipal();
        User u = userRepo.findById(id).orElseThrow(() -> AppException.notFound("User"));
        if (!me.isSuperAdmin()) {
            if (u.getTenantId() == null || !u.getTenantId().equals(me.tenantId())) {
                throw AppException.forbidden("User is not in your tenant");
            }
        }
        return u;
    }

    private UUID resolveTargetTenant(AuthPrincipal me, UUID requestedTenantId) {
        if (me.isSuperAdmin()) {
            return requestedTenantId;  // may be null when creating another SUPER_ADMIN
        }
        if (me.tenantId() == null) {
            throw AppException.forbidden("Caller has no tenant context");
        }
        if (requestedTenantId != null && !requestedTenantId.equals(me.tenantId())) {
            throw AppException.forbidden("Cannot create users outside your tenant");
        }
        return me.tenantId();
    }

    private void validateRoleGrant(AuthPrincipal me, Set<Role> requested) {
        if (requested == null || requested.isEmpty()) {
            throw AppException.badRequest("At least one role required");
        }
        if (requested.contains(Role.SUPER_ADMIN) && !me.isSuperAdmin()) {
            throw AppException.forbidden("Only SUPER_ADMIN can grant SUPER_ADMIN");
        }
        if (me.hasRole(Role.GYM_STAFF) && !me.hasRole(Role.GYM_OWNER) && !me.isSuperAdmin()) {
            // Staff can only create MEMBER or TRAINER
            for (Role r : requested) {
                if (r != Role.MEMBER && r != Role.TRAINER) {
                    throw AppException.forbidden("Staff can only assign MEMBER or TRAINER roles");
                }
            }
        }
    }

    private AuthPrincipal currentPrincipal() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof AuthPrincipal p) return p;
        throw AppException.forbidden("No authentication");
    }

    private static boolean blank(String s) { return s == null || s.isBlank(); }
}
