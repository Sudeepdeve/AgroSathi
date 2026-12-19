<?php
declare(strict_types=1);

/**
 * POST /api/auth/register.php
 * Public user registration (allows 'farmer' or 'buyer' only; NEVER allows self-registering as 'admin').
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['POST']);
$input = get_json_input();

// Rate limit registration attempts
enforce_rate_limit(
    $pdo,
    'auth_register',
    null,
    $APP_CONFIG['rate_limit']['register_max'],
    $APP_CONFIG['rate_limit']['window_seconds']
);

$v = new Validator();
$fullName = $v->requiredString($input, 'full_name', 'Full name', 2, 100);
$email = $v->email($input, 'email', true);
$phone = $v->phone($input, 'phone', false);
$password = $v->password($input, 'password', 8, 128);
$roleName = $v->enum($input, 'role', 'Role', ['farmer', 'buyer'], 'farmer', false) ?? 'farmer';

if (isset($input['password_confirmation']) && $input['password_confirmation'] !== $password) {
    $v->addError('password_confirmation', 'Password confirmation does not match.');
}
$v->failIfInvalid();

// Check duplicate email
$dupStmt = $pdo->prepare('SELECT user_id FROM users WHERE email = :email LIMIT 1');
$dupStmt->execute([':email' => $email]);
if ($dupStmt->fetch()) {
    json_error('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
}

// Resolve role_id
$roleStmt = $pdo->prepare('SELECT role_id FROM roles WHERE role_name = :role LIMIT 1');
$roleStmt->execute([':role' => $roleName]);
$roleId = $roleStmt->fetchColumn();
if (!$roleId) {
    json_error('Selected role is not available.', 400, 'INVALID_ROLE');
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

$pdo->beginTransaction();
try {
    $insertStmt = $pdo->prepare(
        'INSERT INTO users (role_id, full_name, email, phone, password_hash, status)
         VALUES (:role_id, :full_name, :email, :phone, :password_hash, "active")'
    );
    $insertStmt->execute([
        ':role_id' => (int)$roleId,
        ':full_name' => $fullName,
        ':email' => $email,
        ':phone' => $phone,
        ':password_hash' => $passwordHash,
    ]);

    $userId = (int)$pdo->lastInsertId();

    // Automatically initialize empty farmer profile for farmers
    if ($roleName === 'farmer') {
        $pdo->prepare('INSERT INTO farmers (user_id) VALUES (:uid)')->execute([':uid' => $userId]);
    }

    // Welcome notification
    create_notification(
        $pdo,
        $userId,
        'system',
        'Welcome to AgroSathi!',
        'Your AgroSathi account is ready. जय देश! जय किसान!',
        'user',
        $userId
    );

    log_audit($pdo, $userId, 'user.registered', 'user', $userId, ['role' => $roleName]);
    $pdo->commit();
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ((string)$e->getCode() === '23000') {
        json_error('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
    }
    throw $e;
}

// Regenerate session & authenticate the newly registered user
$oldSid = agrosathi_regenerate_session();
register_user_session($pdo, $userId, $oldSid);
$csrfToken = csrf_rotate_token();
$user = fetch_safe_user($pdo, $userId);

json_success('Registration successful.', [
    'user' => $user,
    'csrf_token' => $csrfToken,
], 201);
