<?php
declare(strict_types=1);

/**
 * AgroSathi Common Helper Utilities
 */

function get_request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function require_method(array $allowedMethods): string
{
    $method = get_request_method();
    $allowed = array_map('strtoupper', $allowedMethods);

    if (!in_array($method, $allowed, true)) {
        header('Allow: ' . implode(', ', $allowed));
        json_error(
            'HTTP method not allowed. Allowed: ' . implode(', ', $allowed),
            405,
            'METHOD_NOT_ALLOWED'
        );
    }

    return $method;
}

function get_json_input(): array
{
    static $cached = null;
    if (is_array($cached)) {
        return $cached;
    }

    $contentType = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    $raw = file_get_contents('php://input');

    if ($raw !== false && trim($raw) !== '' && (str_contains($contentType, 'application/json') || str_starts_with(ltrim($raw), '{') || str_starts_with(ltrim($raw), '['))) {
        $decoded = json_decode($raw, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
            json_error('Invalid JSON request body.', 400, 'INVALID_JSON');
        }
        $cached = $decoded;
        return $cached;
    }

    if (!empty($_POST)) {
        $cached = $_POST;
        return $cached;
    }

    $cached = [];
    return $cached;
}

function get_client_ip(): string
{
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

function get_user_agent(): string
{
    return mb_substr(trim((string)($_SERVER['HTTP_USER_AGENT'] ?? 'unknown')), 0, 255);
}

function get_pagination_params(int $defaultLimit = 20, int $maxLimit = 100): array
{
    $page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : $defaultLimit;

    if ($page < 1) {
        $page = 1;
    }
    if ($limit < 1) {
        $limit = $defaultLimit;
    }
    if ($limit > $maxLimit) {
        $limit = $maxLimit;
    }

    return [
        'page' => $page,
        'limit' => $limit,
        'offset' => ($page - 1) * $limit,
    ];
}

function pagination_meta(int $total, int $page, int $limit): array
{
    return [
        'total' => $total,
        'page' => $page,
        'limit' => $limit,
        'total_pages' => $limit > 0 ? (int)ceil($total / $limit) : 1,
    ];
}

function slugify(string $text): string
{
    $text = trim($text);
    $text = mb_strtolower($text, 'UTF-8');
    // Replace non-alphanumeric Unicode characters with hyphens
    $text = preg_replace('/[^\p{L}\p{N}]+/u', '-', $text) ?? '';
    $text = trim($text, '-');
    return $text !== '' ? mb_substr($text, 0, 180) : ('item-' . bin2hex(random_bytes(4)));
}

function generate_order_number(): string
{
    return 'AGS-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
}

function generate_device_uid(): string
{
    return 'AGD-' . strtoupper(bin2hex(random_bytes(6)));
}

function generate_device_api_key(): array
{
    $rawKey = 'ags_dev_' . bin2hex(random_bytes(24));
    $prefix = substr($rawKey, 0, 16);
    $hash = password_hash($rawKey, PASSWORD_DEFAULT);

    return [
        'plain' => $rawKey,
        'prefix' => $prefix,
        'hash' => $hash,
    ];
}

/**
 * Guidance helper for escaping plain strings when rendering HTML in future views.
 * Never double-encode inside JSON API responses.
 */
function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function get_int_param(string $key, array $input = []): ?int
{
    $val = $_GET[$key] ?? $input[$key] ?? null;
    if ($val === null || $val === '') {
        return null;
    }
    if (!is_numeric($val) || (int)$val <= 0) {
        return null;
    }
    return (int)$val;
}

function get_bearer_or_header(string $headerName): ?string
{
    $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $headerName));
    if (!empty($_SERVER[$serverKey])) {
        return trim((string)$_SERVER[$serverKey]);
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strcasecmp($k, $headerName) === 0) {
                return trim((string)$v);
            }
        }
    }
    return null;
}

function get_request_token_from_authorization(): ?string
{
    $auth = get_bearer_or_header('Authorization');
    if ($auth !== null && preg_match('/^Bearer\s+(.+)$/i', $auth, $m)) {
        return trim($m[1]);
    }
    return null;
}

function parse_json_column(?string $raw): ?array
{
    if ($raw === null || $raw === '') {
        return null;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}
