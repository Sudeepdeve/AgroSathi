<?php
declare(strict_types=1);

/**
 * GET /api/admin/logs.php
 * Admin-only view of audit_logs (default) or device_activity_logs (?type=device).
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);
require_admin($pdo);

$pg = get_pagination_params(50, 200);
$type = strtolower(trim((string)($_GET['type'] ?? 'audit')));

if ($type === 'device') {
    $deviceId = isset($_GET['device_id']) && is_numeric($_GET['device_id']) ? (int)$_GET['device_id'] : null;
    $where = ['1=1'];
    $params = [];
    if ($deviceId !== null && $deviceId > 0) {
        $where[] = 'dl.device_id = :did';
        $params[':did'] = $deviceId;
    }
    $whereSql = implode(' AND ', $where);

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM device_activity_logs dl WHERE {$whereSql}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT dl.*, d.device_name, d.device_uid
         FROM device_activity_logs dl
         INNER JOIN iot_devices d ON d.device_id = dl.device_id
         WHERE {$whereSql}
         ORDER BY dl.log_id DESC
         LIMIT :limit OFFSET :offset"
    );
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['metadata'] = parse_json_column($r['metadata']);
    }

    json_success('Device activity logs retrieved.', $rows, 200, pagination_meta($total, $pg['page'], $pg['limit']));
}

// Audit logs
$action = trim((string)($_GET['action'] ?? ''));
$userId = isset($_GET['user_id']) && is_numeric($_GET['user_id']) ? (int)$_GET['user_id'] : null;

$where = ['1=1'];
$params = [];
if ($action !== '') {
    $where[] = 'l.action LIKE :action';
    $params[':action'] = '%' . $action . '%';
}
if ($userId !== null && $userId > 0) {
    $where[] = 'l.user_id = :uid';
    $params[':uid'] = $userId;
}
$whereSql = implode(' AND ', $where);

$countStmt = $pdo->prepare("SELECT COUNT(*) FROM audit_logs l WHERE {$whereSql}");
$countStmt->execute($params);
$total = (int)$countStmt->fetchColumn();

$stmt = $pdo->prepare(
    "SELECT l.audit_id, l.user_id, u.full_name, u.email, l.action, l.entity_type, l.entity_id,
            l.ip_address, l.user_agent, l.details, l.created_at
     FROM audit_logs l
     LEFT JOIN users u ON u.user_id = l.user_id
     WHERE {$whereSql}
     ORDER BY l.audit_id DESC
     LIMIT :limit OFFSET :offset"
);
foreach ($params as $k => $v) {
    $stmt->bindValue($k, $v);
}
$stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
$stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
$stmt->execute();
$rows = $stmt->fetchAll();
foreach ($rows as &$r) {
    $r['details'] = parse_json_column($r['details']);
}

json_success('Audit logs retrieved.', $rows, 200, pagination_meta($total, $pg['page'], $pg['limit']));
