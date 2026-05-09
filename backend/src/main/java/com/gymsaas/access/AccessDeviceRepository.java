package com.gymsaas.access;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccessDeviceRepository extends JpaRepository<AccessDevice, UUID> {
    Optional<AccessDevice> findBySecretToken(String secretToken);
    List<AccessDevice> findAllByOrderByCreatedAtAsc();
}
