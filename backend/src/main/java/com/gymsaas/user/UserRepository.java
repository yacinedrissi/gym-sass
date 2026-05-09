package com.gymsaas.user;

import com.gymsaas.security.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);

    /*
     * Note on the CAST(:search AS string) idiom below:
     *
     * Hibernate 6 with Postgres can fail to infer the JDBC type of a nullable
     * String parameter when it appears only inside CONCAT/LOWER. The driver
     * binds it as `bytea` and Postgres throws "function lower(bytea) does not
     * exist". Casting in HQL forces Hibernate to bind the parameter as text.
     *
     * Reference: HHH-15716, repeated reports against PG since Hibernate 6.x.
     */
    @Query("""
            SELECT u FROM User u
            WHERE u.tenantId = :tenantId
            AND (CAST(:search AS string) IS NULL
                 OR LOWER(u.email) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                 OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                 OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            """)
    Page<User> findByTenant(@Param("tenantId") UUID tenantId,
                            @Param("search") String search,
                            Pageable pageable);

    @Query("""
            SELECT u FROM User u
            WHERE (:tenantId IS NULL OR u.tenantId = :tenantId)
            AND (CAST(:search AS string) IS NULL
                 OR LOWER(u.email) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                 OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                 OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            """)
    Page<User> findAllOrByTenant(@Param("tenantId") UUID tenantId,
                                 @Param("search") String search,
                                 Pageable pageable);

    @Query("SELECT u FROM User u WHERE u.tenantId = :tenantId AND :role MEMBER OF u.roles")
    Page<User> findByTenantAndRole(@Param("tenantId") UUID tenantId,
                                   @Param("role") Role role,
                                   Pageable pageable);
}
