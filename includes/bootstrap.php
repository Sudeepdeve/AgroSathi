<?php
declare(strict_types=1);

/**
 * AgroSathi Common API Bootstrap
 * Loaded at the top of every API endpoint.
 */

$APP_CONFIG = require_once dirname(__DIR__) . '/config/app.php';

// Never leak PHP warnings/notices into JSON output
ini_set('display_errors', $APP_CONFIG['debug'] ? '1' : '0');
ini_set('display_startup_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/validator.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/config/session.php';
require_once __DIR__ . '/csrf.php';
require_once __DIR__ . '/rate_limiter.php';
require_once __DIR__ . '/logger.php';
require_once __DIR__ . '/notifications.php';
require_once __DIR__ . '/auth.php';

// Safe global exception handler (never returns stack traces or credentials)
set_exception_handler(static function (Throwable $e) use ($APP_CONFIG): void {
    error_log('[AgroSathi Unhandled Exception] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    $details = $APP_CONFIG['debug'] ? ['exception' => $e->getMessage()] : [];
    json_error('An internal server error occurred.', 500, 'INTERNAL_SERVER_ERROR', $details);
});

// Apply baseline security headers
if (!headers_sent()) {
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');

    // Controlled CORS support for configured local/frontend origins
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && in_array($origin, $APP_CONFIG['cors_allowed_origins'], true)) {
        header("Access-Control-Allow-Origin: {$origin}");
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token, X-Device-Key, Authorization');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Vary: Origin');
    }
}

// Handle CORS preflight cleanly
if (get_request_method() === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Initialize hardened PHP session consistently across all API endpoints
if (!defined('AGROSATHI_SKIP_SESSION')) {
    agrosathi_start_session();
}

$pdo = get_db();
