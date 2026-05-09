package com.gymsaas.member;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/members")
@RequiredArgsConstructor
@Tag(name = "Members")
@PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF','TRAINER')")
public class MemberController {

    private final MemberService service;

    @PostMapping
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Create a new member")
    public ResponseEntity<MemberDtos.MemberResponse> create(
            @Valid @RequestBody MemberDtos.CreateMemberRequest req) {
        return ResponseEntity.ok(service.create(req));
    }

    @GetMapping
    @Operation(summary = "List members (paginated, optional search)")
    public Page<MemberDtos.MemberResponse> list(
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "lastName") Pageable pageable) {
        return service.list(search, pageable);
    }

    @GetMapping("/{id}")
    public ResponseEntity<MemberDtos.MemberResponse> get(@PathVariable UUID id) {
        return ResponseEntity.ok(service.get(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ResponseEntity<MemberDtos.MemberResponse> update(
            @PathVariable UUID id, @Valid @RequestBody MemberDtos.UpdateMemberRequest req) {
        return ResponseEntity.ok(service.update(id, req));
    }

    @PostMapping("/{id}/subscribe")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Subscribe a member to a plan",
               description = "Creates a Subscription + Invoice. Set paid=true to mark the invoice paid immediately.")
    public ResponseEntity<MemberDtos.MemberResponse> subscribe(
            @PathVariable UUID id,
            @Valid @RequestBody MemberDtos.SubscribeRequest req) {
        return ResponseEntity.ok(service.subscribe(id, req));
    }

    @PostMapping("/{id}/suspend")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    @Operation(summary = "Suspend a member (no check-in / portal access)")
    public ResponseEntity<MemberDtos.MemberResponse> suspend(@PathVariable UUID id) {
        return ResponseEntity.ok(service.setStatus(id, com.gymsaas.member.Member.MemberStatus.SUSPENDED));
    }

    @PostMapping("/{id}/activate")
    @PreAuthorize("hasAnyRole('GYM_OWNER','GYM_STAFF')")
    public ResponseEntity<MemberDtos.MemberResponse> activate(@PathVariable UUID id) {
        return ResponseEntity.ok(service.setStatus(id, com.gymsaas.member.Member.MemberStatus.ACTIVE));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('GYM_OWNER')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/stats")
    public MemberService.MemberStats stats() {
        return service.stats();
    }
}
