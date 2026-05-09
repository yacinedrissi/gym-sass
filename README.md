# Gym SaaS — Multi-Tenant Gym Management Platform

A full-stack, production-oriented multi-tenant SaaS for managing gyms, members, subscriptions, and billing. Single Spring Boot backend + two Angular frontends. **Runs entirely on your local machine — no Docker required.**

```
gym-saas/
├── backend/         Spring Boot 3.3 / Java 21 / Maven / Postgres / Stripe
├── frontend-app/    Angular 18 — gym staff & members ("Iron Forge")
└── frontend-admin/  Angular 18 — platform super-admin ("Control")
```

## Architecture at a glance

**Multi-tenancy** — Shared database, `tenant_id` column on every business table. A Hibernate filter is auto-enabled per transaction by `TenantFilterAspect`, scoping every query to the current gym based on the JWT's `tid` claim. SUPER_ADMIN bypasses the filter for cross-tenant operations.

**Security** — Stateless JWT (HS256). Access tokens carry `userId`, `tenantId`, and roles. Refresh tokens for re-issuing. BCrypt strength 12. Account lockout after 5 failed attempts. Stripe webhooks signature-verified.

**Roles** — `SUPER_ADMIN` (platform operator), `GYM_OWNER`, `GYM_STAFF`, `TRAINER`, `MEMBER`.

**Billing** — Stripe Subscriptions for member memberships. Webhook handler keeps local subscription/invoice state synchronized.

## Prerequisites

- **Java 21** — `java --version`
- **Postgres 14+** running on `localhost:5432`
- **Node.js 20+** + npm

## Quick start

### 1. Set up Postgres (one-time)

Connect as superuser (`psql postgres` on macOS, `sudo -u postgres psql` on Linux), then run:

```sql
CREATE USER gymsaas WITH PASSWORD 'gymsaas';
CREATE DATABASE gymsaas OWNER gymsaas;
GRANT ALL PRIVILEGES ON DATABASE gymsaas TO gymsaas;
\c gymsaas
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

### 2. Run all three apps (in three terminal tabs)

```bash
# Terminal 1 — backend
cd backend
./mvnw spring-boot:run             # → http://localhost:8080

# Terminal 2 — staff app
cd frontend-app
npm install && npm start           # → http://localhost:4200

