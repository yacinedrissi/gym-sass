package com.gymsaas.auth;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.security.AuthPrincipal;
import com.gymsaas.security.JwtProperties;
import com.gymsaas.security.JwtService;
import com.gymsaas.security.Role;
import com.gymsaas.tenant.Gym;
import com.gymsaas.tenant.GymRepository;
import com.gymsaas.user.User;
import com.gymsaas.user.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    private final UserRepository userRepo;
    private final GymRepository gymRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProps;

    @Transactional
    public AuthDtos.TokenResponse login(AuthDtos.LoginRequest req) {
        User user = userRepo.findByEmailIgnoreCase(req.email())
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(Instant.now())) {
            throw new AppException(HttpStatus.LOCKED, "Account temporarily locked. Try again later.");
        }

        if (!user.isEnabled()) {
            throw new AppException(HttpStatus.FORBIDDEN, "Account disabled");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            user.setFailedLoginAttempts(user.getFailedLoginAttempts() + 1);
            if (user.getFailedLoginAttempts() >= MAX_FAILED_ATTEMPTS) {
                user.setLockedUntil(Instant.now().plus(LOCK_DURATION));
                user.setFailedLoginAttempts(0);
                log.warn("User {} locked after {} failed attempts", user.getEmail(), MAX_FAILED_ATTEMPTS);
            }
            userRepo.save(user);
            throw new AppException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(Instant.now());
        userRepo.save(user);

        return buildTokenResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthDtos.TokenResponse refresh(AuthDtos.RefreshRequest req) {
        Claims claims;
        try {
            claims = jwtService.parse(req.refreshToken());
        } catch (JwtException ex) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }
        if (!jwtService.isRefreshToken(claims)) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "Not a refresh token");
        }
        UUID userId = UUID.fromString(claims.getSubject());
        User user = userRepo.findById(userId)
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (!user.isEnabled()) {
            throw new AppException(HttpStatus.FORBIDDEN, "Account disabled");
        }
        return buildTokenResponse(user);
    }

    private AuthDtos.TokenResponse buildTokenResponse(User user) {
        Set<Role> roles = user.getRoles();
        AuthPrincipal principal = new AuthPrincipal(
                user.getId(), user.getTenantId(), user.getEmail(), roles);

        String access = jwtService.generateAccessToken(principal);
        String refresh = jwtService.generateRefreshToken(user.getId());

        String tenantName = null;
        if (user.getTenantId() != null) {
            tenantName = gymRepo.findById(user.getTenantId())
                    .map(Gym::getName)
                    .orElse(null);
        }

        var summary = new AuthDtos.UserSummary(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getTenantId(),
                tenantName,
                roles.stream().map(Enum::name).collect(Collectors.toSet()),
                user.getPhotoUrl(),
                user.getPreferredTheme(),
                user.getPreferredAccent(),
                user.getPreferredLang()
        );

        return new AuthDtos.TokenResponse(
                access,
                refresh,
                "Bearer",
                jwtProps.accessTokenExpiration() / 1000,
                summary
        );
    }
}
