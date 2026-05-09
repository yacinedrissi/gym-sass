package com.gymsaas.training;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.security.Role;
import com.gymsaas.user.User;
import com.gymsaas.user.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class TrainingService {

    private final TrainerProfileRepository trainerRepo;
    private final TrainerAssignmentRepository assignRepo;
    private final PTSessionRepository sessionRepo;
    private final UserRepository userRepo;
    private final MemberRepository memberRepo;

    // ---- Trainer profile -------------------------------------------------

    public TrainingDtos.TrainerResponse createTrainer(TrainingDtos.CreateTrainerRequest req) {
        User u = userRepo.findById(req.userId())
                .orElseThrow(() -> AppException.notFound("User"));
        if (!u.getRoles().contains(Role.TRAINER)) {
            // Auto-promote: a trainer profile implies the role
            u.getRoles().add(Role.TRAINER);
        }
        if (trainerRepo.findByUserId(req.userId()).isPresent()) {
            throw AppException.conflict("Trainer profile already exists for this user");
        }
        TrainerProfile p = TrainerProfile.builder()
                .userId(req.userId())
                .bio(req.bio())
                .specialties(req.specialties())
                .defaultSessionPrice(req.defaultSessionPrice())
                .commissionType(req.commissionType())
                .commissionValue(req.commissionValue())
                .active(true)
                .build();
        return toTrainerResponse(trainerRepo.save(p), u);
    }

    public TrainingDtos.TrainerResponse updateTrainer(UUID id, TrainingDtos.UpdateTrainerRequest req) {
        TrainerProfile p = trainerRepo.findById(id)
                .orElseThrow(() -> AppException.notFound("Trainer"));
        if (req.bio() != null)
            p.setBio(req.bio());
        if (req.specialties() != null)
            p.setSpecialties(req.specialties());
        if (req.defaultSessionPrice() != null)
            p.setDefaultSessionPrice(req.defaultSessionPrice());
        if (req.commissionType() != null)
            p.setCommissionType(req.commissionType());
        if (req.commissionValue() != null)
            p.setCommissionValue(req.commissionValue());
        if (req.active() != null)
            p.setActive(req.active());
        return toTrainerResponse(p, userRepo.findById(p.getUserId()).orElse(null));
    }

    @Transactional(readOnly = true)
    public List<TrainingDtos.TrainerResponse> listTrainers() {
        var profiles = trainerRepo.findAll();
        // Bulk-load users so we don't N+1
        Set<UUID> userIds = profiles.stream().map(TrainerProfile::getUserId).collect(Collectors.toSet());
        Map<UUID, User> users = userRepo.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        return profiles.stream()
                .map(p -> toTrainerResponse(p, users.get(p.getUserId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public TrainingDtos.TrainerResponse getTrainer(UUID id) {
        TrainerProfile p = trainerRepo.findById(id)
                .orElseThrow(() -> AppException.notFound("Trainer"));
        return toTrainerResponse(p, userRepo.findById(p.getUserId()).orElse(null));
    }

    // ---- Assignments -----------------------------------------------------

    public TrainingDtos.AssignmentResponse assign(TrainingDtos.CreateAssignmentRequest req) {
        // Close any current active assignment for this member first
        assignRepo.findCurrentForMember(req.memberId()).ifPresent(current -> {
            current.setEndDate(LocalDate.now());
        });

        TrainerAssignment a = TrainerAssignment.builder()
                .memberId(req.memberId())
                .trainerId(req.trainerId())
                .startDate(req.startDate() != null ? req.startDate() : LocalDate.now())
                .notes(req.notes())
                .build();
        return toAssignmentResponse(assignRepo.save(a));
    }

    public void unassign(UUID assignmentId) {
        TrainerAssignment a = assignRepo.findById(assignmentId)
                .orElseThrow(() -> AppException.notFound("Assignment"));
        if (a.getEndDate() == null) {
            a.setEndDate(LocalDate.now());
        }
    }

    @Transactional(readOnly = true)
    public List<TrainingDtos.AssignmentResponse> assignmentsForTrainer(UUID trainerId) {
        return assignRepo.findActiveByTrainer(trainerId).stream()
                .map(this::toAssignmentResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<TrainingDtos.AssignmentResponse> historyForMember(UUID memberId) {
        return assignRepo.findByMemberIdOrderByStartDateDesc(memberId).stream()
                .map(this::toAssignmentResponse).toList();
    }

    // ---- PT sessions -----------------------------------------------------

    public TrainingDtos.SessionResponse createSession(TrainingDtos.CreateSessionRequest req) {
        TrainerProfile trainer = trainerRepo.findById(req.trainerId())
                .orElseThrow(() -> AppException.notFound("Trainer"));
        memberRepo.findById(req.memberId())
                .orElseThrow(() -> AppException.notFound("Member"));

        BigDecimal price = req.price() != null ? req.price()
                : (trainer.getDefaultSessionPrice() != null ? trainer.getDefaultSessionPrice() : BigDecimal.ZERO);

        PTSession s = PTSession.builder()
                .memberId(req.memberId())
                .trainerId(req.trainerId())
                .startsAt(req.startsAt())
                .durationMinutes(req.durationMinutes())
                .price(price)
                .currency("MAD") // TODO: take from gym
                .commissionType(trainer.getCommissionType())
                .commissionValue(trainer.getCommissionValue())
                .status(PTSession.Status.SCHEDULED)
                .notes(req.notes())
                .build();
        return toSessionResponse(sessionRepo.save(s));
    }

    public TrainingDtos.SessionResponse markCompleted(UUID sessionId) {
        PTSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> AppException.notFound("Session"));
        if (s.getStatus() == PTSession.Status.COMPLETED)
            return toSessionResponse(s);
        s.setStatus(PTSession.Status.COMPLETED);
        s.setCompletedAt(Instant.now());
        s.setTrainerPayout(computePayout(s));
        return toSessionResponse(s);
    }

    public TrainingDtos.SessionResponse markNoShow(UUID sessionId) {
        PTSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> AppException.notFound("Session"));
        s.setStatus(PTSession.Status.NO_SHOW);
        s.setCompletedAt(Instant.now());
        // No-shows are typically still billed to the member but trainer gets nothing
        s.setTrainerPayout(BigDecimal.ZERO);
        return toSessionResponse(s);
    }

    public TrainingDtos.SessionResponse cancelSession(UUID sessionId) {
        PTSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> AppException.notFound("Session"));
        s.setStatus(PTSession.Status.CANCELLED);
        s.setCancelledAt(Instant.now());
        return toSessionResponse(s);
    }

    @Transactional(readOnly = true)
    public List<TrainingDtos.SessionResponse> sessionsInRange(
            Instant from, Instant to, UUID trainerId, UUID memberId) {
        return sessionRepo.findInRange(from, to, trainerId, memberId).stream()
                .map(this::toSessionResponse).toList();
    }

    // ---- Commission report -----------------------------------------------

    /** Earnings for one trainer over a date range. */
    @Transactional(readOnly = true)
    public TrainingDtos.TrainerEarningsResponse earningsForTrainer(
            UUID trainerId, Instant from, Instant to) {
        TrainerProfile p = trainerRepo.findById(trainerId)
                .orElseThrow(() -> AppException.notFound("Trainer"));
        User u = userRepo.findById(p.getUserId()).orElse(null);

        var sessions = sessionRepo.findInRange(from, to, trainerId, null);
        int completed = 0, noShow = 0, cancelled = 0;
        BigDecimal gross = BigDecimal.ZERO;
        BigDecimal payout = BigDecimal.ZERO;
        String currency = "MAD";
        for (PTSession s : sessions) {
            currency = s.getCurrency();
            switch (s.getStatus()) {
                case COMPLETED -> {
                    completed++;
                    gross = gross.add(s.getPrice());
                    payout = payout.add(s.getTrainerPayout() != null ? s.getTrainerPayout() : BigDecimal.ZERO);
                }
                case NO_SHOW -> {
                    noShow++;
                    gross = gross.add(s.getPrice()); // member still billed
                }
                case CANCELLED -> cancelled++;
                default -> {
                } // SCHEDULED ignored — not earned yet
            }
        }
        return new TrainingDtos.TrainerEarningsResponse(
                trainerId, fullName(u),
                completed, noShow, cancelled,
                gross, payout, gross.subtract(payout),
                currency);
    }

    /** Earnings for all trainers — used by the owner's commission report screen. */
    @Transactional(readOnly = true)
    public List<TrainingDtos.TrainerEarningsResponse> earningsAllTrainers(Instant from, Instant to) {
        return trainerRepo.findAll().stream()
                .map(t -> earningsForTrainer(t.getId(), from, to))
                .toList();
    }

    // ---- internals -------------------------------------------------------

    private BigDecimal computePayout(PTSession s) {
        if (s.getCommissionType() == TrainerProfile.CommissionType.FLAT) {
            return s.getCommissionValue();
        }
        // PERCENTAGE: price × value / 100
        return s.getPrice()
                .multiply(s.getCommissionValue())
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
    }

    private TrainingDtos.TrainerResponse toTrainerResponse(TrainerProfile p, User u) {
        long activeMembers = assignRepo.findActiveByTrainer(p.getId()).size();
        // Count upcoming SCHEDULED sessions for the next 30 days
        Instant now = Instant.now();
        Instant in30 = now.plus(Duration.ofDays(30));
        long upcoming = sessionRepo.findInRange(now, in30, p.getId(), null).stream()
                .filter(s -> s.getStatus() == PTSession.Status.SCHEDULED)
                .count();
        return new TrainingDtos.TrainerResponse(
                p.getId(), p.getUserId(),
                u != null ? u.getFirstName() : null,
                u != null ? u.getLastName() : null,
                u != null ? u.getEmail() : null,
                p.getBio(), p.getSpecialties(),
                p.getDefaultSessionPrice(),
                p.getCommissionType(), p.getCommissionValue(),
                p.isActive(),
                activeMembers, upcoming);
    }

    private TrainingDtos.AssignmentResponse toAssignmentResponse(TrainerAssignment a) {
        Member m = memberRepo.findById(a.getMemberId()).orElse(null);
        TrainerProfile t = trainerRepo.findById(a.getTrainerId()).orElse(null);
        User tu = t != null ? userRepo.findById(t.getUserId()).orElse(null) : null;
        return new TrainingDtos.AssignmentResponse(
                a.getId(), a.getMemberId(), a.getTrainerId(),
                m != null ? m.getFirstName() + " " + m.getLastName() : null,
                fullName(tu),
                a.getStartDate(), a.getEndDate(),
                a.getNotes());
    }

    private TrainingDtos.SessionResponse toSessionResponse(PTSession s) {
        Member m = memberRepo.findById(s.getMemberId()).orElse(null);
        TrainerProfile t = trainerRepo.findById(s.getTrainerId()).orElse(null);
        User tu = t != null ? userRepo.findById(t.getUserId()).orElse(null) : null;
        return new TrainingDtos.SessionResponse(
                s.getId(),
                s.getMemberId(), m != null ? m.getFirstName() + " " + m.getLastName() : null,
                s.getTrainerId(), fullName(tu),
                s.getStartsAt(), s.getDurationMinutes(),
                s.getPrice(), s.getCurrency(),
                s.getCommissionType(), s.getCommissionValue(), s.getTrainerPayout(),
                s.getStatus(),
                s.getNotes(),
                s.getCompletedAt(), s.getCancelledAt());
    }

    private String fullName(User u) {
        if (u == null)
            return null;
        return ((u.getFirstName() == null ? "" : u.getFirstName()) + " "
                + (u.getLastName() == null ? "" : u.getLastName())).trim();
    }
}
