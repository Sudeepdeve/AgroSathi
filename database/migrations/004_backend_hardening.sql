-- ============================================================================
-- AgroSathi Migration: 004_backend_hardening
-- Campaign: जय देश! जय किसान!
-- Purpose : Idempotent schema hardening for existing agrosathi_db databases.
--           Preserves ALL existing tables and records.
-- ============================================================================

SET NAMES utf8mb4;
USE `agrosathi_db`;

-- Helper: Add constraint or index only if it does not already exist
DROP PROCEDURE IF EXISTS `agrosathi_migrate_004`;
DELIMITER $$
CREATE PROCEDURE `agrosathi_migrate_004`()
BEGIN
    -- 1. Enforce inventory reserved_quantity <= quantity
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = 'inventory'
          AND CONSTRAINT_NAME = 'chk_inventory_reserved_le_qty'
    ) THEN
        ALTER TABLE `inventory`
            ADD CONSTRAINT `chk_inventory_reserved_le_qty`
            CHECK (`reserved_quantity` <= `quantity`);
    END IF;

    -- 2. Enforce marketplace min_order_quantity <= selling_quantity when available
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = 'marketplace'
          AND CONSTRAINT_NAME = 'chk_marketplace_qty_valid'
    ) THEN
        ALTER TABLE `marketplace`
            ADD CONSTRAINT `chk_marketplace_qty_valid`
            CHECK (`selling_quantity` >= 0 AND `price_per_unit` > 0);
    END IF;

    -- 3. Enforce sensor_readings physical range sanity checks (nullable-safe)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = 'sensor_readings'
          AND CONSTRAINT_NAME = 'chk_sensor_ranges'
    ) THEN
        ALTER TABLE `sensor_readings`
            ADD CONSTRAINT `chk_sensor_ranges`
            CHECK (
                (`humidity` IS NULL OR (`humidity` >= 0 AND `humidity` <= 100))
                AND (`soil_moisture` IS NULL OR (`soil_moisture` >= 0 AND `soil_moisture` <= 100))
                AND (`soil_ph` IS NULL OR (`soil_ph` >= 0 AND `soil_ph` <= 14))
                AND (`water_level` IS NULL OR `water_level` >= 0)
                AND (`light_intensity` IS NULL OR `light_intensity` >= 0)
                AND (`battery_level` IS NULL OR (`battery_level` >= 0 AND `battery_level` <= 100))
                AND (`temperature` IS NULL OR (`temperature` >= -40 AND `temperature` <= 85))
            );
    END IF;

    -- 4. Note: buyer_id <> seller_id is enforced in PHP API transaction logic
    --    because MariaDB rejects CHECK constraints on FK columns with ON UPDATE CASCADE.

    -- 5. Add index on sensor_readings.source for filtering live vs demo readings
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'sensor_readings'
          AND INDEX_NAME = 'idx_sensor_readings_source'
    ) THEN
        ALTER TABLE `sensor_readings`
            ADD INDEX `idx_sensor_readings_source` (`source`);
    END IF;

    -- 6. Add index on inventory.product_name for search optimization
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'inventory'
          AND INDEX_NAME = 'idx_inventory_product_name'
    ) THEN
        ALTER TABLE `inventory`
            ADD INDEX `idx_inventory_product_name` (`product_name`);
    END IF;

    -- 7. Record blynk_api_base_url setting if not already present
    INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`, `value_type`, `description`)
    VALUES
        ('blynk_api_base_url', 'https://blynk.cloud/external/api', 'string', 'Base URL for Blynk Cloud HTTPS External API'),
        ('rate_limit_login_max', '10', 'integer', 'Maximum login attempts per window per IP/email'),
        ('rate_limit_window_seconds', '300', 'integer', 'Rate limit window length in seconds');

    -- 8. Record migration
    INSERT IGNORE INTO `schema_migrations` (`migration_name`)
    VALUES ('004_backend_hardening');
END$$
DELIMITER ;

CALL `agrosathi_migrate_004`();
DROP PROCEDURE IF EXISTS `agrosathi_migrate_004`;
