package com.gymsaas.notification;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Producer + reader for in-app system alerts (the bell-dropdown feed).
 *
 * <p>Other services call {@link #emit(SystemAlert.Kind, SystemAlert.Severity, String, String, String, UUID)}
 * to drop a row when something interesting happens (subscription expired,
 * member suspended, platform invoice due). The bell endpoint reads back the
 * 20 most recent items + an unread count.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class SystemAlertService {

    private final SystemAlertRepository repo;

    /**
     * Emit an alert for the current tenant. No-op if no tenant is active —
     * keeps callers from throwing when they fire from a global cron pre-tenant-context.
     * Such cases should set {@link TenantContext} explicitly first.
     */
    public void emit(SystemAlert.Kind kind, SystemAlert.Severity severity,
                     String title, String message,
                     String linkPath, UUID relatedId) {
        if (!TenantContext.hasTenant()) {
            log.debug("Skipping alert {}/{} — no tenant context", kind, severity);
            return;
        }
        SystemAlert a = SystemAlert.builder()
                .kind(kind)
                .severity(severity)
                .title(title)
                .message(message)
                .linkPath(linkPath)
                .relatedId(relatedId)
                .build();
        repo.save(a);
    }

    @Transactional(readOnly = true)
    public Page<SystemAlert> list(int page, int size) {
        return repo.findAllByOrderByCreatedAtDesc(PageRequest.of(page, Math.min(size, 50)));
    }

    @Transactional(readOnly = true)
    public long unreadCount() {
        return repo.countByReadAtIsNull();
    }

    public int markAllRead() {
        return repo.markAllRead(Instant.now());
    }

    public void markRead(UUID id) {
        if (repo.markRead(id, Instant.now()) == 0) {
            // Either already read or doesn't exist — both are no-ops.
            log.trace("markRead {} was no-op", id);
        }
    }
}
