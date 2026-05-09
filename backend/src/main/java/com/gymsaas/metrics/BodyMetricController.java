package com.gymsaas.metrics;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.MemberRepository;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/metrics")
@RequiredArgsConstructor
@Tag(name = "Body Metrics")
@Transactional
public class BodyMetricController {

    private final BodyMetricRepository repo;
    private final MemberRepository memberRepo;

    public record CreateMetricRequest(
            @NotNull UUID memberId,
            @NotNull BodyMetric.MetricKind kind,
            @NotNull @DecimalMin("0.00") BigDecimal value,
            @NotBlank @Size(max = 12) String unit,
            @NotNull LocalDate recordedOn,
            String notes
    ) {}

    public record MetricResponse(
            UUID id, UUID memberId, BodyMetric.MetricKind kind,
            BigDecimal value, String unit, LocalDate recordedOn, String notes
    ) {
        public static MetricResponse from(BodyMetric m) {
            return new MetricResponse(m.getId(), m.getMemberId(), m.getKind(),
                    m.getValue(), m.getUnit(), m.getRecordedOn(), m.getNotes());
        }
    }

    /** Latest reading per kind, used for the "current snapshot" panel. */
    public record SnapshotResponse(Map<BodyMetric.MetricKind, MetricResponse> latest) {}

    @GetMapping("/by-member/{memberId}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public List<MetricResponse> byMember(
            @PathVariable UUID memberId,
            @RequestParam(required = false) BodyMetric.MetricKind kind,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return repo.findForMember(memberId, kind, from, to).stream()
                .map(MetricResponse::from).toList();
    }

    @GetMapping("/by-member/{memberId}/snapshot")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public SnapshotResponse snapshot(@PathVariable UUID memberId) {
        var all = repo.findForMember(memberId, null, null, null);
        // Group by kind, take last (already sorted ASC) per kind
        Map<BodyMetric.MetricKind, MetricResponse> latest = all.stream()
                .collect(Collectors.toMap(
                        BodyMetric::getKind,
                        MetricResponse::from,
                        (a, b) -> b // keep the later one
                ));
        return new SnapshotResponse(latest);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public MetricResponse create(@Valid @RequestBody CreateMetricRequest req) {
        if (memberRepo.findById(req.memberId()).isEmpty()) {
            throw AppException.notFound("Member");
        }
        BodyMetric m = BodyMetric.builder()
                .memberId(req.memberId())
                .kind(req.kind())
                .value(req.value())
                .unit(req.unit())
                .recordedOn(req.recordedOn())
                .notes(req.notes())
                .build();
        return MetricResponse.from(repo.save(m));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER','MEMBER')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        BodyMetric m = repo.findById(id).orElseThrow(() -> AppException.notFound("Metric"));
        repo.delete(m);
        return ResponseEntity.noContent().build();
    }
}
