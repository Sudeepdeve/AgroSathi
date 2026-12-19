# AgroSathi Entity-Relationship (ER) Diagram

This Mermaid ER diagram shows how the core tables in `agrosathi_db` connect.

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o| FARMERS : has_profile
    USERS ||--o{ USER_SESSIONS : owns
    USERS ||--o{ INVENTORY : owns
    USERS ||--o{ MARKETPLACE : sells
    USERS ||--o{ ORDERS : places_as_buyer
    USERS ||--o{ ORDERS : receives_as_seller
    USERS ||--o{ IOT_DEVICES : owns
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : triggers
    USERS ||--o{ AGRICULTURE_ARTICLES : authors

    PROVINCES ||--o{ DISTRICTS : contains
    PROVINCES ||--o{ FARMERS : locates
    DISTRICTS ||--o{ FARMERS : locates

    PRODUCT_CATEGORIES ||--o{ INVENTORY : classifies
    UNITS ||--o{ INVENTORY : measures
    INVENTORY ||--o| MARKETPLACE : listed_as

    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ TRANSACTIONS : tracks_payment
    MARKETPLACE ||--o{ ORDER_ITEMS : ordered_from
    INVENTORY ||--o{ ORDER_ITEMS : reserves

    AGRICULTURE_CATEGORIES ||--o{ AGRICULTURE_ARTICLES : groups
    CROP_CATEGORIES ||--o{ CROPS : classifies
    CROPS ||--o{ CROP_SEASONS : grown_in
    SEASONS ||--o{ CROP_SEASONS : includes

    FARMERS ||--o{ IOT_DEVICES : manages
    IOT_DEVICES ||--o{ SENSOR_READINGS : records
    IOT_DEVICES ||--o{ DEVICE_ACTIVITY_LOGS : logs
```

## Cardinality Cheat Sheet (Class 12 Guide)
- `||--o{` = **One-to-Many** (e.g., One user owns zero or many inventory items).
- `||--o|` = **One-to-Zero-or-One** (e.g., One user has at most one farmer profile; one inventory item has at most one marketplace listing).
- `||--|{` = **One-to-One-or-More** (e.g., Every order contains at least one order item).
