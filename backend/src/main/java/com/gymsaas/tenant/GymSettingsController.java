package com.gymsaas.tenant;

import com.gymsaas.common.exception.AppException;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Lets a gym owner read and update branding + invoice customization for their
 * own gym (logo, address, tax-id, free-text invoice header/footer).
 *
 * <p>Distinct from {@code AdminGymController} which is super-admin only.
 */
@RestController
@RequestMapping("/api/v1/gym")
@RequiredArgsConstructor
@Tag(name = "Gym settings")
@PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
public class GymSettingsController {

    private final GymRepository gymRepo;

    public record GymSettingsResponse(
            UUID id, String name, String slug,
            String address, String city, String country,
            String phone, String contactEmail,
            String currency, String timezone,
            String logoUrl,
            String taxId,
            String invoiceHeader,
            String invoiceFooter
    ) {
        static GymSettingsResponse from(Gym g) {
            return new GymSettingsResponse(
                    g.getId(), g.getName(), g.getSlug(),
                    g.getAddress(), g.getCity(), g.getCountry(),
                    g.getPhone(), g.getContactEmail(),
                    g.getCurrency(), g.getTimezone(),
                    g.getLogoUrl(),
                    g.getTaxId(),
                    g.getInvoiceHeader(), g.getInvoiceFooter()
            );
        }
    }

    public record UpdateGymSettingsRequest(
            String address,
            String city,
            String phone,
            String contactEmail,
            @Size(max = 80) String taxId,
            @Size(max = 2000) String invoiceHeader,
            @Size(max = 2000) String invoiceFooter
    ) {}

    @GetMapping
    public GymSettingsResponse get() {
        Gym g = gymRepo.findById(TenantContext.requireTenantId())
                .orElseThrow(() -> AppException.notFound("Gym"));
        return GymSettingsResponse.from(g);
    }

    @PutMapping
    @Transactional
    @PreAuthorize("hasRole('GYM_OWNER')")
    public GymSettingsResponse update(@Valid @RequestBody UpdateGymSettingsRequest req) {
        Gym g = gymRepo.findById(TenantContext.requireTenantId())
                .orElseThrow(() -> AppException.notFound("Gym"));
        if (req.address() != null) g.setAddress(req.address());
        if (req.city() != null) g.setCity(req.city());
        if (req.phone() != null) g.setPhone(req.phone());
        if (req.contactEmail() != null) g.setContactEmail(req.contactEmail());
        if (req.taxId() != null) g.setTaxId(req.taxId());
        if (req.invoiceHeader() != null) g.setInvoiceHeader(req.invoiceHeader());
        if (req.invoiceFooter() != null) g.setInvoiceFooter(req.invoiceFooter());
        return GymSettingsResponse.from(g);
    }
}
