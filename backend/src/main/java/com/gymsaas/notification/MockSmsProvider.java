package com.gymsaas.notification;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Default SMS provider that logs the message and pretends it was sent.
 * Useful for local dev and integration tests. Active by default; disable
 * by setting {@code notifications.sms.provider=twilio} (or another value)
 * once you wire a real provider.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "notifications.sms.provider", havingValue = "mock", matchIfMissing = true)
public class MockSmsProvider implements SmsProvider {

    @Override
    public SmsResult send(String toPhone, String body) {
        if (toPhone == null || toPhone.isBlank()) {
            return SmsResult.failed("No phone number on recipient");
        }
        String fakeSid = "MOCK-" + UUID.randomUUID();
        log.info("""
                ===== [MOCK SMS] =====
                to:    {}
                sid:   {}
                body:  {}
                ======================""", toPhone, fakeSid, body);
        return SmsResult.ok(fakeSid, new BigDecimal("0.000"));
    }
}
