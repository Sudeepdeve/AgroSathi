<?php
declare(strict_types=1);

/**
 * POST /api/auth/login.php
 * Authenticates user, regenerates session ID, records active session in MySQL,
 * and returns safe user profile (never password_hash) + CSRF token.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['POST']);
$input = get_json_input();

$v = new Validator();
$email = $v->email($input, 'email', true);
$password = (string)($input['password'] ?? '');
if ($password === '') {
    $v->addError('password', 'Password is required.');
}
$v->failIfInvalid();

// Rate limit login attempts per IP + email
enforce_rate_limit(
    $pdo,
    'auth_login',
    $email,
    $APP_CONFIG['rate_limit']['login_max'],
    $APP_CONFIG['rate_limit']['window_seconds']
);

$stmt = $pdo->prepare(
    'SELECT u.user_id, u.role_id, r.role_name, u.full_name, u.email, u.phone,
            u.password_hash, u.status
     FROM users u
     INNER JOIN roles r ON r.role_id = u.role_id
     WHERE u.email = :email
     LIMIT 1'
);
$stmt->execute([':email' => $email]);
$row = $stmt->fetch();

if (!$row || !password_verify($password, (string)$row['password_hash'])) {
    log_audit($pdo, $row ? (int)$row['user_id'] : null, 'auth.login_failed', 'user', $row ? (int)$row['user_id'] : null, ['email' => $email]);
    json_error('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
}

if ($row['status'] !== 'active') {
    log_audit($pdo, (int)$row['user_id'], 'auth.login_blocked', 'user', (int)$row['user_id'], ['status' => $row['status']]);
    json_error('Your account is not active. Please contact an administrator.', 403, 'ACCOUNT_INACTIVE');
}

$userId = (int)$row['user_id'];

// Upgrade hash automatically if PHP's default algorithm/cost changes
if (password_needs_rehash((string)$row['password_hash'], PASSWORD_DEFAULT)) {
    $newHash = password_hash($password, PASSWORD_DEFAULT);
    $pdo->prepare('UPDATE users SET password_hash = :hash WHERE user_id = :uid')
        ->execute([':hash' => $newHash, ':uid' => $userId]);
}

// Clear failed login rate limit bucket on success
clear_rate_limit($pdo, 'auth_login', $email);

// Prevent session fixation by regenerating ID and revoking previous SID row
$oldSid = agrosathi_regenerate_session();
register_user_session($pdo, $userId, $oldSid);
$csrfToken = csrf_rotate_token();

$pdo->prepare('UPDATE users SET last_login_at = :now WHERE user_id = :uid')
    ->execute([':now' => date('Y-m-d H:i:s'), ':uid' => $userId]);

log_audit($pdo, $userId, 'auth.login_success', 'user', $userId);

$user = fetch_safe_user($pdo, $userId);

json_success('Login successful.', [
    'user' => $user,
    'csrf_token' => $csrfToken,
]);
