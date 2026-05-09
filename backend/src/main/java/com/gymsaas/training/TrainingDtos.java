package com.gymsaas.training;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class TrainingDtos {
    private TrainingDtos() {}

    // ---- Trainer profile ------------------------------------------------

    public record CreateTrainerRequest(
            @NotNull UUID userId,
            String bio,
            String specialties,
            @DecimalMin("0.00") BigDecimal defaultSessionPrice,
            @NotNull TrainerProfile.CommissionType commissionType,
            @NotNull @DecimalMin("0.00") BigDecimal commissionValue
    ) {}

    public record UpdateTrainerRequest(
            String bio,
            String specialties,
            BigDecimal defaultSessionPrice,
            TrainerProfile.CommissionType commissionType,
            BigDecimal commissionValue,
            Boolean active
    ) {}

    public record TrainerResponse(
            UUID id, UUID userId,
            String firstName, String lastName, String email,
            String bio, String specialties,
            BigDecimal defaultSessionPrice,
            TrainerProfile.CommissionType commissionType,
            BigDecimal commissionValue,
            boolean active,
            // Aggregates for the trainer card on the staff list
            long activeMemberCount,
            long upcomingSessionCount
    ) {}

    // ---- Assignment -----------------------------------------------------

    public record CreateAssignmentRequest(
            @NotNull UUID memberId,
            @NotNull UUID trainerId,
            LocalDate startDate,
            String notes
    ) {}

    public record AssignmentResponse(
            UUID id, UUID memberId, UUID trainerId,
            String memberName, String trainerName,
            LocalDate startDate, LocalDate endDate,
            String notes
    ) {}

    // ---- PT session -----------------------------------------------------

    public record CreateSessionRequest(
            @NotNull UUID memberId,
            @NotNull UUID trainerId,
            @NotNull Instant startsAt,
            @Min(15) @Max(240) int durationMinutes,
            BigDecimal price,
            String notes
    ) {}

    public record SessionResponse(
            UUID id,
            UUID memberId, String memberName,
            UUID trainerId, String trainerName,
            Instant startsAt, int durationMinutes,
            BigDecimal price, String currency,
            TrainerProfile.CommissionType commissionType,
            BigDecimal commissionValue, BigDecimal trainerPayout,
            PTSession.Status status,
            String notes,
            Instant completedAt, Instant cancelledAt
    ) {}

    // ---- Commission report ----------------------------------------------

    /** Single trainer's earnings for a period. */
    public record TrainerEarningsResponse(
            UUID trainerId, String trainerName,
            int completedCount,
            int noShowCount,
            int cancelledCount,
            BigDecimal grossRevenue,    // sum of session prices member is charged
            BigDecimal trainerPayout,   // what trainer is owed
            BigDecimal gymRevenue,      // grossRevenue − trainerPayout
            String currency
    ) {}
}
