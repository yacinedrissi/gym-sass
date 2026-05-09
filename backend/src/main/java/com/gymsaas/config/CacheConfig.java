package com.gymsaas.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Lightweight cache manager. Uses {@link ConcurrentMapCacheManager} so the
 * project has no Redis/Caffeine runtime dependency for now. The
 * {@code gym-status} cache is evicted every 5 minutes so reactivations by
 * super-admin propagate within that window without forcing every API call
 * to hit the DB.
 */
@Configuration
public class CacheConfig {

    public static final String GYM_STATUS = "gym-status";

    private final CacheManager cm = new ConcurrentMapCacheManager(GYM_STATUS, "user-by-email");

    @Bean
    @Primary
    public CacheManager cacheManager() {
        return cm;
    }

    /** Evict gym-status cache every 5 minutes. */
    @Scheduled(fixedRate = 5 * 60 * 1000L)
    public void evictGymStatusCache() {
        var c = cm.getCache(GYM_STATUS);
        if (c != null) c.clear();
    }
}
