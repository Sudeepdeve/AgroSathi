# AgroSathi Security Documentation

This document explains every security control implemented in the AgroSathi backend and why it matters.

---

## 1. Password Security
- Uses PHP's `password_hash($password, PASSWORD_DEFAULT)` (bcrypt) with automatic random salt.
- Login verifies using `password_verify()` (constant-time safe) and upgrades old hashes via `password_needs_rehash()`.
- `password_hash` is **never** selected or returned in any API response.

## 2. SQL Injection Prevention
- Every database query uses **PDO Prepared Statements** with `PDO::ATTR_EMULATE_PREPARES => false`.
- User input is sent separately from SQL syntax, so input like `' OR 1=1 --` is treated purely as harmless text.
- Unique named placeholders (`:search1`, `:search2`, ...) are used everywhere.

## 3. Session Security & Persistence Fix
### Root Causes Discovered During Audit
1. **Timezone Mismatch (Critical Root Cause):** XAMPP's `php.ini` was set to `Europe/Berlin` (UTC+01:00) while MySQL used `SYSTEM` time (`Asia/Kathmandu`, UTC+05:45) — a **4h 45m gap**. Any session row written with PHP's `expires_at` (`+2h`) was already expired by ~2h 45m when compared to MySQL `NOW()`!
2. **Weak Default `php.ini` Session Directives:** `session.use_strict_mode=0`, `cookie_httponly` off, `cookie_samesite` unset, and `display_errors=On` (which can print warnings before headers and break `Set-Cookie`).

### Verified Fixes Implemented
- Locked PHP timezone to `Asia/Kathmandu` (`config/app.php`) AND MySQL session timezone to `+05:45` (`config/database.php`). Clock skew verified at **`0s`**.
- Configured consistent session cookie name `AGROSATHISESSID`, `path=/`, empty `domain`, `HttpOnly=true`, `SameSite=Lax`, and dynamic `Secure` (only on HTTPS so HTTP `localhost` works reliably).
- Enabled `session.use_strict_mode=1` and `session.use_only_cookies=1`.
- Regenerated session ID (`session_regenerate_id(true)`) on login and registration to prevent **session fixation**.
- Tracked active sessions in MySQL `user_sessions` so logout or admin suspension revokes access immediately.

## 4. CSRF Protection
- Every state-changing endpoint (`POST`, `PUT`, `PATCH`, `DELETE`) for authenticated sessions verifies an `X-CSRF-Token` header (or `csrf_token` field) against the session token using `hash_equals()`.
- Tokens are rotated on login/registration and exposed via `GET /api/auth/csrf.php` or `GET /api/auth/me.php`.

## 5. Authorization & Ownership Enforcement
- **Role-Based Access Control (RBAC):**
  - Public registration allows `farmer` or `buyer` only (never `admin`).
  - Admin endpoints enforce `require_admin($pdo)`.
- **Ownership Verification:** Every private resource (`inventory`, `marketplace` edits, `orders`, `iot_devices`, `sensor_readings`, `notifications`) calls `assert_ownership_or_admin()` to prevent IDOR (users reading/editing other users' data).

## 6. Rate Limiting
- Database-backed (`rate_limits` table) limiting on `auth_register` and `auth_login` endpoints.
- Exceeding the limit returns HTTP `429 Too Many Requests` with a `Retry-After` header.
- Verified live during automated testing: hit the 10-request registration cap within the 300-second window.

## 7. Server-Side Input Validation
- All input passes through `Validator` (`includes/validator.php`): type checks, length limits, email format, password complexity, numeric ranges, enum allow-lists, date validation, and URL scheme checks (`http`/`https` only).

## 8. File & Folder Access Protection
- `.htaccess` disables directory listings (`Options -Indexes`), sets security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`), blocks dotfiles (`.env`), `.sql`, `.md`, `.log`, `.json`, and denies direct HTTP access to `config/`, `includes/`, `database/`, and `tests/`.

## 9. Output Escaping Guidance (for Future Frontend)
When building the HTML/JS frontend later:
- Never insert untrusted API text with `innerHTML`. Use `textContent` (JS) or `e()` / `htmlspecialchars()` (PHP) to prevent Cross-Site Scripting (XSS).
- Never store Blynk tokens or database passwords in frontend JavaScript.

## 10. Safe Error Handling & Secret Protection
- `display_errors` is forced **Off** in API bootstrap (`includes/bootstrap.php`).
- Uncaught exceptions are logged server-side (`php_error_log`) and return a generic `500 INTERNAL_SERVER_ERROR` JSON message without stack traces or credentials.
- Blynk Auth Tokens and DB credentials live only in `.env` (template provided at `.env.example`).
