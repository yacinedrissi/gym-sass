package com.gymsaas.checkin;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/checkins")
@RequiredArgsConstructor
@Tag(name = "Check-ins")
@PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
public class CheckInController {

    private final CheckInRepository repo;

    public record CheckInRequest(
            @NotNull UUID memberId,
            CheckIn.CheckInMethod method,
            String location
    ) {}

    @PostMapping
    @Transactional
    public CheckIn create(@Valid @RequestBody CheckInRequest req) {
        CheckIn c = CheckIn.builder()
                .memberId(req.memberId())
                .checkedInAt(Instant.now())
                .method(req.method() != null ? req.method() : CheckIn.CheckInMethod.MANUAL)
                .location(req.location())
                .build();
        return repo.save(c);
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Page<CheckIn> list(@PageableDefault(size = 50, sort = "checkedInAt") Pageable pageable) {
        return repo.findAll(pageable);
    }

    @GetMapping("/by-member/{memberId}")
    @Transactional(readOnly = true)
    public Page<CheckIn> byMember(@PathVariable UUID memberId,
                                  @PageableDefault(size = 50) Pageable pageable) {
        return repo.findByMemberId(memberId, pageable);
    }
}
