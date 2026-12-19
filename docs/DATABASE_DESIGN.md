# AgroSathi Database Design (`agrosathi_db`)

**Campaign:** जय देश! जय किसान!
**Tagline:** किसानको साथी, प्रविधिको साथ।
**Character Set:** `utf8mb4`
**Collation:** `utf8mb4_unicode_ci` (supports English and Nepali Devanagari text)
**Storage Engine:** `InnoDB` (supports foreign keys and ACID transactions)

---

## Why Relational Normalization?

Instead of storing everything in one giant table (which causes duplicate data and update errors), AgroSathi splits data into **27 focused, connected tables**. Each table stores one clear concept and links to related tables using **Foreign Keys**.

---

## Core Modules & Tables

### 1. User Management & Security
| Table | Primary Key | Purpose |
|---|---|---|
| `roles` | `role_id` | Defines user roles: `farmer` (1), `buyer` (2), `admin` (3). |
| `users` | `user_id` | Stores accounts, unique `email`, bcrypt `password_hash`, `role_id`, and `status`. |
| `user_sessions` | `session_id` | Tracks active PHP sessions in MySQL so logout/suspension revokes access immediately. |
| `rate_limits` | `rate_limit_id` | Stores hashed IP+action counters to block brute-force login/registration spam. |

### 2. Farmer Profiles & Nepal Locations
| Table | Primary Key | Purpose |
|---|---|---|
| `provinces` | `province_id` | Nepal's 7 provinces (`NP-P1` to `NP-P7`). |
| `districts` | `district_id` | Nepal's 77 districts linked to `provinces`. |
| `farmers` | `farmer_id` | 1:1 extension of `users` (`UNIQUE user_id`) storing farm name, size, unit, address, GPS, and farming type. |

### 3. Inventory Management
| Table | Primary Key | Purpose |
|---|---|---|
| `product_categories` | `category_id` | Categories like Grains, Vegetables, Fruits, Pulses, Spices, Seeds. |
| `units` | `unit_id` | Measurement units (`kg`, `g`, `quintal`, `ton`, `L`, `mL`, `pcs`, `dozen`, `bundle`, `bag`, `box`). |
| `inventory` | `inventory_id` | Tracks each farmer's stock: `quantity`, `reserved_quantity`, unit, dates, and status (`in_stock`, `low_stock`, `out_of_stock`, `archived`). |

**Key Constraints:**
- `quantity >= 0`
- `reserved_quantity >= 0`
- `reserved_quantity <= quantity` (added in migration `004_backend_hardening`)

### 4. Marketplace
| Table | Primary Key | Purpose |
|---|---|---|
| `marketplace` | `listing_id` | Public product listings linked to a unique `inventory_id` and `seller_id`. Stores `price_per_unit`, `selling_quantity`, `min_order_quantity`, and `status`. |

**Why `UNIQUE (inventory_id)`?** It prevents a seller from accidentally listing the exact same stock twice and overselling it.

### 5. Orders & Payment Tracking
| Table | Primary Key | Purpose |
|---|---|---|
| `orders` | `order_id` | Order header: unique `order_number`, `buyer_id`, `seller_id`, `status`, `total_amount`, `delivery_address`. |
| `order_items` | `order_item_id` | Individual line items linked to `orders`, `marketplace`, and `inventory`. Snapshots product name, unit, and unit price at order time. |
| `transactions` | `transaction_id` | Offline payment tracking record (`cash_on_delivery`, etc.). **No real payment gateway is processed.** |

### 6. Agriculture Knowledge Base
| Table | Primary Key | Purpose |
|---|---|---|
| `agriculture_categories` | `category_id` | Bilingual (English/Nepali) article categories. |
| `agriculture_articles` | `article_id` | Articles with `FULLTEXT` search. Strictly separates `sample_info`/`farming_guide` from `official_announcement` (`is_verified_official = 1`). |
| `crop_categories` | `crop_category_id` | Crop groupings (Cereals, Vegetables, Fruits, Pulses, Spices, Cash Crops). |
| `crops` | `crop_id` | Optimal temperature, humidity, soil moisture, pH, and planting guides. |
| `seasons` | `season_id` | Nepal's 4 seasons (`Spring`, `Monsoon`, `Autumn`, `Winter`). |
| `crop_seasons` | `(crop_id, season_id)` | Many-to-many join linking crops to suitable seasons. |

### 7. IoT Monitoring (Blynk Ready)
| Table | Primary Key | Purpose |
|---|---|---|
| `iot_devices` | `device_id` | Registered devices linked to `users`/`farmers`. Stores bcrypt `api_key_hash`, `data_source` (`device_api`, `blynk`, `demo`), `blynk_token_env_key` (env variable name ONLY — never raw token!), and JSON `blynk_pin_map`. |
| `sensor_readings` | `reading_id` | Time-series readings for soil moisture, temperature, humidity, soil pH, water level, light intensity, rainfall, and battery level. Includes `CHECK` range validation. |
| `device_activity_logs` | `log_id` | Tracks device registration, updates, readings, and Blynk sync events/errors. |

### 8. Notifications, Admin & Audit
| Table | Primary Key | Purpose |
|---|---|---|
| `notifications` | `notification_id` | Per-user alerts (`order`, `iot_alert`, `marketplace`, `announcement`, `system`) with `is_read` and `read_at`. |
| `audit_logs` | `audit_id` | Records important actions (logins, CRUD, order changes, admin actions) with IP, user agent, and JSON details. |
| `system_settings` | `setting_key` | Key/value application configuration. |
| `schema_migrations` | `migration_id` | Tracks applied database migrations (`001` through `004`). |

---

## Inventory & Order Consistency Rules (Transactions)

When a buyer places an order, PHP runs a MySQL transaction with row locks (`SELECT ... FOR UPDATE`):

1. **Order Placed (`pending`)**:
   - `marketplace.selling_quantity` decreases by order qty.
   - `inventory.reserved_quantity` increases by order qty.
   - `inventory.quantity` stays the same (still in warehouse, just reserved!).
2. **Order Cancelled (`cancelled`)**:
   - `marketplace.selling_quantity` is restored (+qty).
   - `inventory.reserved_quantity` is released (-qty).
3. **Order Delivered (`delivered`)**:
   - `inventory.quantity` decreases by order qty (product handed over).
   - `inventory.reserved_quantity` decreases by order qty.
   - `inventory.status` recalculates automatically (`in_stock` / `low_stock` / `out_of_stock`).

This mathematically prevents **overselling** even if two buyers click "Buy" at the exact same moment!
