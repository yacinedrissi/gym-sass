-- =========================================================================
-- Seed data — runs automatically on every backend startup.
-- All inserts are idempotent (ON CONFLICT DO NOTHING) so restart is safe.
--
-- Passwords below are BCrypt of "ChangeMe!2024" (strength 12, $2a$).
-- Rotate before going to production.
--
-- Note: Hibernate ddl-auto:update doesn't add DEFAULTs for the audit columns,
-- so we set created_at / updated_at / version explicitly in every row.
-- =========================================================================

-- 1. Super admin (no tenant)
INSERT INTO users (id, email, password_hash, first_name, last_name,
                   enabled, email_verified, failed_login_attempts,
                   created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'admin@gymsaas.io',
    '$2a$12$2kiie0.QIzV2aXnOZLmnUewpMLODEtIqVErUj5bQIhrLq50HIoDp.',
    'Super', 'Admin', TRUE, TRUE, 0,
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_roles (user_id, role)
VALUES ('00000000-0000-0000-0000-000000000001', 'SUPER_ADMIN')
ON CONFLICT DO NOTHING;

-- 2. Demo gym
INSERT INTO gyms (id, name, slug, city, country, currency, timezone,
                  status, platform_plan, platform_monthly_fee,
                  next_payment_due_at,
                  created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000010',
    'Iron Forge Gym', 'iron-forge', 'Casablanca', 'MA', 'MAD', 'Africa/Casablanca',
    'ACTIVE', 'STARTER', 299.00, '2026-05-15',
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

-- 3. Demo gym owner
INSERT INTO users (id, email, password_hash, first_name, last_name, tenant_id,
                   enabled, email_verified, failed_login_attempts,
                   created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000011',
    'owner@iron-forge.demo',
    '$2a$12$2kiie0.QIzV2aXnOZLmnUewpMLODEtIqVErUj5bQIhrLq50HIoDp.',
    'Yassine', 'El Amrani',
    '00000000-0000-0000-0000-000000000010', TRUE, TRUE, 0,
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_roles (user_id, role)
VALUES ('00000000-0000-0000-0000-000000000011', 'GYM_OWNER')
ON CONFLICT DO NOTHING;

-- 4. Demo member with login (Aya)
INSERT INTO users (id, email, password_hash, first_name, last_name, tenant_id,
                   enabled, email_verified, failed_login_attempts,
                   created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000051',
    'member@iron-forge.demo',
    '$2a$12$2kiie0.QIzV2aXnOZLmnUewpMLODEtIqVErUj5bQIhrLq50HIoDp.',
    'Aya', 'Bennani',
    '00000000-0000-0000-0000-000000000010', TRUE, TRUE, 0,
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_roles (user_id, role)
VALUES ('00000000-0000-0000-0000-000000000051', 'MEMBER')
ON CONFLICT DO NOTHING;

-- 5. Membership plans
INSERT INTO membership_plans (id, tenant_id, name, description, price, currency,
                              billing_interval, interval_count, trial_days, active,
                              created_at, updated_at, version)
VALUES
    ('00000000-0000-0000-0000-000000000020',
     '00000000-0000-0000-0000-000000000010',
     'Monthly Standard', 'Full gym access', 350.00, 'MAD',
     'MONTH', 1, 0, TRUE, NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000021',
     '00000000-0000-0000-0000-000000000010',
     'Annual Pro', 'Full access + classes, 2 months free', 3500.00, 'MAD',
     'YEAR', 1, 7, TRUE, NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000022',
     '00000000-0000-0000-0000-000000000010',
     'Day Pass', 'Single visit', 80.00, 'MAD',
     'DAY', 1, 0, TRUE, NOW(), NOW(), 0),
    -- Common Moroccan gym pricing tiers — 2/3/6/9 months
    ('00000000-0000-0000-0000-000000000023',
     '00000000-0000-0000-0000-000000000010',
     '2 Months', 'Two-month access pass', 650.00, 'MAD',
     'MONTH', 2, 0, TRUE, NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000024',
     '00000000-0000-0000-0000-000000000010',
     '3 Months', 'Quarterly pass — saves 50 MAD', 950.00, 'MAD',
     'MONTH', 3, 0, TRUE, NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000025',
     '00000000-0000-0000-0000-000000000010',
     '6 Months', 'Half-year pass — saves 200 MAD', 1900.00, 'MAD',
     'MONTH', 6, 0, TRUE, NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000026',
     '00000000-0000-0000-0000-000000000010',
     '9 Months', 'Three-quarter year — saves 350 MAD', 2800.00, 'MAD',
     'MONTH', 9, 0, TRUE, NOW(), NOW(), 0)
ON CONFLICT (id) DO NOTHING;

-- 6. Sample members (no login, just records on the floor)
INSERT INTO members (id, tenant_id, member_code, first_name, last_name,
                     email, phone, joined_at, status,
                     created_at, updated_at, version)
VALUES
    ('00000000-0000-0000-0000-000000000041',
     '00000000-0000-0000-0000-000000000010', 'GM-2025-100001',
     'Sara', 'Bennani', 'sara@example.com', '+212600000001',
     '2025-01-10', 'ACTIVE', NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000042',
     '00000000-0000-0000-0000-000000000010', 'GM-2025-100002',
     'Karim', 'Tazi', 'karim@example.com', '+212600000002',
     '2025-02-15', 'ACTIVE', NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000043',
     '00000000-0000-0000-0000-000000000010', 'GM-2025-100003',
     'Leila', 'Cherkaoui', 'leila@example.com', '+212600000003',
     '2025-03-22', 'ACTIVE', NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000044',
     '00000000-0000-0000-0000-000000000010', 'GM-2025-100004',
     'Mehdi', 'Alaoui', 'mehdi@example.com', '+212600000004',
     '2025-04-05', 'INACTIVE', NOW(), NOW(), 0)
ON CONFLICT (id) DO NOTHING;

-- 7. Member record for Aya (linked to her user account)
INSERT INTO members (id, tenant_id, user_id, member_code, first_name, last_name,
                     email, phone, joined_at, status,
                     created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000050',
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000051',
    'IF-AYA-001', 'Aya', 'Bennani', 'member@iron-forge.demo',
    '+212600111111', CURRENT_DATE - INTERVAL '60 days', 'ACTIVE',
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

-- 8. Class templates for the demo gym
INSERT INTO gym_classes (id, tenant_id, name, description, discipline,
                         day_of_week, start_time, duration_minutes,
                         capacity, room, color_hex, active,
                         created_at, updated_at, version)
VALUES
    ('00000000-0000-0000-0000-000000000031',
     '00000000-0000-0000-0000-000000000010',
     'Vinyasa Yoga', 'Flow-based yoga, all levels.', 'yoga',
     'MONDAY', '18:00:00', 60, 20, 'Studio A', '#a8e063', TRUE,
     NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000032',
     '00000000-0000-0000-0000-000000000010',
     'HIIT Conditioning', 'High-intensity intervals. Bring a towel.', 'hiit',
     'TUESDAY', '07:00:00', 45, 15, 'Main Floor', '#e63946', TRUE,
     NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000033',
     '00000000-0000-0000-0000-000000000010',
     'Spin Class', 'Cycling with great music. Cleats optional.', 'spin',
     'WEDNESDAY', '19:00:00', 50, 25, 'Spin Room', '#ffb800', TRUE,
     NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000034',
     '00000000-0000-0000-0000-000000000010',
     'Boxing Fundamentals', 'Footwork, jab, cross. Wraps required.', 'boxing',
     'THURSDAY', '18:30:00', 60, 12, 'Ring', '#f72585', TRUE,
     NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000035',
     '00000000-0000-0000-0000-000000000010',
     'Strength Lab', 'Coached barbell work. Squat, bench, deadlift.', 'strength',
     'FRIDAY', '17:00:00', 75, 10, 'Strength Floor', '#4cc9f0', TRUE,
     NOW(), NOW(), 0)
ON CONFLICT (id) DO NOTHING;

-- 9. Body metrics for Aya — 8 weekly weight readings, trending down
INSERT INTO body_metrics (id, tenant_id, member_id, kind, value, unit, recorded_on,
                          created_at, updated_at, version)
SELECT gen_random_uuid(),
       '00000000-0000-0000-0000-000000000010',
       '00000000-0000-0000-0000-000000000050',
       'WEIGHT', 72.5 - (n * 0.4), 'kg',
       CURRENT_DATE - (n * INTERVAL '7 days'),
       NOW(), NOW(), 0
FROM generate_series(0, 7) AS n
WHERE NOT EXISTS (
    SELECT 1 FROM body_metrics
    WHERE member_id = '00000000-0000-0000-0000-000000000050'
    AND kind = 'WEIGHT'
);

-- 10. Body fat % readings
INSERT INTO body_metrics (id, tenant_id, member_id, kind, value, unit, recorded_on,
                          created_at, updated_at, version)
SELECT gen_random_uuid(),
       '00000000-0000-0000-0000-000000000010',
       '00000000-0000-0000-0000-000000000050',
       'BODY_FAT_PCT', 28.0 - (n * 0.5), '%',
       CURRENT_DATE - (n * INTERVAL '7 days'),
       NOW(), NOW(), 0
FROM generate_series(0, 7) AS n
WHERE NOT EXISTS (
    SELECT 1 FROM body_metrics
    WHERE member_id = '00000000-0000-0000-0000-000000000050'
    AND kind = 'BODY_FAT_PCT'
);

-- 11. Waist measurements (less frequent)
INSERT INTO body_metrics (id, tenant_id, member_id, kind, value, unit, recorded_on,
                          created_at, updated_at, version)
SELECT gen_random_uuid(),
       '00000000-0000-0000-0000-000000000010',
       '00000000-0000-0000-0000-000000000050',
       'WAIST', 82.0 - (n * 0.3), 'cm',
       CURRENT_DATE - (n * INTERVAL '14 days'),
       NOW(), NOW(), 0
FROM generate_series(0, 3) AS n
WHERE NOT EXISTS (
    SELECT 1 FROM body_metrics
    WHERE member_id = '00000000-0000-0000-0000-000000000050'
    AND kind = 'WAIST'
);

-- 12. Sample platform invoices (operator → gym billing)
INSERT INTO platform_invoices (id, gym_id, invoice_number, period_start, period_end,
                               amount, currency, issued_at, due_at, status, paid_at,
                               created_at, updated_at, version)
VALUES
    ('00000000-0000-0000-0000-000000000061',
     '00000000-0000-0000-0000-000000000010',
     'PLAT-2026-0001',
     '2026-04-01', '2026-04-30',
     299.00, 'USD',
     '2026-04-01', '2026-04-15', 'PAID',
     '2026-04-10 10:00:00+00',
     NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-000000000062',
     '00000000-0000-0000-0000-000000000010',
     'PLAT-2026-0002',
     '2026-05-01', '2026-05-31',
     299.00, 'USD',
     '2026-05-01', '2026-05-15', 'OPEN', NULL,
     NOW(), NOW(), 0)
ON CONFLICT (id) DO NOTHING;

-- 13. Set the demo gym's last payment timestamp (display in admin billing UI)
UPDATE gyms
SET last_payment_at = '2026-04-10 10:00:00+00'
WHERE id = '00000000-0000-0000-0000-000000000010'
AND last_payment_at IS NULL;

-- 14. Demo trainer — a User with TRAINER role + a TrainerProfile
INSERT INTO users (id, email, password_hash, first_name, last_name, tenant_id,
                   enabled, email_verified, failed_login_attempts,
                   created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000071',
    'trainer@iron-forge.demo',
    '$2a$12$2kiie0.QIzV2aXnOZLmnUewpMLODEtIqVErUj5bQIhrLq50HIoDp.',
    'Hassan', 'Mansouri',
    '00000000-0000-0000-0000-000000000010', TRUE, TRUE, 0,
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_roles (user_id, role)
VALUES ('00000000-0000-0000-0000-000000000071', 'TRAINER')
ON CONFLICT DO NOTHING;

INSERT INTO trainer_profiles (id, tenant_id, user_id, bio, specialties,
                              default_session_price, commission_type, commission_value,
                              active, created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000081',
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000071',
    'Strength coach with 8 years of experience. Specializes in powerlifting and rehabilitation training.',
    'strength,powerlifting,rehab',
    300.00, 'PERCENTAGE', 60.00,
    TRUE, NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

-- 15. Active assignment — Sara → Hassan
INSERT INTO trainer_assignments (id, tenant_id, member_id, trainer_id,
                                 start_date, end_date, notes,
                                 created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-000000000091',
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000041',  -- Sara
    '00000000-0000-0000-0000-000000000081',  -- Hassan's profile
    CURRENT_DATE - INTERVAL '30 days', NULL,
    'Goal: deadlift 100kg by end of year',
    NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;

-- 16. Two completed sessions for Hassan (so earnings report has data)
INSERT INTO pt_sessions (id, tenant_id, member_id, trainer_id,
                         starts_at, duration_minutes,
                         price, currency, commission_type, commission_value, trainer_payout,
                         status, completed_at, notes,
                         created_at, updated_at, version)
VALUES
    ('00000000-0000-0000-0000-0000000000a1',
     '00000000-0000-0000-0000-000000000010',
     '00000000-0000-0000-0000-000000000041',
     '00000000-0000-0000-0000-000000000081',
     NOW() - INTERVAL '14 days', 60,
     300.00, 'MAD', 'PERCENTAGE', 60.00, 180.00,
     'COMPLETED', NOW() - INTERVAL '14 days' + INTERVAL '1 hour',
     'Squat session — focus on depth.',
     NOW(), NOW(), 0),
    ('00000000-0000-0000-0000-0000000000a2',
     '00000000-0000-0000-0000-000000000010',
     '00000000-0000-0000-0000-000000000041',
     '00000000-0000-0000-0000-000000000081',
     NOW() - INTERVAL '7 days', 60,
     300.00, 'MAD', 'PERCENTAGE', 60.00, 180.00,
     'COMPLETED', NOW() - INTERVAL '7 days' + INTERVAL '1 hour',
     'Bench press technique.',
     NOW(), NOW(), 0),
    -- Upcoming scheduled session
    ('00000000-0000-0000-0000-0000000000a3',
     '00000000-0000-0000-0000-000000000010',
     '00000000-0000-0000-0000-000000000041',
     '00000000-0000-0000-0000-000000000081',
     NOW() + INTERVAL '2 days', 60,
     300.00, 'MAD', 'PERCENTAGE', 60.00, NULL,
     'SCHEDULED', NULL,
     'Deadlift day.',
     NOW(), NOW(), 0)
ON CONFLICT (id) DO NOTHING;

-- 17. Simulator device for testing access control
INSERT INTO access_devices (id, tenant_id, name, location, ip_address, vendor,
                            secret_token, active, created_at, updated_at, version)
VALUES (
    '00000000-0000-0000-0000-0000000000b1',
    '00000000-0000-0000-0000-000000000010',
    'Simulator', 'Test bench', '127.0.0.1', 'SIMULATOR',
    'atk_demo_simulator_token_change_in_prod',
    TRUE, NOW(), NOW(), 0
)
ON CONFLICT (id) DO NOTHING;
