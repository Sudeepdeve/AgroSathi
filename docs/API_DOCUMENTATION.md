# AgroSathi REST API Documentation

**Base URL:** `http://localhost/AgroSathi/api`
**Data Format:** JSON (`Content-Type: application/json; charset=utf-8`)
**Authentication:** PHP Session Cookie (`AGROSATHISESSID`)
**CSRF Protection:** Required on authenticated `POST`, `PUT`, `PATCH`, `DELETE` requests via header:
`X-CSRF-Token: <token_from_login_register_me_or_csrf_endpoint>`

---

## Common HTTP Status Codes
| Code | Meaning |
|---|---|
| `200` | Request succeeded |
| `201` | Resource created |
| `400` | Bad request / missing ID / invalid JSON |
| `401` | Unauthorized (not logged in or invalid credentials) |
| `403` | Forbidden (wrong role, not owner, or invalid CSRF token) |
| `404` | Resource not found |
| `405` | HTTP method not allowed |
| `409` | Conflict (duplicate email/listing or record linked to orders) |
| `422` | Validation error or business rule violation |
| `429` | Too many requests (rate limit hit) |
| `500` | Internal server error (details logged server-side) |

---

## 1. Health Check

### `GET /health.php`
- **Auth:** Public
- **Response (`200`):**
```json
{
  "success": true,
  "message": "AgroSathi backend is operational.",
  "data": {
    "app": "AgroSathi",
    "campaign": "जय देश! जय किसान!",
    "tagline": "किसानको साथी, प्रविधिको साथ।",
    "timezone": "Asia/Kathmandu",
    "server_time": "2026-12-19 10:42:00",
    "database_connected": true,
    "database_time": "2026-12-19 10:42:00",
    "table_count": 27,
    "php_version": "8.2.37"
  }
}
```

---

## 2. Authentication (`/auth/*`)

### `GET /auth/csrf.php`
- **Auth:** Public (starts session cookie if absent)
- **Response (`200`):** `{ "success": true, "data": { "csrf_token": "...", "header_name": "X-CSRF-Token" } }`

### `POST /auth/register.php`
- **Auth:** Public (rate limited)
- **Parameters:** `full_name`, `email`, `password` (min 8, letters+digits), optional `password_confirmation`, optional `phone`, optional `role` (`farmer` | `buyer`, default `farmer`). Self-registering as `admin` is blocked (`422`).
- **Example Request:**
```json
{
  "full_name": "Ram Bahadur",
  "email": "ram@example.com",
  "phone": "9801112233",
  "password": "StrongPassword1",
  "role": "farmer"
}
```
- **Response (`201`):** Returns safe `user` object (never `password_hash`) and `csrf_token`. Sets `AGROSATHISESSID` cookie.
- **Errors:** `409 EMAIL_EXISTS`, `422 VALIDATION_ERROR`, `429 RATE_LIMIT_EXCEEDED`.

### `POST /auth/login.php`
- **Auth:** Public (rate limited)
- **Parameters:** `email`, `password`
- **Response (`200`):** Regenerates session ID, stores session in `user_sessions`, returns `user` + fresh `csrf_token`.
- **Errors:** `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE`, `429 RATE_LIMIT_EXCEEDED`.

### `GET /auth/me.php`
- **Auth:** Required
- **Response (`200`):** Returns `user`, `farmer_profile`, `unread_notifications`, and `csrf_token`.
- **Errors:** `401 UNAUTHORIZED`.

### `POST /auth/logout.php`
- **Auth:** Required (with `X-CSRF-Token` if authenticated)
- **Response (`200`):** Revokes MySQL session row, clears PHP session & cookie.

---

## 3. Users & Farmer Profiles (`/users/*`)

### `GET /users/locations.php`
- **Auth:** Public
- **Query Params:** optional `province_id`
- **Response (`200`):** Nepal's 7 `provinces` and 77 `districts` (filtered if `province_id` provided).

### `GET /users/profile.php`
- **Auth:** Required
- **Response (`200`):** Own `user` and `farmer_profile`.

### `POST | PUT | PATCH /users/profile.php`
- **Auth:** Required + CSRF
- **Parameters (all optional on update):** `full_name`, `phone`, `farm_name`, `farm_size`, `farm_size_unit` (`ropani|bigha|kattha|hectare|acre|sqm`), `province_id`, `district_id`, `municipality`, `ward_no`, `address_line`, `latitude`, `longitude`, `farming_type` (`organic|conventional|mixed|hydroponic`), `years_experience`, `bio`.
- **Errors:** `422 LOCATION_MISMATCH`, `422 INVALID_PROVINCE`, `422 INVALID_DISTRICT`.

