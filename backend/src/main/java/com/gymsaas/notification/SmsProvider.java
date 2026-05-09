package com.gymsaas.notification;

/**
 * Abstraction over SMS providers. Today we ship a mock implementation that
 * logs to console. Swap with Twilio, Africa's Talking, or a Moroccan local
 * gateway by adding a new {@code @Service} that implements this interface
 * and toggling the active profile.
 */
public interface SmsProvider {

    /**
     * Sends an SMS synchronously.
     *
     * @param toPhone recipient in E.164 format (e.g. +212600000000)
     * @param body    message body (max 480 chars; provider may segment)
     * @return result with providerId / cost / error info
     */
    SmsResult send(String toPhone, String body);

    record SmsResult(boolean success, String providerId, java.math.BigDecimal cost, String error) {
        public static SmsResult ok(String providerId, java.math.BigDecimal cost) {
            return new SmsResult(true, providerId, cost, null);
        }
        public static SmsResult failed(String error) {
            return new SmsResult(false, null, null, error);
        }
    }
}
