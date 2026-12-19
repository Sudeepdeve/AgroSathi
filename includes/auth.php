<?php
declare(strict_types=1);

/**
 * AgroSathi Authentication, Session Tracking & Authorization Helper
 */

function register_user_session(PDO $pdo, int $userId, string $oldSessionId = ''): string
{
    $sessionId = session_id();
    $lifetime = agrosathi_session_lifetime();
    $now = date('Y-m-d H:i:s');
    $expiresAt = date('Y-m-d H:i:s', time() + $lifetime);

    // Revoke previous session ID record if regenerated
    if ($oldSessionId !== '' && $oldSessionId !== $sessionId) {
        $pdo->prepare('UPDATE user_sessions SET revoked_at = :now WHERE session_id = :sid AND revoked_at IS NULL')
            ->execute([':now' => $now, ':sid' => $oldSessionId]);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO user_sessions (session_id, user_id, ip_address, user_agent, last_activity_at, expires_at, revoked_at)
         VALUES (:sid, :uid, :ip, :ua, :last, :exp, NULL)
         ON DUPLICATE KEY UPDATE
            user_id = VALUES(user_id),
            ip_address = VALUES(ip_address),
            user_agent = VALUES(user_agent),
            last_activity_at = VALUES(last_activity_at),
            expires_at = VALUES(expires_at),
            revoked_at = NULL'
    );
    $stmt->execute([
        ':sid' => $sessionId,
        ':uid' => $userId,
        ':ip' => get_client_ip(),
        ':ua' => get_user_agent(),
        ':last' => $now,
        ':exp' => $expiresAt,
    ]);

    $_SESSION['user_id'] = $userId;
    $_SESSION['authenticated_at'] = time();

    return $sessionId;
}

function revoke_current_user_session(PDO $pdo): void
{
    $sid = session_id();
    if ($sid !== '') {
        $now = date('Y-m-d H:i:s');
        $pdo->prepare('UPDATE user_sessions SET revoked_at = :now WHERE session_id = :sid AND revoked_at IS NULL')
            ->execute([':now' => $now, ':sid' => $sid]);
    }
}

function fetch_safe_user(PDO $pdo, int $userId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT u.user_id, u.role_id, r.role_name, u.full_name, u.email, u.phone,
                u.status, u.email_verified_at, u.last_login_at, u.created_at, u.updated_at
         FROM users u
         INNER JOIN roles r ON r.role_id = u.role_id
         WHERE u.user_id = :uid
         LIMIT 1'
    );
    $stmt->execute([':uid' => $userId]);
    $user = $stmt->fetch();

    return $user ?: null;
}

function current_user(PDO $pdo): ?array
{
    static $resolved = false;
    static $cachedUser = null;

    if ($resolved) {
        return $cachedUser;
    }
    $resolved = true;

    $userId = isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : 0;
    $sessionId = session_id();

    if ($userId <= 0 || $sessionId === '') {
        return null;
    }

    // Validate active, non-revoked, non-expired session in MySQL
    $now = date('Y-m-d H:i:s');
    $stmt = $pdo->prepare(
        'SELECT session_id, user_id, expires_at, revoked_at
         FROM user_sessions
         WHERE session_id = :sid AND user_id = :uid
         LIMIT 1'
    );
    $stmt->execute([':sid' => $sessionId, ':uid' => $userId]);
    $sessionRow = $stmt->fetch();

    if (!$sessionRow || $sessionRow['revoked_at'] !== null || $sessionRow['expires_at'] <= $now) {
        agrosathi_destroy_session();
        return null;
    }

    $user = fetch_safe_user($pdo, $userId);
    if (!$user || $user['status'] !== 'active') {
        revoke_current_user_session($pdo);
        agrosathi_destroy_session();
        return null;
    }

    // Slide expiry window forward
    $newExpiry = date('Y-m-d H:i:s', time() + agrosathi_session_lifetime());
    $pdo->prepare('UPDATE user_sessions SET last_activity_at = :now, expires_at = :exp WHERE session_id = :sid')
        ->execute([':now' => $now, ':exp' => $newExpiry, ':sid' => $sessionId]);

    $user['user_id'] = (int)$user['user_id'];
    $user['role_id'] = (int)$user['role_id'];
    $_SESSION['role_name'] = $user['role_name'];

    $cachedUser = $user;
    return $cachedUser;
}

function require_auth(PDO $pdo): array
{
    $user = current_user($pdo);
    if ($user === null) {
        json_error('Authentication required. Please log in.', 401, 'UNAUTHORIZED');
    }
    return $user;
}

function require_role(PDO $pdo, array $allowedRoles): array
{
    $user = require_auth($pdo);
    if (!in_array($user['role_name'], $allowedRoles, true)) {
        json_error(
            'Access denied. Insufficient permissions.',
            403,
            'FORBIDDEN'
        );
    }
    return $user;
}

function require_admin(PDO $pdo): array
{
    return require_role($pdo, ['admin']);
}

function is_admin(array $user): bool
{
    return ($user['role_name'] ?? '') === 'admin';
}

function assert_ownership_or_admin(array $user, int $ownerUserId, string $resourceName = 'resource'): void
{
    if ((int)$user['user_id'] !== $ownerUserId && !is_admin($user)) {
        json_error("You do not have permission to access this {$resourceName}.", 403, 'FORBIDDEN');
    }
}

function authenticate_device_api_key(PDO $pdo): ?array
{
    $apiKey = get_bearer_or_header('X-Device-Key') ?? get_request_token_from_authorization();
    if ($apiKey === null || !str_starts_with($apiKey, 'ags_dev_') || strlen($apiKey) < 20) {
        return null;
    }

    $prefix = substr($apiKey, 0, 16);
    $stmt = $pdo->prepare(
        'SELECT device_id, user_id, farmer_id, device_uid, device_name, device_type,
                data_source, blynk_pin_map, api_key_hash, status
         FROM iot_devices
         WHERE api_key_prefix = :prefix AND status IN ("active", "offline", "maintenance")
         LIMIT 5'
    );
    $stmt->execute([':prefix' => $prefix]);
    $candidates = $stmt->fetchAll();

    foreach ($candidates as $device) {
        if (password_verify($apiKey, (string)$device['api_key_hash'])) {
            unset($device['api_key_hash']);
            return $device;
        }
    }

    return null;
}

function compute_inventory_status(float $quantity, float $threshold = 10.0): string
{
    if ($quantity <= 0.0) {
        return 'out_of_stock';
    }
    if ($quantity <= $threshold) {
        return 'low_stock';
    }
    return 'in_stock';
}
