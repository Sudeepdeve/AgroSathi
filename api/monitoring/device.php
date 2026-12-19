<?php
declare(strict_types=1);

/**
 * GET        /api/monitoring/device.php?id=X -> View own device + latest reading
 * PUT/PATCH  /api/monitoring/device.php?id=X -> Update own device
 * DELETE     /api/monitoring/device.php?id=X -> Delete own device
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'PUT', 'PATCH', 'DELETE']);
$user = require_auth($pdo);
$input = in_array($method, ['PUT', 'PATCH', 'DELETE'], true) ? get_json_input() : [];
$deviceId = get_int_param('id', $input) ?? get_int_param('device_id', $input);

if ($deviceId === null) {
    json_error('Valid device id parameter is required.', 400, 'MISSING_ID');
}

$stmt = $pdo->prepare(
    'SELECT device_id, user_id, farmer_id, device_uid, device_name, device_type,
            firmware_version, data_source, blynk_template_id, blynk_token_env_key,
            blynk_pin_map, location_label, api_key_prefix, status, last_seen_at,
            created_at, updated_at
     FROM iot_devices WHERE device_id = :id LIMIT 1'
);
$stmt->execute([':id' => $deviceId]);
$device = $stmt->fetch();

if (!$device) {
    json_error('IoT device not found.', 404, 'NOT_FOUND');
}

assert_ownership_or_admin($user, (int)$device['user_id'], 'IoT device');
$device['blynk_pin_map'] = parse_json_column($device['blynk_pin_map']);

if ($method === 'GET') {
    $latestStmt = $pdo->prepare(
        'SELECT * FROM sensor_readings WHERE device_id = :id ORDER BY recorded_at DESC, reading_id DESC LIMIT 1'
    );
    $latestStmt->execute([':id' => $deviceId]);
    $latest = $latestStmt->fetch() ?: null;
    if ($latest) {
        $latest['extra_metrics'] = parse_json_column($latest['extra_metrics']);
    }
    $device['latest_reading'] = $latest;

    json_success('IoT device retrieved.', $device);
}

csrf_verify_request($input);

if ($method === 'DELETE') {
    $pdo->prepare('DELETE FROM iot_devices WHERE device_id = :id')->execute([':id' => $deviceId]);
    log_audit($pdo, (int)$user['user_id'], 'iot_device.deleted', 'iot_device', $deviceId, ['device_uid' => $device['device_uid']]);
    json_success('IoT device deleted.');
}

// PUT / PATCH update
$v = new Validator();
$deviceName = array_key_exists('device_name', $input)
    ? $v->requiredString($input, 'device_name', 'Device name', 2, 120)
    : (string)$device['device_name'];
$locationLabel = array_key_exists('location_label', $input)
    ? $v->optionalString($input, 'location_label', 'Location label', 150)
    : $device['location_label'];
$dataSource = array_key_exists('data_source', $input)
    ? $v->enum($input, 'data_source', 'Data source', ['device_api', 'blynk', 'demo'], null, true)
    : (string)$device['data_source'];
$status = array_key_exists('status', $input)
    ? $v->enum($input, 'status', 'Status', ['active', 'inactive', 'maintenance', 'offline'], null, true)
    : (string)$device['status'];
$firmwareVersion = array_key_exists('firmware_version', $input)
    ? $v->optionalString($input, 'firmware_version', 'Firmware version', 40)
    : $device['firmware_version'];
$blynkTemplateId = array_key_exists('blynk_template_id', $input)
    ? $v->optionalString($input, 'blynk_template_id', 'Blynk template ID', 80)
    : $device['blynk_template_id'];
$blynkTokenEnvKey = array_key_exists('blynk_token_env_key', $input)
    ? $v->optionalString($input, 'blynk_token_env_key', 'Blynk token env key', 100)
    : $device['blynk_token_env_key'];

if ($blynkTokenEnvKey !== null && !preg_match('/^[A-Z0-9_]+$/', $blynkTokenEnvKey)) {
    $v->addError('blynk_token_env_key', 'Must be an uppercase environment variable key name.');
}
$v->failIfInvalid();

$pinMapJson = $device['blynk_pin_map'] !== null ? json_encode($device['blynk_pin_map']) : null;
if (array_key_exists('blynk_pin_map', $input) && is_array($input['blynk_pin_map'])) {
    $allowedMetrics = ['soil_moisture', 'temperature', 'humidity', 'soil_ph', 'water_level', 'light_intensity'];
    $cleanMap = [];
    foreach ($input['blynk_pin_map'] as $metric => $pin) {
        if (in_array($metric, $allowedMetrics, true) && preg_match('/^V\d{1,3}$/i', (string)$pin)) {
            $cleanMap[$metric] = strtoupper((string)$pin);
        }
    }
    $pinMapJson = !empty($cleanMap) ? json_encode($cleanMap) : null;
}

$pdo->prepare(
    'UPDATE iot_devices SET
        device_name = :dname,
        location_label = :loc,
        data_source = :src,
        status = :status,
        firmware_version = :fw,
        blynk_template_id = :btpl,
        blynk_token_env_key = :benv,
        blynk_pin_map = :bmap
     WHERE device_id = :id'
)->execute([
    ':dname' => $deviceName,
    ':loc' => $locationLabel,
    ':src' => $dataSource,
    ':status' => $status,
    ':fw' => $firmwareVersion,
    ':btpl' => $blynkTemplateId,
    ':benv' => $blynkTokenEnvKey,
    ':bmap' => $pinMapJson,
    ':id' => $deviceId,
]);

log_device_activity($pdo, $deviceId, 'device.updated', "Device settings updated (status: {$status}).", 'info');
log_audit($pdo, (int)$user['user_id'], 'iot_device.updated', 'iot_device', $deviceId, ['status' => $status]);

$device['device_name'] = $deviceName;
$device['location_label'] = $locationLabel;
$device['data_source'] = $dataSource;
$device['status'] = $status;
$device['firmware_version'] = $firmwareVersion;
$device['blynk_template_id'] = $blynkTemplateId;
$device['blynk_token_env_key'] = $blynkTokenEnvKey;
$device['blynk_pin_map'] = $pinMapJson ? json_decode($pinMapJson, true) : null;

json_success('IoT device updated.', $device);
