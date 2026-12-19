<?php
declare(strict_types=1);

/**
 * POST/PUT/PATCH /api/notifications/read.php
 * Marks a single notification (?id=X or {"notification_id": X}) or ALL ({"mark_all": true}) as read.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['POST', 'PUT', 'PATCH']);
$user = require_auth($pdo);
$input = get_json_input();
csrf_verify_request($input);

$userId = (int)$user['user_id'];
$markAll = (bool)($input['mark_all'] ?? false);
$now = date('Y-m-d H:i:s');

if ($markAll) {
    $stmt = $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = :now WHERE user_id = :uid AND is_read = 0');
    $stmt->execute([':now' => $now, ':uid' => $userId]);
    $affected = $stmt->rowCount();
    json_success("Marked {$affected} notifications as read.", ['updated_count' => $affected, 'unread_count' => 0]);
}

$notificationId = get_int_param('id', $input) ?? get_int_param('notification_id', $input);
if ($notificationId === null) {
    json_error('Provide notification_id or set mark_all=true.', 400, 'MISSING_ID');
}

$chk = $pdo->prepare('SELECT notification_id, user_id FROM notifications WHERE notification_id = :id LIMIT 1');
$chk->execute([':id' => $notificationId]);
$notif = $chk->fetch();
if (!$notif) {
    json_error('Notification not found.', 404, 'NOT_FOUND');
}
assert_ownership_or_admin($user, (int)$notif['user_id'], 'notification');

$pdo->prepare('UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, :now) WHERE notification_id = :id')
    ->execute([':now' => $now, ':id' => $notificationId]);

$unreadStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = :uid AND is_read = 0');
$unreadStmt->execute([':uid' => $userId]);

json_success('Notification marked as read.', [
    'notification_id' => $notificationId,
    'is_read' => true,
    'unread_count' => (int)$unreadStmt->fetchColumn(),
]);
