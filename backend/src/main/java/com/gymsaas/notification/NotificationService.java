package com.gymsaas.notification;

import com.gymsaas.common.exception.AppException;
import com.gymsaas.member.Member;
import com.gymsaas.member.MemberRepository;
import com.gymsaas.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Sends and audits notifications. Every send is recorded in the
 * {@code notifications} table regardless of success/failure, providing a
 * full history viewable from the staff UI.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository repo;
    private final MemberRepository memberRepo;
    private final SmsProvider sms;

    /**
     * Sends an SMS to a member, recording the outcome.
     * Returns the persisted Notification record.
     */
    @Transactional
    public Notification sendSmsToMember(UUID memberId, Notification.Kind kind, String body) {
        Member member = memberRepo.findById(memberId)
                .orElseThrow(() -> AppException.notFound("Member"));
        if (member.getPhone() == null || member.getPhone().isBlank()) {
            return persistFailure(member, kind, "(no phone)", body, "Member has no phone number");
        }
        return doSend(member, kind, member.getPhone(), body);
    }

    /**
     * Send to a phone number directly (used when the recipient isn't a Member yet,
     * e.g. test sends).
     */
    @Transactional
    public Notification sendSms(String phone, Notification.Kind kind, String body) {
        return doSend(null, kind, phone, body);
    }

    private Notification doSend(Member member, Notification.Kind kind, String phone, String body) {
        SmsProvider.SmsResult result;
        try {
            result = sms.send(phone, body);
        } catch (Exception e) {
            log.error("SMS provider threw", e);
            result = SmsProvider.SmsResult.failed("Provider error: " + e.getMessage());
        }

        Notification.NotificationBuilder builder = Notification.builder()
                .channel(Notification.Channel.SMS)
                .kind(kind)
                .memberId(member != null ? member.getId() : null)
                .recipient(phone)
                .body(body);

        if (result.success()) {
            builder.status(Notification.Status.SENT)
                   .sentAt(Instant.now())
                   .providerId(result.providerId())
                   .cost(result.cost());
        } else {
            builder.status(Notification.Status.FAILED)
                   .errorMessage(result.error());
        }
        return repo.save(builder.build());
    }

    private Notification persistFailure(Member member, Notification.Kind kind,
                                        String fakeRecipient, String body, String reason) {
        return repo.save(Notification.builder()
                .channel(Notification.Channel.SMS)
                .kind(kind)
                .memberId(member != null ? member.getId() : null)
                .recipient(fakeRecipient)
                .body(body)
                .status(Notification.Status.FAILED)
                .errorMessage(reason)
                .build());
    }

    @Transactional(readOnly = true)
    public Page<Notification> list(Notification.Status status, Notification.Kind kind,
                                   UUID memberId, Pageable pageable) {
        return repo.search(status, kind, memberId, pageable);
    }

    @Transactional(readOnly = true)
    public List<Notification> historyFor(UUID memberId) {
        return repo.findByMemberIdOrderByCreatedAtDesc(memberId);
    }

    /**
     * Returns true if a notification of the given kind was already sent or queued
     * to the member within the recent window — used to dedupe expiry warnings.
     */
    @Transactional(readOnly = true)
    public boolean alreadySentRecently(UUID memberId, Notification.Kind kind, java.time.Duration window) {
        return repo.countSentSince(memberId, kind, Instant.now().minus(window)) > 0;
    }
}
