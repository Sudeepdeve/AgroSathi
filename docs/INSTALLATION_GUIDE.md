# AgroSathi Backend Installation Guide (XAMPP)

## Prerequisites
- Windows with **XAMPP** (PHP 8.1+ / 8.2+, Apache, MariaDB/MySQL)
- Project folder: `C:\xampp\htdocs\AgroSathi`

---

## Step 1: Start Apache & MySQL
Open **XAMPP Control Panel** and start:
1. **Apache** (port 80)
2. **MySQL** (port 3306)

## Step 2: Database Setup
### Option A — Fresh Database
Import `database/agrosathi_db.sql` via phpMyAdmin (`http://localhost/phpmyadmin`) or CLI:
```powershell
Get-Content "C:\xampp\htdocs\AgroSathi\database\agrosathi_db.sql" -Raw | C:\xampp\mysql\bin\mysql.exe -u root
```

### Option B — Upgrading an Existing `agrosathi_db`
Run the idempotent migration (preserves all existing records):
```powershell
Get-Content "C:\xampp\htdocs\AgroSathi\database\migrations\004_backend_hardening.sql" -Raw | C:\xampp\mysql\bin\mysql.exe -u root
```

## Step 3: Environment Configuration (`.env`)
Copy `.env.example` to `.env`:
```powershell
Copy-Item "C:\xampp\htdocs\AgroSathi\.env.example" "C:\xampp\htdocs\AgroSathi\.env"
```
Update values only if needed (default XAMPP works out of the box with `DB_USER=root` and empty `DB_PASS`).

### Optional: Live Blynk IoT Setup
1. Create a Blynk Cloud template with datastreams on Virtual Pins `V0`–`V5`.
2. Add your device Auth Token to `.env`:
   ```env
   BLYNK_AUTH_TOKEN=your_real_blynk_token
   BLYNK_DEMO_MODE=false
   ```
3. Never put `BLYNK_AUTH_TOKEN` inside frontend HTML or JavaScript!
4. Leaving `BLYNK_AUTH_TOKEN` empty keeps AgroSathi safely in **DEMO MODE**.

## Step 4: Verify Installation
Open or curl:
```
http://localhost/AgroSathi/api/health.php
```
Expected: HTTP `200` with `"database_connected": true` and matching `server_time` / `database_time`.

## Step 5: Run Automated Tests (CLI)
```powershell
C:\xampp\php\php.exe C:\xampp\htdocs\AgroSathi\tests\test_session_persistence.php
C:\xampp\php\php.exe C:\xampp\htdocs\AgroSathi\tests\run_all_tests.php
```

> **Tip:** If you run `run_all_tests.php` multiple times inside 5 minutes, clear the test rate limit rows first:
> `DELETE FROM agrosathi_db.rate_limits;`
