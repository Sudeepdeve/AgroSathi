<?php
declare(strict_types=1);

/**
 * POST /api/auth/logout.php
 * Revokes session record in MySQL, clears PHP session data & cookie.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['POST']);
$input = get_json_input();

$user = current_user($pdo);
if ($user !== null) {
    csrf_verify_request($input);
    log_audit($pdo, (int)$user['user_id'], 'auth.logout', 'user', (int)$user['user_id']);
    revoke_current_user_session($pdo);
}

agrosathi_destroy_session();

json_success('Logout successful.');
