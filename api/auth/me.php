<?php
declare(strict_types=1);

/**
 * GET /api/auth/me.php
 * Returns the currently authenticated user, farmer profile summary, and CSRF token.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);
$user = require_auth($pdo);

$farmerStmt = $pdo->prepare('SELECT farmer_id, farm_name, province_id, district_id, municipality FROM farmers WHERE user_id = :uid LIMIT 1');
$farmerStmt->execute([':uid' => $user['user_id']]);
$farmer = $farmerStmt->fetch() ?: null;

$unreadStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = :uid AND is_read = 0');
$unreadStmt->execute([':uid' => $user['user_id']]);
$unreadCount = (int)$unreadStmt->fetchColumn();

json_success('Authenticated session is active.', [
    'user' => $user,
    'farmer_profile' => $farmer,
    'unread_notifications' => $unreadCount,
    'csrf_token' => csrf_get_token(),
]);
