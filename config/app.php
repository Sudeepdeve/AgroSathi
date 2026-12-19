<?php
declare(strict_types=1);

/**
 * AgroSathi Application Configuration
 */

require_once __DIR__ . '/env.php';

$timezone = (string)env('APP_TIMEZONE', 'Asia/Kathmandu');
if (!@date_default_timezone_set($timezone)) {
    date_default_timezone_set('Asia/Kathmandu');
    $timezone = 'Asia/Kathmandu';
}

return [
    'name' => (string)env('APP_NAME', 'AgroSathi'),
    'campaign' => (string)env('APP_CAMPAIGN', 'जय देश! जय किसान!'),
    'tagline' => (string)env('APP_TAGLINE', 'किसानको साथी, प्रविधिको साथ।'),
    'env' => (string)env('APP_ENV', 'development'),
    'debug' => (bool)env('APP_DEBUG', false),
    'timezone' => $timezone,
    'url' => (string)env('APP_URL', 'http://localhost/AgroSathi'),
    'currency' => 'NPR',
    'low_stock_threshold' => 10.0,
    'max_iot_batch_size' => 100,
    'rate_limit' => [
        'login_max' => (int)env('RATE_LIMIT_LOGIN_MAX', 10),
        'register_max' => (int)env('RATE_LIMIT_REGISTER_MAX', 10),
        'api_max' => (int)env('RATE_LIMIT_API_MAX', 120),
        'window_seconds' => (int)env('RATE_LIMIT_WINDOW_SECONDS', 300),
    ],
    'cors_allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string)env('CORS_ALLOWED_ORIGINS', 'http://localhost,http://127.0.0.1'))
    ))),
];
