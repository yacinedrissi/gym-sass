package com.gymsaas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@SpringBootApplication
@EnableJpaAuditing(auditorAwareRef = "auditorAware")
@EnableCaching
@EnableAsync
@EnableScheduling
// Transaction interceptor at order 100 so TenantFilterAspect (order 200) runs INSIDE
// the transaction. This guarantees the JPA Session is open when the aspect calls
// entityManager.unwrap(Session.class) to enable the tenant filter.
@EnableTransactionManagement(order = 100)
public class GymBackendApplication {
    public static void main(String[] args) {
        SpringApplication.run(GymBackendApplication.class, args);
    }
}
