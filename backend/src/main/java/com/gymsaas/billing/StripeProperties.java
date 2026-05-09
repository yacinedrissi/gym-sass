package com.gymsaas.billing;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.stripe")
public record StripeProperties(String apiKey, String webhookSecret, String publishableKey) {}
