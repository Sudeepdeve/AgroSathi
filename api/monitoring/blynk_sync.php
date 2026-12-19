<?php
declare(strict_types=1);

/**
 * POST /api/monitoring/blynk_sync.php
 * Fetches latest sensor readings from Blynk Cloud (server-side) and stores them in MySQL.
 * If no live Blynk Auth Token is configured in .env, operates transparently in DEMO MODE
 * (source = 'demo', is_demo = true) and never pretends demo readings are live sensor data.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_once dirname(__DIR__, 2) . '/includes/blynk_client.php';

require_method(['POST']);
$user = require_auth($pdo);
$input = get_json_input();
csrf_verify_request($input);

$deviceId = get_int_param('device_id', $input) ?? get_int_param('id', $input);
if ($deviceId === null) {
    json_error('Valid device_id is required.', 400, 'MISSING_DEVICE_ID');
}

$stmt = $pdo->prepare(
    'SELECT device_id, user_id, device_name, device_uid, data_source,
            blynk_token_env_key, blynk_pin_map, status
     FROM iot_devices WHERE device_id = :id LIMIT 1'
);
$stmt->execute([':id' => $deviceId]);
$device = $stmt->fetch();

if (!$device) {
    json_error('IoT device not found.', 404, 'NOT_FOUND');
}
assert_ownership_or_admin($user, (int)$device['user_id'], 'IoT device');

$forceDemo = (bool)($input['demo'] ?? false) || ($device['data_source'] === 'demo');
$pinMap = parse_json_column($device['blynk_pin_map']);

$client = new BlynkClient();
$result = $client->fetchDeviceReadings($device['blynk_token_env_key'], $pinMap, $forceDemo);

if (!$result['ok']) {
    log_device_activity($pdo, $deviceId, 'blynk.sync_failed', $result['message'], 'error', [
        'error_code' => $result['error_code'] ?? 'BLYNK_ERROR',
    ]);
    json_error($result['message'], 502, $result['error_code'] ?? 'BLYNK_SYNC_FAILED', [
        'errors' => $result['raw_errors'] ?? [],
    ]);
}

$metrics = $result['metrics'];
$source = $result['source'];
$recordedAt = $result['recorded_at'];

$ins = $pdo->prepare(
    'INSERT INTO sensor_readings (
        device_id, temperature, humidity, soil_moisture, soil_ph,
        water_level, light_intensity, source, recorded_at
     ) VALUES (
        :did, :temp, :hum, :soil_m, :soil_ph,
        :water, :light, :src, :rec
     )'
);
$ins->execute([
    ':did' => $deviceId,
    ':temp' => $metrics['temperature'] ?? null,
    ':hum' => $metrics['humidity'] ?? null,
    ':soil_m' => $metrics['soil_moisture'] ?? null,
    ':soil_ph' => $metrics['soil_ph'] ?? null,
    ':water' => $metrics['water_level'] ?? null,
    ':light' => $metrics['light_intensity'] ?? null,
    ':src' => $source,
    ':rec' => $recordedAt,
]);
$readingId = (int)$pdo->lastInsertId();

$pdo->prepare('UPDATE iot_devices SET last_seen_at = :now WHERE device_id = :did')
    ->execute([':now' => date('Y-m-d H:i:s'), ':did' => $deviceId]);

log_device_activity(
    $pdo,
    $deviceId,
    $result['is_demo'] ? 'blynk.demo_sync' : 'blynk.live_sync',
    $result['message'],
    'info'
);

json_success($result['message'], [
    'reading_id' => $readingId,
    'device_id' => $deviceId,
    'source' => $source,
    'is_demo' => (bool)$result['is_demo'],
    'pin_map' => $result['pin_map'],
    'metrics' => $metrics,
    'recorded_at' => $recordedAt,
], 201);
