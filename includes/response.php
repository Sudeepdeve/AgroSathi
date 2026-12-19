<?php
declare(strict_types=1);

/**
 * AgroSathi Consistent JSON Response Helper
 */

function json_response(array $payload, int $statusCode = 200): never
{
    if (!headers_sent()) {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    }

    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_success(string $message = 'OK', mixed $data = null, int $statusCode = 200, array $meta = []): never
{
    $payload = [
        'success' => true,
        'message' => $message,
    ];

    if ($data !== null) {
        $payload['data'] = $data;
    }

    if (!empty($meta)) {
        $payload['meta'] = $meta;
    }

    json_response($payload, $statusCode);
}

function json_error(
    string $message,
    int $statusCode = 400,
    string $errorCode = 'BAD_REQUEST',
    array $errors = []
): never {
    $payload = [
        'success' => false,
        'message' => $message,
        'error_code' => $errorCode,
    ];

    if (!empty($errors)) {
        $payload['errors'] = $errors;
    }

    json_response($payload, $statusCode);
}