---

## 4. Inventory (`/inventory/*`)

### `GET /inventory/meta.php`
- **Auth:** Public
- **Response (`200`):** `categories` (`product_categories`) and `units`.

### `GET /inventory/index.php`
- **Auth:** Required
- **Query Params:** `search` (or `q`), `status` (`in_stock|low_stock|out_of_stock|archived`), `category_id`, `category`, `page`, `limit`.
- **Response (`200`):** Paginated list of the user's own inventory items including `available_quantity` and linked `listing_id`.

### `POST /inventory/index.php`
- **Auth:** Required + CSRF
- **Example Request:**
```json
{
  "product_name": "Organic Tomato",
  "category_id": 2,
  "unit_id": 1,
  "quantity": 100,
  "description": "Fresh tunnel harvest"
}
```
- **Response (`201`):** Created inventory item with auto-computed `status`.

### `GET | PUT | PATCH | DELETE /inventory/detail.php?id={inventory_id}`
- **Auth:** Required (Owner or Admin only; CSRF on `PUT/PATCH/DELETE`)
- **Rules:** Cannot reduce `quantity` below `reserved_quantity` or active `selling_quantity`. Cannot delete inventory referenced by orders (`409 INVENTORY_HAS_ORDERS`).

---

## 5. Marketplace (`/marketplace/*`)

### `GET /marketplace/index.php`
- **Auth:** Public
- **Query Params:** `search` (`q`), `category_id`, `province_id`, `district_id`, `min_price`, `max_price`, `status` (`available|sold|inactive|all`), `sort` (`newest|price_asc|price_desc|qty_desc`), `page`, `limit`.
- **Response (`200`):** Paginated public listings.

### `POST /marketplace/index.php`
- **Auth:** Required + CSRF
- **Parameters:** `inventory_id` (must belong to user), `price_per_unit`, `selling_quantity` (≤ available inventory), optional `title`, `min_order_quantity`, `location_note`, `available_from`, `available_until`, `status` (`available|inactive`).
- **Errors:** `403 FORBIDDEN`, `409 LISTING_EXISTS`, `422 EXCEEDS_AVAILABLE_INVENTORY`.

### `GET /marketplace/my_listings.php`
- **Auth:** Required
- **Response (`200`):** Seller's own listings with inventory summary.

### `GET | PUT | PATCH | DELETE /marketplace/detail.php?id={listing_id}`
- **Auth:** `GET` is public (hides seller phone/raw stock for non-owners); `PUT/PATCH/DELETE` require Owner or Admin + CSRF.
- **Errors:** `409 LISTING_HAS_ORDERS` when deleting a listing referenced by orders.

---

## 6. Orders (`/orders/*`)

> **Important:** AgroSathi does **not** process real online payments. `transactions` rows are created purely for offline order/payment status tracking.

### `GET /orders/index.php`
- **Auth:** Required
- **Query Params:** `view` (`buyer|seller|all`), `status`, `page`, `limit`.

### `POST /orders/index.php`
- **Auth:** Required + CSRF
- **Example Request:**
```json
{
  "items": [{ "listing_id": 1, "quantity": 10 }],
  "delivery_address": "New Baneshwor, Kathmandu",
  "delivery_phone": "9801234567",
  "payment_method": "cash_on_delivery"
}
```
*(Shorthand `{ "listing_id": 1, "quantity": 10, "delivery_address": "..." }` is also supported.)*
- **Rules:** Runs in a DB transaction with `SELECT ... FOR UPDATE`. Rejects self-orders (`422`), multiple sellers in one order (`422`), below-min quantity (`422`), and overselling (`422`).
- **Response (`201`):** Order with `items[]` and `payment_note`.

### `GET /orders/detail.php?id={order_id}`
- **Auth:** Buyer, Seller, or Admin only (`403` for others).

### `PUT | PATCH | POST /orders/status.php`
- **Auth:** Required + CSRF
- **Parameters:** `order_id`, `status` (`confirmed|processing|shipped|delivered|cancelled`), optional `cancelled_reason`.
- **State Machine:**
  - `pending` → `confirmed`, `cancelled`
  - `confirmed` → `processing`, `cancelled`
  - `processing` → `shipped`, `cancelled`
  - `shipped` → `delivered`
