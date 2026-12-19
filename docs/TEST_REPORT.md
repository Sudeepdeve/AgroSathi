# AgroSathi Backend Automated Test Report

**Environment:** Windows · XAMPP Apache · PHP `8.2.37` · MariaDB `10.11.20`
**Target Base URL:** `http://127.0.0.1/AgroSathi`
**Run Tag:** `t1797656185_368` (2026-12-19)

---

## Summary Results

| Test Suite | Total Tests | Passed | Failed | Exit Code |
|---|---:|---:|---:|---:|
| PHP Syntax Lint (`php -l`) | 48 files | 48 | 0 | `0` |
| Session Persistence (`tests/test_session_persistence.php`) | 11 | **11** | **0** | `0` |
| Complete Backend API Suite (`tests/run_all_tests.php`) | 78 | **78** | **0** | `0` |

---

## Bugs Discovered & Fixed During Testing

1. **PHP/MySQL 4h 45m Timezone Skew (Session Persistence Root Cause):**
   - `php.ini` defaulted to `Europe/Berlin` (UTC+01:00) while MySQL used `SYSTEM` (`+05:45`).
   - Fixed by enforcing `Asia/Kathmandu` in `config/app.php` and `SET time_zone = '+05:45'` in `config/database.php`.
   - Verified post-fix: `skew=0s`, MySQL session expiry = `+2h` exactly (`exp=2026-12-19 12:40:53`, `now=2026-12-19 10:40:53`).
2. **MariaDB CHECK Constraint on FK Columns:**
   - MariaDB rejected `CHECK (buyer_id <> seller_id)` in migration `004` due to `ON UPDATE CASCADE`.
   - Fixed migration `004_backend_hardening.sql` to be 100% idempotent (verified twice cleanly); enforced `buyer_id !== seller_id` atomically inside `api/orders/index.php`.
3. **Reused Named PDO Placeholders with `ATTR_EMULATE_PREPARES => false`:**
   - Real MySQL prepared statements rejected repeated `:search`, `:cat_name`, and `:u` placeholders in 5 endpoints (`inventory/index.php`, `marketplace/index.php`, `agriculture/articles.php`, `agriculture/crops.php`, `admin/users.php`).
   - Replaced all reused names with unique placeholders (`:search1`, `:search2`, etc.) while keeping real prepared statements enabled.
4. **Test Harness `#HttpOnly_` Cookie Jar Parsing:**
   - Updated `tests/test_session_persistence.php` to properly strip libcurl's `#HttpOnly_` prefix when inspecting saved cookie files.

---

## Verified Functional Coverage (`78 / 78 PASS`)

- **Health & Clock Sync (2/2):** Operational status, 0-second PHP↔MySQL skew.
- **Security Access Controls (4/4):** `.htaccess` returns `403` on `config/`, `includes/`, `database/agrosathi_db.sql`, and `.env.example`.
- **Authentication & Registration (8/8):** Nepali Unicode registration, bcrypt DB hash check, no `password_hash` leak, duplicate email `409`, admin self-reg blocked `422`, invalid login `401`, logout + `401` post-logout.
- **Session Persistence (11/11 focused + 1/1 suite):** Cookie attributes (`HttpOnly`, `SameSite=Lax`, `path=/`), ID regeneration on login, persistence across `/auth/me.php`, `/users/profile.php`, `/inventory/index.php`, active MySQL `user_sessions` row.
- **Farmer Profile & Locations (5/5):** 7 provinces / 13 Bagmati districts, missing CSRF blocked `403`, province/district mismatch `422`, update + retrieve verified.
- **Inventory CRUD & Ownership (10/10):** Metadata, negative qty `422`, create, search/filter, cross-user GET/PUT/DELETE all blocked `403`, update, auto `low_stock`, delete unused.
- **Marketplace CRUD & Validation (7/7):** Over-inventory listing `422`, foreign inventory `403`, create, duplicate listing `409`, public search/price filter, `my_listings.php`, update price.
- **Orders & Transactional Inventory Consistency (16/16):** Self-order `422`, overselling `422`, create order (`1425 NPR`) reserves stock, third-party view blocked `403`, buyer cancel restores stock (`80/0/50`), buyer confirm blocked `403`, seller transitions (`confirmed` → `processing` → `shipped` → `delivered`), atomic deduction (`80→60, res=0, listed=30`), buyer & seller lists.
- **Agriculture Info & Crops (4/4):** Categories, sample vs official verification labels, crops, non-admin create blocked `403`.
- **IoT Monitoring & Blynk Demo Mode (7/7):** Safe status (`demo_mode=true`, `token_exposed=false`), register device (key returned once), out-of-range reading `422`, `X-Device-Key` ingest, Blynk demo sync (`source=demo`, `is_demo=true`), cross-user blocked `403`, history + average summary.
- **Notifications (3/3):** Unread count (including auto IoT alert!), mark single read, mark all read.
- **Admin Authorization & Management (7/7):** Non-admin blocked `403`, admin login, dashboard stats, user listing without `password_hash`, verified official announcement creation, audit logs, device activity logs.
- **SQL Injection Probe (1/1):** `' OR 1=1 -- ` in search returns safe empty set (`200`, 0 rows).
- **Rate Limiting (Verified Live):** Hit exact cap (`10` attempts in `300s` window) during consecutive rapid test runs.

## Data Preservation Check
All pre-existing records remained intact after automated test cleanup:
- `users`: 1 | `inventory`: 1 | `marketplace`: 1 | `orders`: 0
- `provinces`: 7 | `districts`: 77 | `agriculture_articles`: 5 | `agriculture_categories`: 7
- `crops`: 6 | `units`: 11 | `roles`: 3 | `schema_migrations`: 5
