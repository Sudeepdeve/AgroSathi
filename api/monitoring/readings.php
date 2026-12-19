<?php
declare(strict_types=1);

/**
 * GET  /api/monitoring/readings.php?device_id=X  -> Retrieve historical readings (authorized owner/admin)
 * POST /api/monitoring/readings.php              -> Store reading (via X-Device-Key header OR authenticated owner)
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_once dirname(__DIR__, 2) . '/includes/blynk_client.php';

$method = require_method(['GET', 'POST']);

if ($method === 'GET') {
    $user = require_auth($pdo);
    $deviceId = get_int_param('device_id') ?? get_int_param('id');
    if ($deviceId === null) {
        json_error('Valid device_id parameter is required.', 400, 'MISSING_DEVICE_ID');
    }

    $devStmt = $pdo->prepare('SELECT device_id, user_id, device_name, device_uid, data_source FROM iot_devices WHERE device_id = :id LIMIT 1');
    $devStmt->execute([':id' => $deviceId]);
    $device = $devStmt->fetch();
    if (!$device) {
        json_error('IoT device not found.', 404, 'NOT_FOUND');
    }
    assert_ownership_or_admin($user, (int)$device['user_id'], 'IoT device readings');

    $pg = get_pagination_params(50, 500);
    $where = ['device_id = :did'];
    $params = [':did' => $deviceId];

    $source = trim((string)($_GET['source'] ?? ''));
    if ($source !== '' && in_array($source, ['device_api', 'blynk', 'demo', 'manual'], true)) {
        $where[] = 'source = :src';
        $params[':src'] = $source;
    }

    if (!empty($_GET['from'])) {
        $fromDt = DateTimeImmutable::createFromFormat('Y-m-d', substr((string)$_GET['from'], 0, 10));
        if ($fromDt) {
            $where[] = 'recorded_at >= :from_dt';
            $params[':from_dt'] = $fromDt->format('Y-m-d 00:00:00');
        }
    }
    if (!empty($_GET['to'])) {
        $toDt = DateTimeImmutable::createFromFormat('Y-m-d', substr((string)$_GET['to'], 0, 10));
        if ($toDt) {
            $where[] = 'recorded_at <= :to_dt';
            $params[':to_dt'] = $toDt->format('Y-m-d 23:59:59');
        }
    }

    $whereSql = implode(' AND ', $where);

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM sensor_readings WHERE {$whereSql}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT reading_id, device_id, temperature, humidity, soil_moisture, soil_ph,
                water_level, light_intensity, rainfall_mm, battery_level,
                source, extra_metrics, recorded_at, created_at
         FROM sensor_readings
         WHERE {$whereSql}
         ORDER BY recorded_at DESC, reading_id DESC
         LIMIT :limit OFFSET :offset"
    );
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();
    $rows = $stmt->fetchAll();

    foreach ($rows as &$row) {
        $row['extra_metrics'] = parse_json_column($row['extra_metrics']);
        $row['is_demo'] = ($row['source'] === 'demo');
    }

    // Aggregate summary stats for quick dashboard display
    $sumStmt = $pdo->prepare(
        "SELECT
            ROUND(AVG(soil_moisture), 2) AS avg_soil_moisture,
            ROUND(AVG(temperature), 2) AS avg_temperature,
            ROUND(AVG(humidity), 2) AS avg_humidity,
            ROUND(AVG(soil_ph), 2) AS avg_soil_ph,
            ROUND(AVG(water_level), 2) AS avg_water_level,
            ROUND(AVG(light_intensity), 2) AS avg_light_intensity
         FROM sensor_readings WHERE {$whereSql}"
    );
    $sumStmt->execute($params);
    $summary = $sumStmt->fetch();

    $meta = pagination_meta($total, $pg['page'], $pg['limit']);
    $meta['device'] = $device;
    $meta['summary'] = $summary;

    json_success('Sensor readings retrieved.', $rows, 200, $meta);
}

// POST: Ingest sensor reading (supports device API key OR authenticated session + CSRF)
$input = get_json_input();
$deviceAuth = authenticate_device_api_key($pdo);
$actorUserId = null;

if ($deviceAuth !== null) {
    $device = $deviceAuth;
    $defaultSource = 'device_api';
} else {
    $user = require_auth($pdo);
    csrf_verify_request($input);
    $actorUserId = (int)$user['user_id'];

    $deviceId = get_int_param('device_id', $input) ?? get_int_param('id', $input);
    if ($deviceId === null) {
        json_error('Valid device_id is required.', 400, 'MISSING_DEVICE_ID');
    }
    $devStmt = $pdo->prepare('SELECT device_id, user_id, device_name, status FROM iot_devices WHERE device_id = :id LIMIT 1');
    $devStmt->execute([':id' => $deviceId]);
    $device = $devStmt->fetch();
    if (!$device) {
        json_error('Registered IoT device not found.', 404, 'DEVICE_NOT_FOUND');
    }
    assert_ownership_or_admin($user, (int)$device['user_id'], 'IoT device');
    $defaultSource = 'manual';
}

$blynkClient = new BlynkClient();
$validation = $blynkClient->validateMetrics($input);
if (!empty($validation['errors'])) {
    json_error('Sensor reading validation failed.', 422, 'INVALID_SENSOR_VALUE', $validation['errors']);
}
$metrics = $validation['values'];
if (empty($metrics)) {
    json_error(
        'At least one valid sensor metric is required (soil_moisture, temperature, humidity, soil_ph, water_level, light_intensity).',
        422,
        'NO_METRICS_PROVIDED'
    );
}

$allowedSources = ['device_api', 'blynk', 'demo', 'manual'];
$source = isset($input['source']) && in_array($input['source'], $allowedSources, true)
    ? (string)$input['source']
    : $defaultSource;

$recordedAt = date('Y-m-d H:i:s');
if (!empty($input['recorded_at'])) {
    $ts = strtotime((string)$input['recorded_at']);
    if ($ts !== false) {
        $recordedAt = date('Y-m-d H:i:s', $ts);
    }
}

$extraJson = (isset($input['extra_metrics']) && is_array($input['extra_metrics']))
    ? json_encode($input['extra_metrics'], JSON_UNESCAPED_UNICODE)
    : null;

$deviceId = (int)$device['device_id'];

$stmt = $pdo->prepare(
    'INSERT INTO sensor_readings (
        device_id, temperature, humidity, soil_moisture, soil_ph,
        water_level, light_intensity, rainfall_mm, battery_level,
        source, extra_metrics, recorded_at
     ) VALUES (
        :did, :temp, :hum, :soil_m, :soil_ph,
        :water, :light, :rain, :batt,
        :src, :extra, :rec
     )'
);
$stmt->execute([
    ':did' => $deviceId,
    ':temp' => $metrics['temperature'] ?? null,
    ':hum' => $metrics['humidity'] ?? null,
    ':soil_m' => $metrics['soil_moisture'] ?? null,
    ':soil_ph' => $metrics['soil_ph'] ?? null,
    ':water' => $metrics['water_level'] ?? null,
    ':light' => $metrics['light_intensity'] ?? null,
    ':rain' => $metrics['rainfall_mm'] ?? null,
    ':batt' => $metrics['battery_level'] ?? null,
    ':src' => $source,
    ':extra' => $extraJson,
    ':rec' => $recordedAt,
]);
$readingId = (int)$pdo->lastInsertId();

// Update device last_seen_at
$pdo->prepare('UPDATE iot_devices SET last_seen_at = :now, status = CASE WHEN status = "offline" THEN "active" ELSE status END WHERE device_id = :did')
    ->execute([':now' => date('Y-m-d H:i:s'), ':did' => $deviceId]);

// Generate IoT alert notification on extreme soil moisture or pH
if (isset($metrics['soil_moisture']) && $metrics['soil_moisture'] < 25.0) {
    create_notification(
        $pdo,
        (int)$device['user_id'],
        'iot_alert',
        "Low Soil Moisture Alert ({$device['device_name']})",
        "Soil moisture dropped to {$metrics['soil_moisture']}%. Consider irrigating soon.",
        'iot_device',
        $deviceId
    );
}
if (isset($metrics['soil_ph']) && ($metrics['soil_ph'] < 5.0 || $metrics['soil_ph'] > 8.0)) {
    create_notification(
        $pdo,
        (int)$device['user_id'],
        'iot_alert',
        "Soil pH Warning ({$device['device_name']})",
        "Soil pH reading is {$metrics['soil_ph']}, outside optimal crop range (5.5–7.5).",
        'iot_device',
        $deviceId
    );
}

log_device_activity($pdo, $deviceId, 'reading.stored', "Sensor reading #{$readingId} stored via {$source}.", 'info');

json_success('Sensor reading stored.', [
    'reading_id' => $readingId,
    'device_id' => $deviceId,
    'source' => $source,
    'is_demo' => ($source === 'demo'),
    'metrics' => $metrics,
    'recorded_at' => $recordedAt,
], 201);
