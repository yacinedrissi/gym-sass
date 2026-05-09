package com.gymsaas.classes;

import jakarta.validation.constraints.*;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

public final class ClassDtos {
    private ClassDtos() {}

    // ---- GymClass --------------------------------------------------------

    public record CreateClassRequest(
            @NotBlank @Size(max = 120) String name,
            String description,
            String discipline,
            UUID trainerId,
            @NotNull DayOfWeek dayOfWeek,
            @NotNull LocalTime startTime,
            @Min(15) @Max(240) int durationMinutes,
            @Min(1) @Max(500) int capacity,
            String room,
            String colorHex
    ) {}

    public record UpdateClassRequest(
            String name,
            String description,
            String discipline,
            UUID trainerId,
            DayOfWeek dayOfWeek,
            LocalTime startTime,
            Integer durationMinutes,
            Integer capacity,
            String room,
            String colorHex,
            Boolean active
    ) {}

    public record ClassResponse(
            UUID id, String name, String description, String discipline,
            UUID trainerId, DayOfWeek dayOfWeek, LocalTime startTime,
            int durationMinutes, int capacity, String room, String colorHex,
            boolean active
    ) {
        public static ClassResponse from(GymClass c) {
            return new ClassResponse(
                    c.getId(), c.getName(), c.getDescription(), c.getDiscipline(),
                    c.getTrainerId(), c.getDayOfWeek(), c.getStartTime(),
                    c.getDurationMinutes(), c.getCapacity(),
                    c.getRoom(), c.getColorHex(), c.isActive()
            );
        }
    }

    // ---- Sessions -------------------------------------------------------

    public record SessionResponse(
            UUID id, UUID classId, String className, String discipline,
            String colorHex, String room,
            UUID trainerId, String trainerName,
            Instant startsAt, Instant endsAt,
            int capacity, long bookedCount,
            ClassSession.Status status,
            boolean memberIsBooked,
            String memberBookingStatus
    ) {}

    // ---- Bookings -------------------------------------------------------

    public record BookSessionRequest(@NotNull UUID memberId) {}

    public record BookingResponse(
            UUID id, UUID sessionId, UUID memberId,
            Booking.Status status, Instant bookedAt,
            Instant checkedInAt, Instant cancelledAt,
            Integer waitlistPosition,
            // Joined session info for convenience
            String className, Instant startsAt, Instant endsAt, String room
    ) {}
}
