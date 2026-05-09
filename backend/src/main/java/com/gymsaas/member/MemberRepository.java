package com.gymsaas.member;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface MemberRepository extends JpaRepository<Member, UUID> {
    Optional<Member> findByMemberCode(String code);
    Optional<Member> findByUserId(UUID userId);

    @Query("SELECT m FROM Member m WHERE " +
           "LOWER(m.firstName) LIKE LOWER(CONCAT('%', CAST(:q AS string), '%')) OR " +
           "LOWER(m.lastName) LIKE LOWER(CONCAT('%', CAST(:q AS string), '%')) OR " +
           "LOWER(m.email) LIKE LOWER(CONCAT('%', CAST(:q AS string), '%')) OR " +
           "m.memberCode LIKE CONCAT('%', CAST(:q AS string), '%')")
    Page<Member> search(String q, Pageable pageable);

    long countByStatus(Member.MemberStatus status);
}
