<?php
declare(strict_types=1);

/**
 * GET        /api/admin/users.php  -> List/search/filter all users (never exposes password_hash!)
 * PUT/PATCH  /api/admin/users.php  -> Update user status or role
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'PUT', 'PATCH']);
$admin = require_admin($pdo);

if ($method === 'GET') {
    $pg = get_pagination_params();
    $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
    $role = trim((string)($_GET['role'] ?? ''));
    $status = trim((string)($_GET['status'] ?? ''));

    $where = ['1=1'];
    $params = [];

    if ($search !== '') {
        $where[] = '(u.full_name LIKE :search1 OR u.email LIKE :search2 OR u.phone LIKE :search3)';
        $like = '%' . $search . '%';
        $params[':search1'] = $like;
        $params[':search2'] = $like;
        $params[':search3'] = $like;
    }
    if ($role !== '' && in_array($role, ['farmer', 'buyer', 'admin'], true)) {
        $where[] = 'r.role_name = :role';
        $params[':role'] = $role;
    }
    if ($status !== '' && in_array($status, ['active', 'inactive', 'suspended'], true)) {
        $where[] = 'u.status = :status';
        $params[':status'] = $status;
    }

    $whereSql = implode(' AND ', $where);

    $countStmt = $pdo->prepare(
        "SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.role_id = u.role_id WHERE {$whereSql}"
    );
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT u.user_id, u.role_id, r.role_name, u.full_name, u.email, u.phone,
                u.status, u.email_verified_at, u.last_login_at, u.created_at, u.updated_at,
                f.farm_name, p.name AS province_name, d.name AS district_name
         FROM users u
         INNER JOIN roles r ON r.role_id = u.role_id
         LEFT JOIN farmers f ON f.user_id = u.user_id
         LEFT JOIN provinces p ON p.province_id = f.province_id
         LEFT JOIN districts d ON d.district_id = f.district_id
         WHERE {$whereSql}
         ORDER BY u.user_id DESC
         LIMIT :limit OFFSET :offset"
    );
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();

    json_success('Users retrieved.', $stmt->fetchAll(), 200, pagination_meta($total, $pg['page'], $pg['limit']));
}

// PUT / PATCH update user status or role
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$targetUserId = get_int_param('id', $input) ?? get_int_param('user_id', $input);
if ($targetUserId === null) {
    $v->addError('user_id', 'Valid user_id is required.');
}
$status = array_key_exists('status', $input)
    ? $v->enum($input, 'status', 'Status', ['active', 'inactive', 'suspended'], null, true)
    : null;
$roleName = array_key_exists('role', $input)
    ? $v->enum($input, 'role', 'Role', ['farmer', 'buyer', 'admin'], null, true)
    : null;
$v->failIfInvalid();

if ($status === null && $roleName === null) {
    json_error('Provide status or role to update.', 422, 'NOTHING_TO_UPDATE');
}

$targetUser = fetch_safe_user($pdo, $targetUserId);
if (!$targetUser) {
    json_error('User not found.', 404, 'USER_NOT_FOUND');
}

// Prevent admin from locking themselves out accidentally
if ((int)$admin['user_id'] === $targetUserId && (($status !== null && $status !== 'active') || ($roleName !== null && $roleName !== 'admin'))) {
    json_error('You cannot suspend or demote your own administrator account.', 422, 'SELF_MODIFICATION_BLOCKED');
}

if ($status !== null) {
    $pdo->prepare('UPDATE users SET status = :status WHERE user_id = :uid')
        ->execute([':status' => $status, ':uid' => $targetUserId]);

    // Revoke active sessions if user is suspended or deactivated
    if ($status !== 'active') {
        $pdo->prepare('UPDATE user_sessions SET revoked_at = :now WHERE user_id = :uid AND revoked_at IS NULL')
            ->execute([':now' => date('Y-m-d H:i:s'), ':uid' => $targetUserId]);
    }
}

if ($roleName !== null) {
    $roleStmt = $pdo->prepare('SELECT role_id FROM roles WHERE role_name = :role LIMIT 1');
    $roleStmt->execute([':role' => $roleName]);
    $newRoleId = $roleStmt->fetchColumn();
    if ($newRoleId) {
        $pdo->prepare('UPDATE users SET role_id = :rid WHERE user_id = :uid')
            ->execute([':rid' => (int)$newRoleId, ':uid' => $targetUserId]);
    }
}

log_audit($pdo, (int)$admin['user_id'], 'admin.user_updated', 'user', $targetUserId, [
    'status' => $status,
    'role' => $roleName,
]);

json_success('User updated.', fetch_safe_user($pdo, $targetUserId));
