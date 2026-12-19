<?php
declare(strict_types=1);

/**
 * AgroSathi CSRF Protection
 * Protects state-changing endpoints (POST, PUT, PATCH, DELETE) for cookie-authenticated sessions.
 */

function csrf_get_token(): string
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        agrosathi_start_session();
    }

    if (empty($_SESSION['_csrf_token']) || !is_string($_SESSION['_csrf_token'])) {
        $_SESSION['_csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['_csrf_token'];
}

function csrf_rotate_token(): string
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        agrosathi_start_session();
    }

    $_SESSION['_csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['_csrf_token'];
}

function csrf_verify_request(array $input = []): void
{
    $method = get_request_method();
    if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
        return;
    }

    $sessionToken = $_SESSION['_csrf_token'] ?? '';
    if (!is_string($sessionToken) || $sessionToken === '') {
        json_error(
            'CSRF token missing in session. Fetch a fresh token from /api/auth/csrf.php.',
            403,
            'CSRF_TOKEN_MISSING'
        );
    }

    $provided = get_bearer_or_header('X-CSRF-Token')
        ?? ($input['csrf_token'] ?? null)
        ?? ($_POST['csrf_token'] ?? null);

    if (!is_string($provided) || $provided === '' || !hash_equals($sessionToken, $provided)) {
        json_error(
            'Invalid or missing CSRF token.',
            403,
            'CSRF_TOKEN_INVALID'
        );
    }
}
