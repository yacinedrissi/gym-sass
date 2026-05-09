package com.gymsaas.training;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/training")
@RequiredArgsConstructor
@Tag(name = "Personal training")
public class TrainingController {

    private final TrainingService service;

    // ---- Trainer profiles -----------------------------------------------

    @GetMapping("/trainers")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<TrainingDtos.TrainerResponse> listTrainers() {
        return service.listTrainers();
    }

    @GetMapping("/trainers/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public TrainingDtos.TrainerResponse getTrainer(@PathVariable UUID id) {
        return service.getTrainer(id);
    }

    @PostMapping("/trainers")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public TrainingDtos.TrainerResponse createTrainer(
            @Valid @RequestBody TrainingDtos.CreateTrainerRequest req) {
        return service.createTrainer(req);
    }

    @PutMapping("/trainers/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public TrainingDtos.TrainerResponse updateTrainer(
            @PathVariable UUID id,
            @Valid @RequestBody TrainingDtos.UpdateTrainerRequest req) {
        return service.updateTrainer(id, req);
    }

    // ---- Assignments ----------------------------------------------------

    @PostMapping("/assignments")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public TrainingDtos.AssignmentResponse assign(
            @Valid @RequestBody TrainingDtos.CreateAssignmentRequest req) {
        return service.assign(req);
    }

    @DeleteMapping("/assignments/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ResponseEntity<Void> unassign(@PathVariable UUID id) {
        service.unassign(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/trainers/{trainerId}/members")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public List<TrainingDtos.AssignmentResponse> trainerMembers(@PathVariable UUID trainerId) {
        return service.assignmentsForTrainer(trainerId);
    }

    @GetMapping("/members/{memberId}/assignments")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<TrainingDtos.AssignmentResponse> memberAssignments(@PathVariable UUID memberId) {
        return service.historyForMember(memberId);
    }

    // ---- PT sessions ----------------------------------------------------

    @PostMapping("/sessions")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public TrainingDtos.SessionResponse createSession(
            @Valid @RequestBody TrainingDtos.CreateSessionRequest req) {
        return service.createSession(req);
    }

    @PostMapping("/sessions/{id}/complete")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public TrainingDtos.SessionResponse complete(@PathVariable UUID id) {
        return service.markCompleted(id);
    }

    @PostMapping("/sessions/{id}/no-show")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public TrainingDtos.SessionResponse noShow(@PathVariable UUID id) {
        return service.markNoShow(id);
    }

    @PostMapping("/sessions/{id}/cancel")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public TrainingDtos.SessionResponse cancel(@PathVariable UUID id) {
        return service.cancelSession(id);
    }

    @GetMapping("/sessions")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<TrainingDtos.SessionResponse> sessions(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID trainerId,
            @RequestParam(required = false) UUID memberId) {
        return service.sessionsInRange(
                from.atStartOfDay(ZoneOffset.UTC).toInstant(),
                to.atStartOfDay(ZoneOffset.UTC).toInstant(),
                trainerId, memberId);
    }

    // ---- Earnings / commission report -----------------------------------

    @GetMapping("/earnings")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public List<TrainingDtos.TrainerEarningsResponse> earnings(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.earningsAllTrainers(
                from.atStartOfDay(ZoneOffset.UTC).toInstant(),
                to.atStartOfDay(ZoneOffset.UTC).toInstant());
    }

    @GetMapping("/trainers/{trainerId}/earnings")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public TrainingDtos.TrainerEarningsResponse trainerEarnings(
            @PathVariable UUID trainerId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.earningsForTrainer(
                trainerId,
                from.atStartOfDay(ZoneOffset.UTC).toInstant(),
                to.atStartOfDay(ZoneOffset.UTC).toInstant());
    }
}