# Terminal 3 — super-admin
cd frontend-admin
npm install && npm start           # → http://localhost:4201
```

On the backend's first start, Flyway applies `V1__init.sql` (schema) and `V2__seed.sql` (demo data).

## Demo credentials (seeded)

| Role        | Email                 | Password      | App                    |
|-------------|-----------------------|---------------|------------------------|
| Super Admin | admin@gymsaas.io      | ChangeMe!2024 | http://localhost:4201  |
| Gym Owner   | owner@iron-forge.demo | ChangeMe!2024 | http://localhost:4200  |

**Rotate before any non-local deployment.**

## Two distinct UI aesthetics

The two frontends are intentionally styled differently to match their users:

- **frontend-app** (gym staff): bold, energetic, gym-floor confident. Anton display headlines, ink/cream/blood-red palette, sharp edges. For people moving fast on the floor.
- **frontend-admin** (you): dark control-tower / terminal. JetBrains Mono and Space Grotesk, amber/green/red status accents, dense data panels with crosshair corner detail. For supervising 10+ gyms at once.

Both apps share auth service, JWT interceptor with refresh-on-401, route guards, and TypeScript models — copied between projects to keep them independently deployable.

## Production checklist (not yet done)

This is a strong foundation but **not** turnkey production. Before deploying:

- [ ] Replace seeded passwords; configure real `JWT_SECRET` (≥256-bit random)
- [ ] Wire Stripe Elements into the frontend payment flow
- [ ] Implement password reset email flow
- [ ] Add tests — Testcontainers for repos, MockMvc for controllers, Jasmine for components
- [ ] Set up CI (GitHub Actions: build, test, security scan)
- [ ] Add observability (Prometheus + Grafana for metrics, structured JSON logs)
- [ ] Wire Bucket4j rate limiting into a filter (dependency is included)
- [ ] Internationalization (Morocco context — French + Arabic likely)
- [ ] Backup/DR strategy for Postgres
- [ ] Frontend production build + reverse proxy (nginx / Caddy)
- [ ] Stripe webhook integration tests

## Where to go next

Good first features to build on top of this:

1. **Class scheduling** — `Class`, `ClassSchedule`, `Booking` entities. Members book/cancel via app, trainers see their roster.
2. **Stripe Elements integration** — replace the `paymentMethodId` string field with an actual card form.
3. **Password reset** — email-based flow, token table, expiry.
4. **Member self-service portal** — members log into `frontend-app` to see their plan, invoices, and upcoming classes.
5. **Reports** — MRR, churn, attendance trends, exportable as CSV.

## User management

Both apps include user account management:

- **Staff app (`/users`)** — `GYM_OWNER` and `GYM_STAFF` can create users in their own gym. Owners can grant any role except `SUPER_ADMIN`; staff can only assign `MEMBER` or `TRAINER`. Owners can also reset passwords and disable accounts.
- **Admin app (`/users`)** — `SUPER_ADMIN` sees every account across every tenant, can create users in any gym (or globally with no tenant for other super-admins), and can enable/disable any account.

Self-protection rules: nobody can disable their own account, and a `GYM_OWNER` cannot remove their own owner role (avoids accidentally locking yourself out of a tenant).

## Custom invoicing

Manual invoices live alongside Stripe-generated ones. The `source` column distinguishes `MANUAL` from `STRIPE_AUTO`; both render through the same UI and PDF pipeline.

**Workflow** (staff app, `/invoices`):

1. **Create** — pick a member, add line items (description / qty / unit price / tax %), set discount, notes, terms, and PDF language. Live totals update as you type.
2. **Save as Draft** to keep editing, or **Save & Issue** to lock and number it (`INV-2026-0001`, `INV-2026-0002`, …, sequential per tenant per year).
3. **Record Payment** — log cash, bank transfer, card, or check payments. Partial payments supported; status moves through `PARTIALLY_PAID` → `PAID` automatically.
4. **Download PDF** — server renders A4 invoice in EN, FR, or AR (with proper RTL layout).
5. **Void** any non-paid invoice; **Delete** drafts that haven't been issued.

### Arabic PDF font

For correct Arabic glyph shaping, drop **NotoSansArabic-Regular.ttf** into `backend/src/main/resources/fonts/` (see the `fonts/README.md` there for the download command). Without it, English/French PDFs work fine; Arabic falls back to Helvetica with a warning logged and won't render correctly.

### Invoice numbering

Per-tenant, per-year sequence: `INV-YYYY-NNNN`. The generator uses a unique index `(tenant_id, invoice_number)` — concurrent inserts on the same number will fail at INSERT and need retry (rare in practice; safe for single-staff-at-a-time).

## Platform billing (you → gym tenants)

A separate invoice stream tracks what *you* charge the gyms for SaaS access. Distinct from the gym→member invoices.

**Admin app `/billing`:**
- Tenant billing health table — color-coded by days late
- Issue platform invoices (`PLAT-2026-0001`, …) with billing period, amount, due date
- Mark paid / void
- Manual "Run check now" button

**Daily auto-suspend job** (`02:00 UTC`):
- OPEN invoices past `due_at` → status `OVERDUE`
- Gyms with `OVERDUE` invoices → status `PAST_DUE`
- Gyms past due **>= 7 days** (configurable via `platform.billing.suspend-after-days`) → status `SUSPENDED`
- Suspended gyms get HTTP **402 Payment Required** on every API call (except auth/admin)
- Staff app catches 402 and routes to a friendly "Account Suspended" screen
- Mark an invoice paid → gym auto-reactivated to `ACTIVE` (cache evicts within 5 min)

## Member SMS notifications

**Audit-first design:** every SMS is recorded in the `notifications` table with status, provider response, error message, and cost. Staff see the full history in the UI even before a real provider is wired.

**Daily expiry job** (`09:00 server time`):
- Subscriptions ending within **3 days** → SMS warning (deduped by 24h)
- Subscriptions past `end_date` → status `EXPIRED` + SMS notification (deduped by 7d)

**Manual:**
- Member detail → "Send SMS" button → free-text composer with quick templates (welcome / renewal / payment received)
- Notifications page (`/notifications` in staff app) — full audit log, filter by status/kind, manual job trigger

**SMS provider:** Currently `MockSmsProvider` (logs to console with the full message body — perfect for testing the flow). Swap by setting `SMS_PROVIDER=twilio` in env vars and adding a `@ConditionalOnProperty` Twilio implementation. The interface is already in place: `com.gymsaas.notification.SmsProvider`.

## Class scheduling

A recurring weekly schedule managed by staff, bookable by members.

**Staff app `/schedule`:**
- Week-grid view of every session, color-coded by class
- Click a session to see the roster, mark members attended, cancel the session
- Below the grid: list of class templates with edit/deactivate
- "New Class" creates a recurring template (day of week + time + capacity + room + color)

**How sessions are generated:**
- `GymClass` rows define recurring weekly templates (e.g. "Yoga, MON 18:00, 60 min, capacity 20")
- The `ClassService.materializeRange()` method generates `ClassSession` rows on-demand whenever the schedule is queried, looking 4 weeks ahead
- Idempotent: skips dates that already have a session (unique on `class_id + starts_at`)
- Cancelling a session releases all bookings and prevents new ones

**Booking model:**
- `class_bookings` is unique on (session_id, member_id) — no double-booking
- When at capacity, new bookings go to the waitlist with a position number
- Cancelling a CONFIRMED booking auto-promotes the first WAITLISTED booking
- States: CONFIRMED → ATTENDED (when staff marks them) / NO_SHOW / CANCELLED, plus WAITLISTED

## Member portal

A member-facing view at `/portal` (same Angular app, separate layout). Members get auto-routed here on login if they only have the `MEMBER` role.

**Pages:**
- `/portal` — home, with active subscription, next class, quick nav, all upcoming bookings
- `/portal/classes` — week schedule, mobile-first stacked-by-day layout, BOOK / JOIN WAITLIST / CANCEL buttons
- `/portal/body` — log weight / body fat / measurements, see sparkline charts and trend deltas
- `/portal/bills` — list of own invoices with PDF download

**Auth model:**
- A `User` row with `role=MEMBER` linked to a `Member` row via `members.user_id`
- All `/api/v1/me/*` endpoints resolve the Member from the authenticated User — members can never see other members' data even by URL tampering
- The login page checks role on success and routes MEMBER-only users to `/portal`, everyone else to `/dashboard`
- `authGuard` bounces MEMBER-only users out of staff routes; `portalGuard` only checks authentication

## Body metrics

A flexible per-measurement record. Each row is one reading on one date for one type — no schema changes needed when someone wants to start tracking calf circumference or grip strength.

**Tracked types:** WEIGHT, BODY_FAT_PCT, MUSCLE_MASS, BMI, WAIST, CHEST, HIPS, ARM, THIGH, NECK, RESTING_HR, BLOOD_PRESSURE_SYS/DIA, OTHER.

**Where it shows up:**
- Staff app: Member detail → Body Metrics tab (for trainers logging readings during sessions)
- Member portal: `/portal/body`

**The chart:** inline SVG sparkline per metric type, with trend coloring — green if going the "right way" for that metric (down for weight/fat/waist, up for muscle mass), red otherwise. No external chart library, ~50 lines of SVG math.

## Demo logins (after running V1–V5 migrations)

| Role         | Email                          | Password         | Lands on    |
|--------------|--------------------------------|------------------|-------------|
| SUPER_ADMIN  | `admin@gymsaas.io`             | `ChangeMe!2024`  | Admin app `/overview` (port 4201) |
| GYM_OWNER    | `owner@iron-forge.demo`        | `ChangeMe!2024`  | Staff `/dashboard` (port 4200) |
| MEMBER       | `member@iron-forge.demo`       | `ChangeMe!2024`  | Member `/portal` (port 4200) |

The demo gym ships with 5 classes, 8 weeks of body-metric readings for the demo member, and the existing V4-seeded platform invoices.

## How to test the new features end-to-end

1. **Staff side:** Log in as `owner@iron-forge.demo`. Open `/schedule`, click "New Class" or pick an existing session. Create or modify, see it appear on the grid.
2. **Member side:** Log in as `member@iron-forge.demo` in another browser. You'll land on `/portal`. Open `/portal/classes`, book one of the seeded classes (Vinyasa Yoga MON, HIIT TUE, Spin WED, Boxing THU, Strength FRI). Watch the booking show up on the home page.
3. **Capacity test:** Edit a class to capacity 1. Book it as the member. Open the staff schedule, see 1/1. From the staff session detail, manually create another booking through the API or with another seeded member — it'll go to the waitlist. Cancel the confirmed booking; the waitlisted member auto-promotes.
4. **Body metrics:** As the member, log a weight reading at `/portal/body`. As staff, view that same member's detail → Body Metrics tab — same readings, same charts.
5. **Invoices:** As the member, `/portal/bills` shows their own invoices with PDF download. The PDF localizes to EN/FR/AR based on the invoice locale.
