package com.gymsaas.upload;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.Gym;
import com.gymsaas.tenant.GymRepository;
import com.gymsaas.tenant.TenantContext;
import com.gymsaas.user.User;
import com.gymsaas.user.UserRepository;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;

@Slf4j
@RestController
@RequiredArgsConstructor
@Tag(name = "Uploads")
public class UploadController {

    private final FileStorageService storage;
    private final UserRepository userRepo;
    private final MemberRepository memberRepo;
    private final GymRepository gymRepo;

    /** Public file serving. Files are referenced by URL like /uploads/photo/<uuid>.jpg.
     *  Allowed without auth so <img> tags can render without juggling tokens. */
    @GetMapping("/uploads/{subdir}/{filename:.+}")
    public ResponseEntity<Resource> serve(@PathVariable String subdir,
                                          @PathVariable String filename) throws IOException {
        Path file = storage.resolveStored("/uploads/" + subdir + "/" + filename);
        Resource res = new UrlResource(file.toUri());
        String contentType = Files.probeContentType(file);
        return ResponseEntity.ok()
                .contentType(contentType != null ? MediaType.parseMediaType(contentType) : MediaType.APPLICATION_OCTET_STREAM)
                .cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(7)).cachePublic())
                .body(res);
    }

    /** Upload a profile photo for a User. Owners/staff can do this for any user
     *  in their gym; users can update their own. */
    @PostMapping("/api/v1/users/{id}/photo")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','SUPER_ADMIN','TRAINER','MEMBER')")
    @Transactional
    public Map<String, String> uploadUserPhoto(@PathVariable UUID id,
                                               @RequestParam("file") MultipartFile file) {
        User u = userRepo.findById(id).orElseThrow(() -> AppException.notFound("User"));
        // Tenant scope check: non-super-admins can only edit users in their tenant
        if (TenantContext.hasTenant() && u.getTenantId() != null
                && !u.getTenantId().equals(TenantContext.getTenantId())) {
            throw AppException.forbidden("User is not in your tenant");
        }
        // Replace any prior photo
        storage.deleteIfExists(u.getPhotoUrl());
        String url = storage.saveImage(file, "photo");
        u.setPhotoUrl(url);
        return Map.of("photoUrl", url);
    }

    @DeleteMapping("/api/v1/users/{id}/photo")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','SUPER_ADMIN','TRAINER','MEMBER')")
    @Transactional
    public ResponseEntity<Void> removeUserPhoto(@PathVariable UUID id) {
        User u = userRepo.findById(id).orElseThrow(() -> AppException.notFound("User"));
        storage.deleteIfExists(u.getPhotoUrl());
        u.setPhotoUrl(null);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/v1/members/{id}/photo")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    @Transactional
    public Map<String, String> uploadMemberPhoto(@PathVariable UUID id,
                                                 @RequestParam("file") MultipartFile file) {
        Member m = memberRepo.findById(id).orElseThrow(() -> AppException.notFound("Member"));
        storage.deleteIfExists(m.getPhotoUrl());
        String url = storage.saveImage(file, "photo");
        m.setPhotoUrl(url);
        return Map.of("photoUrl", url);
    }

    @DeleteMapping("/api/v1/members/{id}/photo")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    @Transactional
    public ResponseEntity<Void> removeMemberPhoto(@PathVariable UUID id) {
        Member m = memberRepo.findById(id).orElseThrow(() -> AppException.notFound("Member"));
        storage.deleteIfExists(m.getPhotoUrl());
        m.setPhotoUrl(null);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/v1/gym/logo")
    @PreAuthorize("hasRole('GYM_OWNER')")
    @Transactional
    public Map<String, String> uploadGymLogo(@RequestParam("file") MultipartFile file) {
        UUID tenantId = TenantContext.requireTenantId();
        Gym g = gymRepo.findById(tenantId).orElseThrow(() -> AppException.notFound("Gym"));
        storage.deleteIfExists(g.getLogoUrl());
        String url = storage.saveImage(file, "logo");
        g.setLogoUrl(url);
        return Map.of("logoUrl", url);
    }
}
