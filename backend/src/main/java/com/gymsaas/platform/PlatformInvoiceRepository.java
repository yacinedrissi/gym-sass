package com.gymsaas.platform;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface PlatformInvoiceRepository extends JpaRepository<PlatformInvoice, UUID> {

    List<PlatformInvoice> findByGymIdOrderByIssuedAtDesc(UUID gymId);

    @Query("""
            SELECT pi FROM PlatformInvoice pi
            WHERE (:status IS NULL OR pi.status = :status)
            AND (:gymId IS NULL OR pi.gymId = :gymId)
            ORDER BY pi.issuedAt DESC
            """)
    Page<PlatformInvoice> search(@Param("status") PlatformInvoice.Status status,
                                 @Param("gymId") UUID gymId,
                                 Pageable pageable);

    @Query("SELECT pi FROM PlatformInvoice pi " +
           "WHERE pi.status = com.gymsaas.platform.PlatformInvoice$Status.OPEN " +
           "AND pi.dueAt < :today")
    List<PlatformInvoice> findOverdue(@Param("today") LocalDate today);

    @Query("SELECT MAX(CAST(SUBSTRING(pi.invoiceNumber, 9) AS integer)) " +
           "FROM PlatformInvoice pi WHERE pi.invoiceNumber LIKE :prefix")
    Integer findMaxSequenceForPrefix(@Param("prefix") String prefix);
}