- **Role Rules:** Buyers may only cancel their own `pending` orders. Sellers/Admins advance fulfillment statuses.

---

## 7. Agriculture Information (`/agriculture/*`)

### `GET /agriculture/categories.php`
- **Auth:** Public (`POST/PUT/DELETE` require Admin + CSRF).

### `GET /agriculture/articles.php`
- **Auth:** Public (`POST` requires Admin + CSRF).
- **Query Params:** `search`, `category_id`, `content_type` (`sample_info|farming_guide|official_announcement`), `verified_only=1`, `page`, `limit`.
- Every article returns `verification_label`:
  - `SAMPLE INFORMATION`
  - `SAMPLE FARMING GUIDE`
  - `VERIFIED OFFICIAL ANNOUNCEMENT` (requires `is_verified_official = 1` + `content_type = 'official_announcement'` + official `source_name`).

### `GET | PUT | PATCH | DELETE /agriculture/article.php?id={article_id}`
- **Auth:** `GET` public for published articles; mutations require Admin + CSRF.

### `GET /agriculture/crops.php`
- **Auth:** Public crop encyclopedia with optimal temp, humidity, soil moisture, pH, and growing seasons.

---

## 8. IoT Monitoring & Blynk (`/monitoring/*`)

### `GET /monitoring/blynk_status.php`
- **Auth:** Required
- **Response (`200`):** Safe status (`configured`, `demo_mode`, `pin_map`, `validation_ranges`, `token_exposed: false`). Never exposes tokens!

### `GET | POST /monitoring/devices.php`
- **Auth:** Required (+ CSRF on `POST`)
- `POST` registers a device and returns its plain `device_api_key` **once** (stored hashed in DB).

### `GET | PUT | PATCH | DELETE /monitoring/device.php?id={device_id}`
- **Auth:** Owner or Admin only (+ CSRF on mutations).

### `GET /monitoring/readings.php?device_id={device_id}`
- **Auth:** Owner or Admin only
- **Query Params:** `source` (`device_api|blynk|demo|manual`), `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`), `page`, `limit`.
- Returns readings history + `meta.summary` averages.

### `POST /monitoring/readings.php`
- **Auth:** Either hardware header `X-Device-Key: ags_dev_...` **OR** authenticated session + CSRF.
- **Metrics:** `soil_moisture` (`0–100%`), `temperature` (`-40–85°C`), `humidity` (`0–100%`), `soil_ph` (`0–14`), `water_level` (`≥0 cm`), `light_intensity` (`≥0 lux`), optional `rainfall_mm`, `battery_level`.
- Automatically sends `iot_alert` notifications when soil moisture `< 25%` or soil pH is `< 5.0` or `> 8.0`.

### `POST /monitoring/blynk_sync.php`
- **Auth:** Owner or Admin + CSRF
- **Body:** `{ "device_id": 1, "demo": false }`
- Pulls live readings from Blynk Cloud when `BLYNK_AUTH_TOKEN` is configured in server `.env`; otherwise operates transparently in **DEMO MODE** (`source: "demo"`, `is_demo: true`).

---

## 9. Notifications (`/notifications/*`)

### `GET /notifications/index.php`
- **Auth:** Required
- **Query Params:** `unread_only=1`, `type`, `page`, `limit`. Returns `meta.unread_count`.

### `POST /notifications/index.php`
- **Auth:** Admin + CSRF (send notification to `user_id`).

### `POST | PUT | PATCH /notifications/read.php`
- **Auth:** Required + CSRF
- **Body:** `{ "notification_id": 5 }` **OR** `{ "mark_all": true }`.

---

## 10. Administration (`/admin/*`)
*All endpoints require `role = 'admin'` (`403 FORBIDDEN` for non-admins).*

- `GET /admin/dashboard.php` — System-wide counts (users, inventory, marketplace, orders, articles, IoT, active sessions, recent logs).
- `GET /admin/users.php` — Search/filter users (never returns `password_hash`).
- `PUT | PATCH /admin/users.php` — Update user `status` (`active|inactive|suspended` — revokes sessions on suspend) or `role`.
- `GET | POST | PUT | PATCH | DELETE /admin/articles.php` — Manage all articles including drafts and official announcements.
- `GET | PUT | PATCH | DELETE /admin/marketplace.php` — Moderate listings (notifies seller on status changes).
- `GET /admin/logs.php` — View `audit_logs` (default) or `device_activity_logs` (`?type=device`).
