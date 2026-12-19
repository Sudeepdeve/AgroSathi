<?php
declare(strict_types=1);

/**
 * GET /api/health.php
 * Public health check endpoint (never leaks credentials or tokens).
 */

define('AGROSATHI_SKIP_SESSION', true);
require_once dirname(__DIR__) . '/includes/bootstrap.php';

require_method(['GET']);

$stmt = $pdo->query('SELECT DATABASE() AS db_name, NOW() AS db_time, COUNT(*) AS table_count FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()');
$dbInfo = $stmt->fetch();

json_success('AgroSathi backend is operational.', [
    'app' => $APP_CONFIG['name'],
    'campaign' => $APP_CONFIG['campaign'],
    'tagline' => $APP_CONFIG['tagline'],
    'timezone' => $APP_CONFIG['timezone'],
    'server_time' => date('Y-m-d H:i:s'),
    'database_connected' => true,
    'database_time' => $dbInfo['db_time'] ?? null,
    'table_count' => (int)($dbInfo['table_count'] ?? 0),
    'php_version' => PHP_VERSION,
]);
