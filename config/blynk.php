<?php
declare(strict_types=1);

/**
 * AgroSathi Blynk IoT Server-Side Configuration
 * SECURITY: Auth tokens are loaded ONLY from server environment (.env)
 * and NEVER returned to clients or stored in frontend JS.
 */

require_once __DIR__ . '/env.php';

$token = trim((string)env('BLYNK_AUTH_TOKEN', ''));
$demoFlag = env('BLYNK_DEMO_MODE', true);

return [
    'base_url' => rtrim((string)env('BLYNK_API_BASE_URL', 'https://blynk.cloud/external/api'), '/'),
    'auth_token' => $token,
    // Automatically run in DEMO MODE whenever no real token is configured
    'demo_mode' => ($token === '') ? true : (bool)$demoFlag,
    'timeout_seconds' => max(2, min(20, (int)env('BLYNK_TIMEOUT_SECONDS', 8))),
    'pin_map' => [
        'soil_moisture'   => (string)env('BLYNK_PIN_SOIL_MOISTURE', 'V0'),
        'temperature'     => (string)env('BLYNK_PIN_TEMPERATURE', 'V1'),
        'humidity'        => (string)env('BLYNK_PIN_HUMIDITY', 'V2'),
        'soil_ph'         => (string)env('BLYNK_PIN_SOIL_PH', 'V3'),
        'water_level'     => (string)env('BLYNK_PIN_WATER_LEVEL', 'V4'),
        'light_intensity' => (string)env('BLYNK_PIN_LIGHT_INTENSITY', 'V5'),
    ],
    // Safe physical validation bounds for each sensor category
    'validation_ranges' => [
        'soil_moisture'   => ['min' => 0.0,   'max' => 100.0,    'unit' => '%'],
        'temperature'     => ['min' => -40.0, 'max' => 85.0,     'unit' => '°C'],
        'humidity'        => ['min' => 0.0,   'max' => 100.0,    'unit' => '%'],
        'soil_ph'         => ['min' => 0.0,   'max' => 14.0,     'unit' => 'pH'],
        'water_level'     => ['min' => 0.0,   'max' => 10000.0,  'unit' => 'cm'],
        'light_intensity' => ['min' => 0.0,   'max' => 200000.0, 'unit' => 'lux'],
        'rainfall_mm'     => ['min' => 0.0,   'max' => 2000.0,   'unit' => 'mm'],
        'battery_level'   => ['min' => 0.0,   'max' => 100.0,    'unit' => '%'],
    ],
];
