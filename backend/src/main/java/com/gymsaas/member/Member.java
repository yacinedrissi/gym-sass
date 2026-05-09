package com.gymsaas.member;

import com.gymsaas.common.audit.TenantAwareEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "members", indexes = {
        @Index(name = "idx_members_tenant", columnList = "tenant_id"),
        @Index(name = "idx_members_user", columnList = "user_id"),
        @Index(name = "idx_members_code", columnList = "tenant_id,member_code", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Member extends TenantAwareEntity {

    /** Linked user account if this member can log in. */
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "member_code", nullable = false, length = 30)
    private String memberCode;

    @Column(name = "first_name", nullable = false, length = 80)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 80)
    private String lastName;

    @Column(length = 160)
    private String email;

    @Column(length = 30)
    private String phone;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Gender gender;

    @Column(length = 200)
    private String address;

    @Column(name = "emergency_contact_name", length = 120)
    private String emergencyContactName;

    @Column(name = "emergency_contact_phone", length = 30)
    private String emergencyContactPhone;

    @Column(length = 500)
    private String notes;

    @Column(name = "photo_url", length = 500)
    private String photoUrl;

    /** Stripe Customer id, set on first online payment. Stored to avoid creating
     *  duplicate Stripe Customer records for the same member across calls. */
    @Column(name = "stripe_customer_id", length = 80)
    private String stripeCustomerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private MemberStatus status = MemberStatus.ACTIVE;

    @Column(name = "joined_at", nullable = false)
    private LocalDate joinedAt;

    public enum Gender { MALE, FEMALE, OTHER, PREFER_NOT_TO_SAY }
    public enum MemberStatus { ACTIVE, INACTIVE, SUSPENDED, CANCELLED }
}
