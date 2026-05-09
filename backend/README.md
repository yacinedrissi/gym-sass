# Gym SaaS Backend

Spring Boot 3.3 / Java 21 multi-tenant SaaS backend with JWT auth and Stripe billing. Built with **Maven**. Connects to a **local Postgres** instance (no Docker).

## Prerequisites

- **Java 21** — `java --version` should show 21.x
- **Postgres 14+** running on `localhost:5432`
  - macOS: `brew install postgresql@16 && brew services start postgresql@16`
  - Ubuntu/Debian: `sudo apt install postgresql && sudo systemctl start postgresql`
  - Windows: download installer from postgresql.org
- That's it. Maven Wrapper (`./mvnw`) handles Maven itself.

## One-time Postgres setup

Create the database and user. The defaults the app expects are:

| Setting    | Value     |
|------------|-----------|
| Host       | localhost |
| Port       | 5432      |
| Database   | gymsaas   |
| User       | gymsaas   |
| Password   | gymsaas   |

Connect to Postgres as a superuser (`psql postgres` on macOS, `sudo -u postgres psql` on Linux) and run:

```sql
CREATE USER gymsaas WITH PASSWORD 'gymsaas';
CREATE DATABASE gymsaas OWNER gymsaas;
GRANT ALL PRIVILEGES ON DATABASE gymsaas TO gymsaas;

-- Required Postgres extensions used by the schema (uuid-ossp, pgcrypto)
\c gymsaas
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

> If you'd rather use different credentials, override them via environment variables: `DB_URL`, `DB_USER`, `DB_PASSWORD`.

## Run

```bash
cd backend
./mvnw spring-boot:run
```

On first start, **Flyway** automatically applies `V1__init.sql` (schema) and `V2__seed.sql` (super-admin + demo gym + sample members). You'll see the migrations in the logs.

API: http://localhost:8080
Swagger UI: http://localhost:8080/swagger-ui.html

## Common Maven commands

```bash
./mvnw clean package              # full build + tests
./mvnw clean package -DskipTests
./mvnw spring-boot:run            # dev mode
./mvnw test
./mvnw dependency:tree
```

## Default credentials (seeded)

| Role         | Email                   | Password      |
|--------------|-------------------------|---------------|
| Super Admin  | admin@gymsaas.io        | ChangeMe!2024 |
| Gym Owner    | owner@iron-forge.demo   | ChangeMe!2024 |

**Rotate before any non-local deployment.**

## Resetting the database

If you want to start fresh:

```bash
psql -U gymsaas -d postgres -c "DROP DATABASE gymsaas;"
psql -U gymsaas -d postgres -c "CREATE DATABASE gymsaas OWNER gymsaas;"
psql -U gymsaas -d gymsaas -c 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE EXTENSION IF NOT EXISTS "pgcrypto";'
./mvnw spring-boot:run   # Flyway re-applies all migrations
```

## Architecture

- **Multi-tenancy**: Shared DB, `tenant_id` column on every business table. A Hibernate filter (`tenantFilter`) is auto-enabled by `TenantFilterAspect` on every `@Transactional` method, scoping queries to the current gym.
- **Tenant context**: `TenantContext` ThreadLocal is set by `JwtAuthenticationFilter` from the `tid` JWT claim and cleared at end of request.
- **Security**: Stateless JWT. Access tokens (15 min) carry roles + `tid`. Refresh tokens (7 days). BCrypt strength 12. Account lockout after 5 failed attempts.
- **Roles**: `SUPER_ADMIN`, `GYM_OWNER`, `GYM_STAFF`, `TRAINER`, `MEMBER`.
- **Billing**: Stripe SDK + webhook handler with signature verification.
- **Cache**: in-memory (`ConcurrentMapCacheManager`) — no Redis required.

## Key endpoints

```
POST  /api/v1/auth/login              public
POST  /api/v1/auth/refresh            public
POST  /api/v1/webhooks/stripe         public (signature-verified)

GET   /api/v1/members                 GYM_OWNER, GYM_STAFF, TRAINER
POST  /api/v1/members                 GYM_OWNER, GYM_STAFF
GET   /api/v1/plans                   any authenticated
POST  /api/v1/plans                   GYM_OWNER
GET   /api/v1/subscriptions           GYM_OWNER, GYM_STAFF
POST  /api/v1/subscriptions           GYM_OWNER, GYM_STAFF
POST  /api/v1/checkins                GYM_OWNER, GYM_STAFF, TRAINER

GET   /api/v1/admin/gyms              SUPER_ADMIN
POST  /api/v1/admin/gyms              SUPER_ADMIN
GET   /api/v1/admin/stats             SUPER_ADMIN
```

## Project layout

```
backend/
├── pom.xml                  Maven build
├── mvnw, mvnw.cmd, .mvn/    Maven Wrapper
└── src/
    ├── main/
    │   ├── java/com/gymsaas/
    │   │   ├── auth/        login, refresh, JWT issuing
    │   │   ├── billing/     Stripe service + webhook + invoices
    │   │   ├── checkin/     attendance tracking
    │   │   ├── common/      AppException, GlobalExceptionHandler, audit base
    │   │   ├── config/      SecurityConfig, StripeConfig
    │   │   ├── member/      member CRUD, search, stats
    │   │   ├── plan/        membership plans
    │   │   ├── security/    JwtService, JwtAuthenticationFilter, Role enum
    │   │   ├── tenant/      Gym, AdminGymController, TenantContext, TenantFilterAspect
    │   │   └── user/        User entity, repository
    │   └── resources/
    │       ├── application.yml
    │       └── db/migration/    Flyway: V1__init.sql, V2__seed.sql
    └── test/
```
