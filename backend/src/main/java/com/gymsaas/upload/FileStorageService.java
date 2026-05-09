package com.gymsaas.upload;

import com.gymsaas.common.exception.AppException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.Set;
import java.util.UUID;

/**
 * Persists uploaded files (profile photos, gym logos, invoice attachments)
 * to a local-disk directory configured via {@code app.uploads.dir}.
 *
 * <p>Files are referenced by a relative URL like {@code /uploads/photo/<uuid>.jpg}.
 * They're served via {@link UploadController#serve}.
 *
 * <p>This is a deliberate first-step choice — fine for a single-server
 * deployment, easy to migrate to S3 later by swapping the implementation.
 */
@Slf4j
@Service
public class FileStorageService {

    /** MIME types we accept for image uploads. Reject everything else. */
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            MediaType.IMAGE_JPEG_VALUE,
            MediaType.IMAGE_PNG_VALUE,
            "image/webp"
    );

    /** Hard upper bound regardless of multipart limits. Defends against a misconfigured
     *  reverse proxy letting through giant uploads. */
    private static final long MAX_BYTES = 5L * 1024 * 1024;

    @Value("${app.uploads.dir:./uploads}")
    private String uploadsDir;

    @PostConstruct
    void init() throws IOException {
        Path root = Paths.get(uploadsDir).toAbsolutePath();
        Files.createDirectories(root);
        Files.createDirectories(root.resolve("photo"));
        Files.createDirectories(root.resolve("logo"));
        log.info("File uploads directory: {}", root);
    }

    /**
     * Save a multipart image to disk under the given subdirectory and return
     * the relative URL clients can use to fetch it. Validates type and size.
     */
    public String saveImage(MultipartFile file, String subdir) {
        if (file == null || file.isEmpty()) {
            throw AppException.badRequest("File is empty");
        }
        if (file.getSize() > MAX_BYTES) {
            throw AppException.badRequest("File too large (max 5 MB)");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase())) {
            throw AppException.badRequest("Only JPEG, PNG, or WebP images allowed");
        }
        String ext = switch (contentType.toLowerCase()) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> "jpg";
        };
        String filename = UUID.randomUUID() + "." + ext;
        Path target = Paths.get(uploadsDir, subdir, filename).toAbsolutePath();
        try {
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            log.error("Failed to write upload to {}", target, e);
            throw AppException.internal("Could not save file");
        }
        return "/uploads/" + subdir + "/" + filename;
    }

    /**
     * Resolve a stored file's relative URL back to its disk path. Refuses to
     * resolve any path that escapes the uploads root (e.g. {@code /uploads/../etc/passwd}).
     */
    public Path resolveStored(String relativeUrl) {
        if (relativeUrl == null || !relativeUrl.startsWith("/uploads/")) {
            throw AppException.notFound("File");
        }
        Path root = Paths.get(uploadsDir).toAbsolutePath().normalize();
        Path candidate = root.resolve(relativeUrl.substring("/uploads/".length())).normalize();
        if (!candidate.startsWith(root)) {
            throw AppException.notFound("File");  // path traversal attempt
        }
        if (!Files.exists(candidate)) {
            throw AppException.notFound("File");
        }
        return candidate;
    }

    public void deleteIfExists(String relativeUrl) {
        if (relativeUrl == null || relativeUrl.isBlank()) return;
        try {
            Path p = resolveStored(relativeUrl);
            Files.deleteIfExists(p);
        } catch (Exception e) {
            log.warn("Could not delete {}: {}", relativeUrl, e.getMessage());
        }
    }
}
