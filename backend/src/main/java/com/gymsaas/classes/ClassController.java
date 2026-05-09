package com.gymsaas.classes;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/classes")
@RequiredArgsConstructor
@Tag(name = "Classes")
public class ClassController {

    private final ClassService service;

    // ---- Class definitions (staff only) ---------------------------------

    @GetMapping
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<ClassDtos.ClassResponse> list() {
        return service.listAll();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public ClassDtos.ClassResponse get(@PathVariable UUID id) {
        return service.get(id);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ClassDtos.ClassResponse create(@Valid @RequestBody ClassDtos.CreateClassRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ClassDtos.ClassResponse update(@PathVariable UUID id,
                                          @Valid @RequestBody ClassDtos.UpdateClassRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    // ---- Schedule (sessions) -------------------------------------------

    @GetMapping("/schedule")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<ClassDtos.SessionResponse> schedule(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID memberId) {
        return service.schedule(from, to, memberId);
    }

    @PostMapping("/sessions/{sessionId}/cancel")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ResponseEntity<Void> cancelSession(@PathVariable UUID sessionId,
                                              @RequestParam(required = false) String reason) {
        service.cancelSession(sessionId, reason);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sessions/{sessionId}/bookings")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public List<ClassDtos.BookingResponse> sessionBookings(@PathVariable UUID sessionId) {
        return service.bookingsForSession(sessionId);
    }

    // ---- Bookings -------------------------------------------------------

    @PostMapping("/sessions/{sessionId}/book")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','MEMBER')")
    public ClassDtos.BookingResponse book(@PathVariable UUID sessionId,
                                          @Valid @RequestBody ClassDtos.BookSessionRequest req) {
        return service.book(sessionId, req.memberId());
    }

    @PostMapping("/bookings/{bookingId}/cancel")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','MEMBER')")
    public ClassDtos.BookingResponse cancelBooking(@PathVariable UUID bookingId) {
        return service.cancelBooking(bookingId);
    }

    @PostMapping("/bookings/{bookingId}/attended")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
    public ClassDtos.BookingResponse markAttended(@PathVariable UUID bookingId) {
        return service.markAttended(bookingId);
    }

    @GetMapping("/bookings/by-member/{memberId}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<ClassDtos.BookingResponse> upcomingBookings(@PathVariable UUID memberId) {
        return service.upcomingBookingsForMember(memberId);
    }
}
