package com.gymsaas.notification;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/alerts")
@RequiredArgsConstructor
@Tag(name = "System alerts")
@PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','SUPER_ADMIN','TRAINER')")
public class SystemAlertController {

    private final SystemAlertService service;

    public record AlertItem(
            UUID id, SystemAlert.Severity severity, SystemAlert.Kind kind,
            String title, String message, String linkPath, UUID relatedId,
            Instant readAt, Instant createdAt
    ) {
        static AlertItem from(SystemAlert a) {
            return new AlertItem(a.getId(), a.getSeverity(), a.getKind(),
                    a.getTitle(), a.getMessage(), a.getLinkPath(), a.getRelatedId(),
                    a.getReadAt(), a.getCreatedAt());
        }
    }

    public record AlertFeedResponse(java.util.List<AlertItem> items, long unreadCount) {}

    @GetMapping
    public AlertFeedResponse list(@RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "20") int size) {
        var p = service.list(page, size);
        var items = p.getContent().stream().map(AlertItem::from).toList();
        return new AlertFeedResponse(items, service.unreadCount());
    }

    @GetMapping("/unread-count")
    public java.util.Map<String, Long> unread() {
        return java.util.Map.of("count", service.unreadCount());
    }

    @PostMapping("/read-all")
    public ResponseEntity<Void> readAll() {
        service.markAllRead();
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Void> readOne(@PathVariable UUID id) {
        service.markRead(id);
        return ResponseEntity.noContent().build();
    }
}
