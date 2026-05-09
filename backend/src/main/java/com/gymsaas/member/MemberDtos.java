package com.gymsaas.member;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;
import java.util.UUID;

public final class MemberDtos {
    private MemberDtos() {}

    public record CreateMemberRequest(
            @NotBlank String firstName,
            @NotBlank String lastName,
            @Email String email,
            String phone,
            LocalDate dateOfBirth,
            Member.Gender gender,
            String address,
            String emergencyContactName,
            String emergencyContactPhone,
            String notes,
            LocalDate joinedAt,
            // Optional: subscribe the new member to a plan immediately and bill them.
            // If planId is provided, an invoice will be created for that plan.
            // If `paid` is true, the invoice is marked PAID with paidAt = now.
            UUID planId,
            Boolean paid,
            String paymentMethod  // CASH, CARD, BANK_TRANSFER, OTHER
    ) {}

    /** Used by the "Add subscription" / renew action on a member's detail page. */
    public record SubscribeRequest(
            @jakarta.validation.constraints.NotNull UUID planId,
            LocalDate startDate,
            Boolean paid,
            String paymentMethod
    ) {}

    public record UpdateMemberRequest(
            String firstName,
            String lastName,
            @Email String email,
            String phone,
            LocalDate dateOfBirth,
            Member.Gender gender,
            String address,
            String emergencyContactName,
            String emergencyContactPhone,
            String notes,
            Member.MemberStatus status
    ) {}

    public record MemberResponse(
            UUID id,
            String memberCode,
            String firstName,
            String lastName,
            String email,
            String phone,
            LocalDate dateOfBirth,
            Member.Gender gender,
            String address,
            String emergencyContactName,
            String emergencyContactPhone,
            String notes,
            String photoUrl,
            Member.MemberStatus status,
            LocalDate joinedAt
    ) {
        public static MemberResponse from(Member m) {
            return new MemberResponse(
                    m.getId(),
                    m.getMemberCode(),
                    m.getFirstName(),
                    m.getLastName(),
                    m.getEmail(),
                    m.getPhone(),
                    m.getDateOfBirth(),
                    m.getGender(),
                    m.getAddress(),
                    m.getEmergencyContactName(),
                    m.getEmergencyContactPhone(),
                    m.getNotes(),
                    m.getPhotoUrl(),
                    m.getStatus(),
                    m.getJoinedAt()
            );
        }
    }
}
