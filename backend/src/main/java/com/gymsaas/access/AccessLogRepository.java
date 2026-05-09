package com.gymsaas.access;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AccessLogRepository extends JpaRepository<AccessLog, UUID> {
    Page<AccessLog> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
