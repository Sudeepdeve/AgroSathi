<?php
declare(strict_types=1);

/**
 * GET /api/admin/dashboard.php
 * Admin-only system statistics summary.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);
require_admin($pdo);

$stats = [
    'users' => [
        'total' => (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
        'active' => (int)$pdo->query('SELECT COUNT(*) FROM users WHERE status = "active"')->fetchColumn(),
        'farmers' => (int)$pdo->query('SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.role_id = u.role_id WHERE r.role_name = "farmer"')->fetchColumn(),
        'buyers' => (int)$pdo->query('SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.role_id = u.role_id WHERE r.role_name = "buyer"')->fetchColumn(),
        'admins' => (int)$pdo->query('SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.role_id = u.role_id WHERE r.role_name = "admin"')->fetchColumn(),
    ],
    'inventory' => [
        'total_items' => (int)$pdo->query('SELECT COUNT(*) FROM inventory')->fetchColumn(),
        'low_stock' => (int)$pdo->query('SELECT COUNT(*) FROM inventory WHERE status = "low_stock"')->fetchColumn(),
        'out_of_stock' => (int)$pdo->query('SELECT COUNT(*) FROM inventory WHERE status = "out_of_stock"')->fetchColumn(),
    ],
    'marketplace' => [
        'total_listings' => (int)$pdo->query('SELECT COUNT(*) FROM marketplace')->fetchColumn(),
        'available' => (int)$pdo->query('SELECT COUNT(*) FROM marketplace WHERE status = "available"')->fetchColumn(),
        'sold' => (int)$pdo->query('SELECT COUNT(*) FROM marketplace WHERE status = "sold"')->fetchColumn(),
    ],
    'orders' => [
        'total' => (int)$pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn(),
        'pending' => (int)$pdo->query('SELECT COUNT(*) FROM orders WHERE status = "pending"')->fetchColumn(),
        'delivered' => (int)$pdo->query('SELECT COUNT(*) FROM orders WHERE status = "delivered"')->fetchColumn(),
        'cancelled' => (int)$pdo->query('SELECT COUNT(*) FROM orders WHERE status = "cancelled"')->fetchColumn(),
        'delivered_volume_npr' => (float)$pdo->query('SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status = "delivered"')->fetchColumn(),
    ],
    'agriculture' => [
        'categories' => (int)$pdo->query('SELECT COUNT(*) FROM agriculture_categories')->fetchColumn(),
        'articles_total' => (int)$pdo->query('SELECT COUNT(*) FROM agriculture_articles')->fetchColumn(),
        'verified_official' => (int)$pdo->query('SELECT COUNT(*) FROM agriculture_articles WHERE is_verified_official = 1')->fetchColumn(),
    ],
    'iot' => [
        'devices_total' => (int)$pdo->query('SELECT COUNT(*) FROM iot_devices')->fetchColumn(),
        'devices_active' => (int)$pdo->query('SELECT COUNT(*) FROM iot_devices WHERE status = "active"')->fetchColumn(),
        'readings_total' => (int)$pdo->query('SELECT COUNT(*) FROM sensor_readings')->fetchColumn(),
        'demo_readings' => (int)$pdo->query('SELECT COUNT(*) FROM sensor_readings WHERE source = "demo"')->fetchColumn(),
    ],
    'active_sessions' => 0,
];

$sessStmt = $pdo->prepare('SELECT COUNT(*) FROM user_sessions WHERE revoked_at IS NULL AND expires_at > :now');
$sessStmt->execute([':now' => date('Y-m-d H:i:s')]);
$stats['active_sessions'] = (int)$sessStmt->fetchColumn();

$stats['recent_logs'] = $pdo->query(
    'SELECT l.audit_id, l.user_id, u.full_name, l.action, l.entity_type, l.entity_id, l.ip_address, l.created_at
     FROM audit_logs l
     LEFT JOIN users u ON u.user_id = l.user_id
     ORDER BY l.audit_id DESC
     LIMIT 10'
)->fetchAll();

json_success('Admin dashboard statistics retrieved.', $stats);
