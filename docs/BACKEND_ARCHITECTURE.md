# AgroSathi Backend Architecture

**Technology Stack:** Core PHP 8.2 · MySQL / MariaDB (InnoDB) · PDO · Apache (XAMPP) · JSON REST APIs · PHP Sessions

---

## Request Flow

```
Client / Future Frontend / IoT Device
          │
          ▼
   Apache (.htaccess security headers & folder blocks)
          │
          ▼
   api/<module>/<endpoint>.php
          │
          ▼
   includes/bootstrap.php
     ├── config/app.php (Asia/Kathmandu timezone, CORS, rate limits)
     ├── config/database.php (PDO singleton, utf8mb4, MySQL +05:45 sync)
     ├── config/session.php (Hardened HttpOnly/SameSite/Strict session)
     ├── includes/response.php (Consistent JSON envelope)
     ├── includes/validator.php (Server-side validation)
     ├── includes/csrf.php (CSRF protection)
     ├── includes/rate_limiter.php (DB-backed rate limiting)
     ├── includes/auth.php (RBAC & ownership verification)
     ├── includes/logger.php (Audit & device activity logging)
     └── includes/notifications.php (In-app notification helper)
          │
          ▼
   MySQL Database (agrosathi_db, 27 InnoDB tables)
```

---

## Directory Structure

| Folder | Purpose | Web Access |
|---|---|---|
| `config/` | Env loader, app config, PDO connection, session manager, Blynk config | **Blocked (`403`)** |
| `includes/` | Shared bootstrap, auth, CSRF, validator, rate limiter, logger, Blynk client | **Blocked (`403`)** |
| `database/` | Full `agrosathi_db.sql`, `migrations/`, and `backups/` | **Blocked (`403`)** |
| `api/` | Public JSON REST API endpoints grouped by module | **Allowed** |
| `tests/` | Automated CLI test scripts & result JSON | **Blocked (`403`)** |
| `docs/` | Technical and student-friendly documentation | **Blocked (`403` for `.md`)** |

---

## Standard JSON Response Format

Every endpoint returns the same predictable shape:

**Success:**
```json
{
  "success": true,
  "message": "Inventory item added.",
  "data": { ... },
  "meta": { "total": 10, "page": 1, "limit": 20, "total_pages": 1 }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Validation failed.",
  "error_code": "VALIDATION_ERROR",
  "errors": {
    "quantity": ["Quantity must be at least 0.01."]
  }
}
```

---

## Blynk IoT Architecture

```
Agricultural Sensors (ESP32 / Arduino)
        │
        ▼
Blynk IoT Cloud (Virtual Pins V0–V5)
        │  (Server-side HTTPS cURL via includes/blynk_client.php)
        ▼
PHP Backend (api/monitoring/blynk_sync.php)
        │  (Validates physical sensor ranges, labels source='blynk' or 'demo')
        ▼
MySQL (sensor_readings)
        │
        ▼
Future Frontend Dashboard
```

- Virtual pin defaults: `V0` Soil Moisture (`%`), `V1` Temperature (`°C`), `V2` Humidity (`%`), `V3` Soil pH (`0–14`), `V4` Water Level (`cm`), `V5` Light Intensity (`lux`).
- When `BLYNK_AUTH_TOKEN` is empty in `.env`, AgroSathi runs cleanly in **DEMO MODE** (`source = "demo"`, `is_demo = true`) so it never pretends demo numbers are real hardware readings.
- Live tokens stay in server `.env` and are **never** sent to browsers.
