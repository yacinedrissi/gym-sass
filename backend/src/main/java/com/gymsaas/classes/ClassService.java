package com.gymsaas.classes;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.TenantContext;
import com.gymsaas.user.User;
import com.gymsaas.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

/**
 * Manages class definitions and the materialization of concrete sessions
 * from those recurring templates.
 *
 * <p>Sessions are generated on-demand when the schedule is queried — we look
 * 4 weeks into the future and ensure a {@link ClassSession} row exists for
 * every weekly occurrence of every active {@link GymClass} in that window.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ClassService {

    /** How far ahead we materialize sessions when the schedule is queried. */
    private static final int LOOK_AHEAD_DAYS = 28;

    private final ClassRepository classRepo;
    private final ClassSessionRepository sessionRepo;
    private final BookingRepository bookingRepo;
    private final MemberRepository memberRepo;
    private final UserRepository userRepo;

    // ---- GymClass CRUD ----------------------------------------------------

    @Transactional
    public ClassDtos.ClassResponse create(ClassDtos.CreateClassRequest req) {
        GymClass c = GymClass.builder()
                .name(req.name())
                .description(req.description())
                .discipline(req.discipline())
                .trainerId(req.trainerId())
                .dayOfWeek(req.dayOfWeek())
                .startTime(req.startTime())
                .durationMinutes(req.durationMinutes())
                .capacity(req.capacity())
                .room(req.room())
                .colorHex(req.colorHex() != null ? req.colorHex() : "#e63946")
                .active(true)
                .build();
        return ClassDtos.ClassResponse.from(classRepo.save(c));
    }

    @Transactional
    public ClassDtos.ClassResponse update(UUID id, ClassDtos.UpdateClassRequest req) {
        GymClass c = classRepo.findById(id).orElseThrow(() -> AppException.notFound("Class"));
        if (req.name() != null) c.setName(req.name());
        if (req.description() != null) c.setDescription(req.description());
        if (req.discipline() != null) c.setDiscipline(req.discipline());
        if (req.trainerId() != null) c.setTrainerId(req.trainerId());
        if (req.dayOfWeek() != null) c.setDayOfWeek(req.dayOfWeek());
        if (req.startTime() != null) c.setStartTime(req.startTime());
        if (req.durationMinutes() != null) c.setDurationMinutes(req.durationMinutes());
        if (req.capacity() != null) c.setCapacity(req.capacity());
        if (req.room() != null) c.setRoom(req.room());
        if (req.colorHex() != null) c.setColorHex(req.colorHex());
        if (req.active() != null) c.setActive(req.active());
        return ClassDtos.ClassResponse.from(c);
    }

    @Transactional(readOnly = true)
    public List<ClassDtos.ClassResponse> listAll() {
        return classRepo.findByActiveTrue().stream()
                .map(ClassDtos.ClassResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ClassDtos.ClassResponse get(UUID id) {
        return ClassDtos.ClassResponse.from(
                classRepo.findById(id).orElseThrow(() -> AppException.notFound("Class")));
    }

    @Transactional
    public void delete(UUID id) {
        GymClass c = classRepo.findById(id).orElseThrow(() -> AppException.notFound("Class"));
        // Soft-delete preserves session/booking history
        c.setActive(false);
    }

    // ---- Schedule (sessions in a date range) -----------------------------

    /**
     * Returns sessions in [from, to). Materializes any missing weekly occurrences
     * in the range first. If memberId is non-null, marks each session with whether
     * the member has booked it.
     */
    @Transactional
    public List<ClassDtos.SessionResponse> schedule(LocalDate from, LocalDate to, UUID memberId) {
        if (from == null) from = LocalDate.now();
        if (to == null) to = from.plusDays(LOOK_AHEAD_DAYS);
        ZoneId tz = tenantTimezone();

        materializeRange(from, to, tz);

        Instant fromI = from.atStartOfDay(tz).toInstant();
        Instant toI = to.atStartOfDay(tz).toInstant();
        List<ClassSession> sessions = sessionRepo.findInRange(fromI, toI, null);

        // Hydrate with class + trainer info & member booking status
        Map<UUID, GymClass> classes = new HashMap<>();
        for (var c : classRepo.findAll()) classes.put(c.getId(), c);

        Map<UUID, String> trainerNames = trainerNames(classes.values());

        Set<UUID> bookedSessionIds = new HashSet<>();
        Map<UUID, Booking.Status> memberStatuses = new HashMap<>();
        if (memberId != null) {
            for (var b : bookingRepo.findActiveByMember(memberId)) {
                bookedSessionIds.add(b.getSessionId());
                memberStatuses.put(b.getSessionId(), b.getStatus());
            }
        }

        return sessions.stream().map(s -> {
            GymClass cls = classes.get(s.getClassId());
            long booked = sessionRepo.countConfirmedBookings(s.getId());
            return new ClassDtos.SessionResponse(
                    s.getId(), s.getClassId(),
                    cls != null ? cls.getName() : "—",
                    cls != null ? cls.getDiscipline() : null,
                    cls != null ? cls.getColorHex() : "#999999",
                    cls != null ? cls.getRoom() : null,
                    s.getTrainerId(),
                    s.getTrainerId() != null ? trainerNames.getOrDefault(s.getTrainerId(), null) : null,
                    s.getStartsAt(), s.getEndsAt(),
                    s.getCapacity(), booked,
                    s.getStatus(),
                    bookedSessionIds.contains(s.getId()),
                    memberStatuses.containsKey(s.getId()) ? memberStatuses.get(s.getId()).name() : null
            );
        }).toList();
    }

    /**
     * For every active class, ensures sessions exist for each weekly occurrence
     * in [from, to). Skips dates that already have a session (idempotent).
     */
    private void materializeRange(LocalDate from, LocalDate to, ZoneId tz) {
        List<GymClass> classes = classRepo.findByActiveTrue();
        for (GymClass c : classes) {
            LocalDate firstOccurrence = from.with(TemporalAdjusters.nextOrSame(c.getDayOfWeek()));
            for (LocalDate d = firstOccurrence; d.isBefore(to); d = d.plusWeeks(1)) {
                Instant starts = d.atTime(c.getStartTime()).atZone(tz).toInstant();
                if (sessionRepo.existsByClassIdAndStartsAt(c.getId(), starts)) continue;

                Instant ends = starts.plus(Duration.ofMinutes(c.getDurationMinutes()));
                ClassSession session = ClassSession.builder()
                        .classId(c.getId())
                        .startsAt(starts)
                        .endsAt(ends)
                        .capacity(c.getCapacity())
                        .trainerId(c.getTrainerId())
                        .status(ClassSession.Status.SCHEDULED)
                        .build();
                sessionRepo.save(session);
            }
        }
    }

    @Transactional
    public ClassSession cancelSession(UUID sessionId, String reason) {
        ClassSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> AppException.notFound("Session"));
        if (s.getStatus() == ClassSession.Status.CANCELLED) return s;
        s.setStatus(ClassSession.Status.CANCELLED);
        s.setNotes(reason);
        // Release confirmed bookings
        for (var b : bookingRepo.findBySessionId(sessionId)) {
            if (b.getStatus() == Booking.Status.CONFIRMED || b.getStatus() == Booking.Status.WAITLISTED) {
                b.setStatus(Booking.Status.CANCELLED);
                b.setCancelledAt(Instant.now());
            }
        }
        return s;
    }

    // ---- Bookings --------------------------------------------------------

    /**
     * Books the given member into the session. Transactional + uses the unique
     * constraint on (session_id, member_id) for race protection. If at capacity,
     * the booking goes onto the waitlist.
     */
    @Transactional
    public ClassDtos.BookingResponse book(UUID sessionId, UUID memberId) {
        ClassSession session = sessionRepo.findById(sessionId)
                .orElseThrow(() -> AppException.notFound("Session"));
        if (session.getStatus() == ClassSession.Status.CANCELLED) {
            throw AppException.badRequest("Session is cancelled");
        }
        if (session.getStartsAt().isBefore(Instant.now())) {
            throw AppException.badRequest("Cannot book a session in the past");
        }
        if (memberRepo.findById(memberId).isEmpty()) {
            throw AppException.notFound("Member");
        }

        // If they already have a non-cancelled booking, return it (idempotent)
        var existing = bookingRepo.findBySessionIdAndMemberId(sessionId, memberId);
        if (existing.isPresent()) {
            Booking b = existing.get();
            if (b.getStatus() == Booking.Status.CANCELLED) {
                // Re-activate
                b.setStatus(Booking.Status.CONFIRMED);
                b.setCancelledAt(null);
                b.setBookedAt(Instant.now());
            }
            return toBookingResponse(b, session);
        }

        long booked = sessionRepo.countConfirmedBookings(sessionId);
        Booking booking;
        if (booked >= session.getCapacity()) {
            Integer maxPos = bookingRepo.maxWaitlistPositionForSession(sessionId);
            booking = Booking.builder()
                    .sessionId(sessionId)
                    .memberId(memberId)
                    .status(Booking.Status.WAITLISTED)
                    .bookedAt(Instant.now())
                    .waitlistPosition((maxPos == null ? 0 : maxPos) + 1)
                    .build();
        } else {
            booking = Booking.builder()
                    .sessionId(sessionId)
                    .memberId(memberId)
                    .status(Booking.Status.CONFIRMED)
                    .bookedAt(Instant.now())
                    .build();
        }
        return toBookingResponse(bookingRepo.save(booking), session);
    }

    @Transactional
    public ClassDtos.BookingResponse cancelBooking(UUID bookingId) {
        Booking b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> AppException.notFound("Booking"));
        if (b.getStatus() == Booking.Status.CANCELLED) {
            ClassSession s = sessionRepo.findById(b.getSessionId()).orElse(null);
            return toBookingResponse(b, s);
        }
        boolean wasConfirmed = b.getStatus() == Booking.Status.CONFIRMED;
        b.setStatus(Booking.Status.CANCELLED);
        b.setCancelledAt(Instant.now());

        // Promote first waitlisted booking if a confirmed seat opens up
        if (wasConfirmed) {
            promoteFromWaitlist(b.getSessionId());
        }
        ClassSession s = sessionRepo.findById(b.getSessionId()).orElse(null);
        return toBookingResponse(b, s);
    }

    @Transactional
    public ClassDtos.BookingResponse markAttended(UUID bookingId) {
        Booking b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> AppException.notFound("Booking"));
        b.setStatus(Booking.Status.ATTENDED);
        b.setCheckedInAt(Instant.now());
        ClassSession s = sessionRepo.findById(b.getSessionId()).orElse(null);
        return toBookingResponse(b, s);
    }

    private void promoteFromWaitlist(UUID sessionId) {
        bookingRepo.findBySessionId(sessionId).stream()
                .filter(b -> b.getStatus() == Booking.Status.WAITLISTED)
                .min(Comparator.comparing(b -> b.getWaitlistPosition() == null ? Integer.MAX_VALUE : b.getWaitlistPosition()))
                .ifPresent(promoted -> {
                    promoted.setStatus(Booking.Status.CONFIRMED);
                    promoted.setWaitlistPosition(null);
                    log.info("Promoted member {} from waitlist for session {}", promoted.getMemberId(), sessionId);
                });
    }

    @Transactional(readOnly = true)
    public List<ClassDtos.BookingResponse> upcomingBookingsForMember(UUID memberId) {
        var bookings = bookingRepo.findUpcomingByMember(memberId, Instant.now());
        return bookings.stream().map(b -> {
            ClassSession s = sessionRepo.findById(b.getSessionId()).orElse(null);
            return toBookingResponse(b, s);
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<ClassDtos.BookingResponse> bookingsForSession(UUID sessionId) {
        var bookings = bookingRepo.findBySessionId(sessionId);
        ClassSession s = sessionRepo.findById(sessionId).orElse(null);
        return bookings.stream().map(b -> toBookingResponse(b, s)).toList();
    }

    private ClassDtos.BookingResponse toBookingResponse(Booking b, ClassSession s) {
        String className = null;
        String room = null;
        if (s != null) {
            GymClass c = classRepo.findById(s.getClassId()).orElse(null);
            if (c != null) {
                className = c.getName();
                room = c.getRoom();
            }
        }
        return new ClassDtos.BookingResponse(
                b.getId(), b.getSessionId(), b.getMemberId(),
                b.getStatus(), b.getBookedAt(),
                b.getCheckedInAt(), b.getCancelledAt(),
                b.getWaitlistPosition(),
                className,
                s != null ? s.getStartsAt() : null,
                s != null ? s.getEndsAt() : null,
                room
        );
    }

    // ---- helpers ---------------------------------------------------------

    private Map<UUID, String> trainerNames(Iterable<GymClass> classes) {
        Set<UUID> ids = new HashSet<>();
        for (var c : classes) if (c.getTrainerId() != null) ids.add(c.getTrainerId());
        if (ids.isEmpty()) return Map.of();
        Map<UUID, String> out = new HashMap<>();
        for (User u : userRepo.findAllById(ids)) {
            out.put(u.getId(), (u.getFirstName() == null ? "" : u.getFirstName()) + " "
                    + (u.getLastName() == null ? "" : u.getLastName()));
        }
        return out;
    }

    private ZoneId tenantTimezone() {
        // Could look up from Gym entity; default to UTC for simplicity.
        // The tenant filter ensures we only see this gym's data anyway.
        return ZoneId.of("UTC");
    }
}
