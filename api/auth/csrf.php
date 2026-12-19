<?php
declare(strict_types=1);

/**
 * GET /api/auth/csrf.php
 * Issues or returns the current session's CSRF token for state-changing requests.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);

json_success('CSRF token issued.', [
    'csrf_token' => csrf_get_token(),
    'header_name' => 'X-CSRF-Token',
]);
