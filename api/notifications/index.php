<?php
declare(strict_types=1);

/**
 * GET  /api/notifications/index.php  -> Retrieve own notifications + unread count
 * POST /api/notifications/index.php  -> Admin creates a notification for any user (or broadcast)
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST']);
$user = require_auth($pdo);
$userId = (int)$user['user_id'];

if ($method === 'GET') {
    $pg = get_pagination_params();
    $unreadOnly = isset($_GET['unread_only']) && ($_GET['unread_only'] === '1' || $_GET['unread_only'] === 'true');
    $type = trim((string)($_GET['type'] ?? ''));

    $where = ['user_id = :uid'];
    $params = [':uid' => $userId];

    if ($unreadOnly) {
        $where[] = 'is_read = 0';
    }
    if ($type !== '' && in_array($type, ['system', 'order', 'inventory', 'marketplace', 'iot_alert', 'announcement'], true)) {
        $where[] = 'type = :type';
        $params[':type'] = $type;
    }

    $whereSql = implode(' AND ', $where);

    $unreadStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = :uid AND is_read = 0');
    $unreadStmt->execute([':uid' => $userId]);
    $unreadCount = (int)$unreadStmt->fetchColumn();

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM notifications WHERE {$whereSql}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT notification_id, type, title, message, related_entity_type, related_entity_id,
                is_read, read_at, created_at
         FROM notifications
         WHERE {$whereSql}
         ORDER BY created_at DESC, notification_id DESC
         LIMIT :limit OFFSET :offset"
    );
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();

    $meta = pagination_meta($total, $pg['page'], $pg['limit']);
    $meta['unread_count'] = $unreadCount;

    json_success('Notifications retrieved.', $stmt->fetchAll(), 200, $meta);
}

// POST: Create notification (admin only)
$admin = require_admin($pdo);
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$targetUserId = $v->positiveInt($input, 'user_id', 'Recipient user_id', true);
$type = $v->enum($input, 'type', 'Notification type', ['system', 'order', 'inventory', 'marketplace', 'iot_alert', 'announcement'], 'announcement', false) ?? 'announcement';
$title = $v->requiredString($input, 'title', 'Title', 2, 160);
$message = $v->requiredString($input, 'message', 'Message', 2, 2000);
$v->failIfInvalid();

$uChk = $pdo->prepare('SELECT 1 FROM users WHERE user_id = :uid LIMIT 1');
$uChk->execute([':uid' => $targetUserId]);
if (!$uChk->fetchColumn()) {
    json_error('Recipient user not found.', 404, 'USER_NOT_FOUND');
}

$nid = create_notification($pdo, (int)$targetUserId, $type, $title, $message);
log_audit($pdo, (int)$admin['user_id'], 'notification.sent', 'notification', $nid, ['recipient_id' => $targetUserId]);

json_success('Notification created.', ['notification_id' => $nid, 'user_id' => $targetUserId], 201);
