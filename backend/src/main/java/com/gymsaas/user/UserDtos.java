package com.gymsaas.user;

import com.gymsaas.security.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

public final class UserDtos {
    private UserDtos() {}

    public record CreateUserRequest(
            @Email @NotBlank String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            @NotBlank String firstName,
            @NotBlank String lastName,
            String phone,
            @NotEmpty Set<Role> roles,
            /** Only honored by SUPER_ADMIN — assigns the user to a specific tenant. */
            UUID tenantId
    ) {}

    public record UpdateUserRequest(
            String firstName,
            String lastName,
            String phone,
            Set<Role> roles,
            Boolean enabled
    ) {}

    public record ResetPasswordRequest(
            @NotBlank @Size(min = 8, max = 100) String newPassword
    ) {}

    public record UserResponse(
            UUID id,
            String email,
            String firstName,
            String lastName,
            String phone,
            UUID tenantId,
            Set<Role> roles,
            boolean enabled,
            boolean emailVerified,
            Instant lastLoginAt,
            Instant createdAt,
            String photoUrl
    ) {
        public static UserResponse from(User u) {
            return new UserResponse(
                    u.getId(), u.getEmail(),
                    u.getFirstName(), u.getLastName(), u.getPhone(),
                    u.getTenantId(), u.getRoles(),
                    u.isEnabled(), u.isEmailVerified(),
                    u.getLastLoginAt(), u.getCreatedAt(),
                    u.getPhotoUrl()
            );
        }
    }
}
