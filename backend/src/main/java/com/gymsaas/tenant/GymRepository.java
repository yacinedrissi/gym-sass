package com.gymsaas.tenant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface GymRepository extends JpaRepository<Gym, UUID> {
    Optional<Gym> findBySlug(String slug);
    boolean existsBySlug(String slug);

    java.util.List<Gym> findByStatus(Gym.GymStatus status);

    @Query("SELECT g FROM Gym g WHERE LOWER(g.name) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
           "OR LOWER(g.slug) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))")
    Page<Gym> search(String search, Pageable pageable);
}
