package com.gymsaas.classes;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClassRepository extends JpaRepository<GymClass, UUID> {
    Page<GymClass> findByActiveTrue(Pageable pageable);
    List<GymClass> findByActiveTrue();
    List<GymClass> findByTrainerId(UUID trainerId);
}
