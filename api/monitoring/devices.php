<?php
declare(strict_types=1);

/**
 * GET  /api/monitoring/devices.php  -> List authenticated user's IoT devices
 * POST /api/monitoring/devices.php  -> Register a new IoT device (returns plain API key ONCE)
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST']);
$user = require_auth($pdo);
$userId = (int)$user['user_id'];

if ($method === 'GET') {
    $targetUserId = (is_admin($user) && isset($_GET['user_id']) && is_numeric($_GET['user_id']))
        ? (int)$_GET['user_id']
        : $userId;

    $stmt = $pdo->prepare(
        'SELECT d.device_id, d.user_id, d.farmer_id, d.device_uid, d.device_name, d.device_type,
                d.firmware_version, d.data_source, d.blynk_template_id, d.blynk_token_env_key,
                d.blynk_pin_map, d.location_label, d.api_key_prefix, d.status, d.last_seen_at,
                d.created_at, d.updated_at,
                (SELECT COUNT(*) FROM sensor_readings sr WHERE sr.device_id = d.device_id) AS reading_count
         FROM iot_devices d
         WHERE d.user_id = :uid
         ORDER BY d.created_at DESC, d.device_id DESC'
    );
    $stmt->execute([':uid' => $targetUserId]);
    $devices = $stmt->fetchAll();

    foreach ($devices as &$dev) {
        $dev['blynk_pin_map'] = parse_json_column($dev['blynk_pin_map']);
    }

    json_success('IoT devices retrieved.', $devices);
}

// POST: Register new device
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$deviceName = $v->requiredString($input, 'device_name', 'Device name', 2, 120);
$deviceType = $v->enum(
    $input,
    'device_type',
    'Device type',
    ['soil_sensor', 'weather_station', 'irrigation_controller', 'multi_sensor', 'gateway', 'other'],
    'multi_sensor',
    false
) ?? 'multi_sensor';
$dataSource = $v->enum($input, 'data_source', 'Data source', ['device_api', 'blynk', 'demo'], 'device_api', false) ?? 'device_api';
$firmwareVersion = $v->optionalString($input, 'firmware_version', 'Firmware version', 40) ?? '1.0.0';
$locationLabel = $v->optionalString($input, 'location_label', 'Location label', 150);
$blynkTemplateId = $v->optionalString($input, 'blynk_template_id', 'Blynk template ID', 80);
$blynkTokenEnvKey = $v->optionalString($input, 'blynk_token_env_key', 'Blynk token env key', 100);
$deviceUid = $v->optionalString($input, 'device_uid', 'Device UID', 80) ?? generate_device_uid();

// Only store env var KEY NAME (e.g. BLYNK_AUTH_TOKEN_FARM1), NEVER a raw token!
if ($blynkTokenEnvKey !== null && !preg_match('/^[A-Z0-9_]+$/', $blynkTokenEnvKey)) {
    $v->addError('blynk_token_env_key', 'Must be an uppercase environment variable key name (e.g. BLYNK_AUTH_TOKEN_1), not a raw token.');
}

// Validate optional pin map
$pinMapJson = null;
if (isset($input['blynk_pin_map']) && is_array($input['blynk_pin_map'])) {
    $allowedMetrics = ['soil_moisture', 'temperature', 'humidity', 'soil_ph', 'water_level', 'light_intensity'];
    $cleanMap = [];
    foreach ($input['blynk_pin_map'] as $metric => $pin) {
        if (in_array($metric, $allowedMetrics, true) && preg_match('/^V\d{1,3}$/i', (string)$pin)) {
            $cleanMap[$metric] = strtoupper((string)$pin);
        }
    }
    if (!empty($cleanMap)) {
        $pinMapJson = json_encode($cleanMap);
    }
}
$v->failIfInvalid();

// Attach farmer_id if user has a farmer profile
$farmerStmt = $pdo->prepare('SELECT farmer_id FROM farmers WHERE user_id = :uid LIMIT 1');
$farmerStmt->execute([':uid' => $userId]);
$farmerId = $farmerStmt->fetchColumn();
$farmerId = $farmerId ? (int)$farmerId : null;

$keyInfo = generate_device_api_key();

try {
    $stmt = $pdo->prepare(
        'INSERT INTO iot_devices (
            user_id, farmer_id, device_uid, device_name, device_type, firmware_version,
            data_source, blynk_template_id, blynk_token_env_key, blynk_pin_map,
            location_label, api_key_hash, api_key_prefix, status
         ) VALUES (
            :uid, :fid, :duid, :dname, :dtype, :fw,
            :src, :btpl, :benv, :bmap,
            :loc, :khash, :kprefix, "active"
         )'
    );
    $stmt->execute([
        ':uid' => $userId,
        ':fid' => $farmerId,
        ':duid' => $deviceUid,
        ':dname' => $deviceName,
        ':dtype' => $deviceType,
        ':fw' => $firmwareVersion,
        ':src' => $dataSource,
        ':btpl' => $blynkTemplateId,
        ':benv' => $blynkTokenEnvKey,
        ':bmap' => $pinMapJson,
        ':loc' => $locationLabel,
        ':khash' => $keyInfo['hash'],
        ':kprefix' => $keyInfo['prefix'],
    ]);
} catch (PDOException $e) {
    if ((string)$e->getCode() === '23000') {
        json_error('A device with this device_uid already exists.', 409, 'DEVICE_UID_EXISTS');
    }
    throw $e;
}

$deviceId = (int)$pdo->lastInsertId();
log_device_activity($pdo, $deviceId, 'device.registered', "Device '{$deviceName}' registered ({$dataSource}).", 'info');
log_audit($pdo, $userId, 'iot_device.registered', 'iot_device', $deviceId, ['device_uid' => $deviceUid, 'data_source' => $dataSource]);

json_success('IoT device registered. Store the device_api_key securely — it will not be shown again.', [
    'device_id' => $deviceId,
    'device_uid' => $deviceUid,
    'device_name' => $deviceName,
    'device_type' => $deviceType,
    'data_source' => $dataSource,
    'blynk_pin_map' => $pinMapJson ? json_decode($pinMapJson, true) : null,
    'api_key_prefix' => $keyInfo['prefix'],
    'device_api_key' => $keyInfo['plain'],
    'status' => 'active',
], 201);
