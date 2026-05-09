package com.gymsaas.tenant;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.security.Role;
import com.gymsaas.user.User;
import com.gymsaas.user.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/gyms")
@RequiredArgsConstructor
@Tag(name = "Admin - Gyms", description = "Super-admin management of all gyms")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class AdminGymController {

    private final GymRepository gymRepo;
    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final CacheManager cacheManager;

    public record CreateGymRequest(
            @NotBlank String name,
            @NotBlank String slug,
            String address,
            String city,
            String country,
            String phone,
            @Email String contactEmail,
            String currency,
            String timezone,
            @NotBlank @Email String ownerEmail,
            @NotBlank String ownerPassword,
            @NotBlank String ownerFirstName,
            @NotBlank String ownerLastName
    ) {}

    public record GymResponse(
            UUID id, String name, String slug, String city, String country,
            String currency, String timezone, Gym.GymStatus status, String platformPlan,
            java.math.BigDecimal platformMonthlyFee,
            java.time.Instant lastPaymentAt,
            java.time.LocalDate nextPaymentDueAt,
            java.time.Instant suspendedAt,
            String billingNote
    ) {
        public static GymResponse from(Gym g) {
            return new GymResponse(g.getId(), g.getName(), g.getSlug(),
                    g.getCity(), g.getCountry(), g.getCurrency(),
                    g.getTimezone(), g.getStatus(), g.getPlatformPlan(),
                    g.getPlatformMonthlyFee(), g.getLastPaymentAt(),
                    g.getNextPaymentDueAt(), g.getSuspendedAt(),
                    g.getBillingNote());
        }
    }

    @PostMapping
    @Operation(summary = "Create a new gym (tenant) with its initial owner account")
    @Transactional
    public GymResponse create(@Valid @RequestBody CreateGymRequest req) {
        if (gymRepo.existsBySlug(req.slug())) {
            throw AppException.conflict("Slug already in use");
        }
        if (userRepo.existsByEmailIgnoreCase(req.ownerEmail())) {
            throw AppException.conflict("Owner email already in use");
        }

        Gym gym = Gym.builder()
                .name(req.name()).slug(req.slug()).address(req.address())
                .city(req.city()).country(req.country()).phone(req.phone())
                .contactEmail(req.contactEmail())
                .currency(req.currency() != null ? req.currency() : "USD")
                .timezone(req.timezone() != null ? req.timezone() : "UTC")
                .status(Gym.GymStatus.TRIAL)
                .platformPlan("STARTER")
                .trialEndsAt(java.time.Instant.now().plus(java.time.Duration.ofDays(14)))
                .build();
        gym = gymRepo.save(gym);

        User owner = User.builder()
                .email(req.ownerEmail())
                .passwordHash(passwordEncoder.encode(req.ownerPassword()))
                .firstName(req.ownerFirstName())
                .lastName(req.ownerLastName())
                .tenantId(gym.getId())
                .roles(Set.of(Role.GYM_OWNER))
                .enabled(true)
                .emailVerified(true)
                .build();
        userRepo.save(owner);

        return GymResponse.from(gym);
    }

    @GetMapping
    @Operation(summary = "List all gyms")
    public Page<GymResponse> list(@RequestParam(required = false) String search,
                                  @PageableDefault(size = 20, sort = "name") Pageable pageable) {
        Page<Gym> page = (search == null || search.isBlank())
                ? gymRepo.findAll(pageable)
                : gymRepo.search(search, pageable);
        return page.map(GymResponse::from);
    }

    @GetMapping("/{id}")
    public GymResponse get(@PathVariable UUID id) {
        return GymResponse.from(gymRepo.findById(id)
                .orElseThrow(() -> AppException.notFound("Gym")));
    }

    @PostMapping("/{id}/suspend")
    @Transactional
    @Operation(summary = "Suspend a gym",
               description = "Locks all accounts (owners, staff, trainers, members) " +
                             "out of the gym's data. Auth still works so they see the lockout page. " +
                             "Cache is evicted immediately so the change takes effect on the next request.")
    public GymResponse suspend(@PathVariable UUID id) {
        Gym g = gymRepo.findById(id).orElseThrow(() -> AppException.notFound("Gym"));
        g.setStatus(Gym.GymStatus.SUSPENDED);
        if (g.getSuspendedAt() == null) {
            g.setSuspendedAt(Instant.now());
        }
        evictGymStatusCache(id);
        return GymResponse.from(g);
    }

    @PostMapping("/{id}/activate")
    @Transactional
    @Operation(summary = "Reactivate a suspended or trial gym")
    public GymResponse activate(@PathVariable UUID id) {
        Gym g = gymRepo.findById(id).orElseThrow(() -> AppException.notFound("Gym"));
        g.setStatus(Gym.GymStatus.ACTIVE);
        g.setSuspendedAt(null);
        evictGymStatusCache(id);
        return GymResponse.from(g);
    }

    @PostMapping("/{id}/cancel")
    @Transactional
    @Operation(summary = "Permanently cancel a gym",
               description = "Marks the gym as CANCELLED. Their data is preserved but no further " +
                             "API access is permitted. Use suspend for temporary lockouts.")
    public GymResponse cancel(@PathVariable UUID id) {
        Gym g = gymRepo.findById(id).orElseThrow(() -> AppException.notFound("Gym"));
        g.setStatus(Gym.GymStatus.CANCELLED);
        evictGymStatusCache(id);
        return GymResponse.from(g);
    }

    /** Force-clears the gym-status cache so SuspendedTenantFilter picks up the new state immediately. */
    private void evictGymStatusCache(UUID gymId) {
        Cache cache = cacheManager.getCache("gym-status");
        if (cache != null) cache.evict(gymId);
    }
}
