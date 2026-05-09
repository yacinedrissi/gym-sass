package com.gymsaas.member;

import com.gymsaas.billing.Invoice;
import com.gymsaas.billing.InvoiceDtos;
import com.gymsaas.billing.InvoiceRepository;
import com.gymsaas.billing.Subscription;
import com.gymsaas.billing.SubscriptionRepository;
import com.gymsaas.classes.ClassDtos;
import com.gymsaas.classes.ClassService;
import com.gymsaas.common.exception.AppException;
import com.gymsaas.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Self-service endpoints for members logged into the portal. Every endpoint
 * resolves the Member from the authenticated User, so members can never see
 * another member's data even by tampering with URLs.
 */
@RestController
@RequestMapping("/api/v1/me")
@RequiredArgsConstructor
@PreAuthorize("hasRole('MEMBER')")
@Tag(name = "Member portal")
@Transactional
public class MemberPortalController {

    private final MemberRepository memberRepo;
    private final SubscriptionRepository subscriptionRepo;
    private final InvoiceRepository invoiceRepo;
    private final ClassService classService;

    @GetMapping("/profile")
    public Member profile() {
        return resolveMember();
    }

    @GetMapping("/subscriptions")
    public List<Subscription> mySubscriptions() {
        return subscriptionRepo.findByMemberId(resolveMember().getId());
    }

    @GetMapping("/invoices")
    public List<InvoiceDtos.InvoiceResponse> myInvoices() {
        return invoiceRepo.findByMemberIdOrderByIssuedAtDesc(resolveMember().getId())
                .stream().map(InvoiceDtos.InvoiceResponse::from).toList();
    }

    @GetMapping("/bookings")
    public List<ClassDtos.BookingResponse> myUpcomingBookings() {
        return classService.upcomingBookingsForMember(resolveMember().getId());
    }

    /** Convenience endpoint — returns memberId for client-side calls that
     *  use the cross-cutting metric/booking endpoints. */
    @GetMapping("/whoami")
    public WhoAmIResponse whoami() {
        Member m = resolveMember();
        return new WhoAmIResponse(m.getId(), m.getMemberCode(),
                m.getFirstName(), m.getLastName(), m.getEmail(), m.getPhone(),
                m.getStatus().name());
    }

    public record WhoAmIResponse(
            UUID memberId, String memberCode,
            String firstName, String lastName,
            String email, String phone, String status
    ) {}

    private Member resolveMember() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (!(principal instanceof AuthPrincipal p)) {
            throw AppException.forbidden("Not authenticated");
        }
        return memberRepo.findByUserId(p.userId())
                .orElseThrow(() -> AppException.notFound("Member profile not linked to your account"));
    }
}
