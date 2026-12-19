<?php
declare(strict_types=1);

/**
 * AgroSathi Audit & Device Activity Logger
 */

function log_audit(
    PDO $pdo,
    ?int $userId,
    string $action,
    ?string $entityType = null,
    ?int $entityId = null,
    ?array $details = null
): void {
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
             VALUES (:user_id, :action, :entity_type, :entity_id, :ip, :ua, :details)'
        );
        $stmt->execute([
            ':user_id' => $userId,
            ':action' => mb_substr($action, 0, 100),
            ':entity_type' => $entityType !== null ? mb_substr($entityType, 0, 60) : null,
            ':entity_id' => $entityId,
            ':ip' => get_client_ip(),
            ':ua' => get_user_agent(),
            ':details' => $details !== null ? json_encode($details, JSON_UNESCAPED_UNICODE) : null,
        ]);
    } catch (PDOException $e) {
        error_log('[AgroSathi AuditLog] ' . $e->getMessage());
    }
}

function log_device_activity(
    PDO $pdo,
    int $deviceId,
    string $eventType,
    string $message,
    string $severity = 'info',
    ?array $metadata = null
): void {
    if (!in_array($severity, ['info', 'warning', 'error'], true)) {
        $severity = 'info';
    }

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO device_activity_logs (device_id, event_type, severity, message, metadata)
             VALUES (:device_id, :event_type, :severity, :message, :metadata)'
        );
        $stmt->execute([
            ':device_id' => $deviceId,
            ':event_type' => mb_substr($eventType, 0, 60),
            ':severity' => $severity,
            ':message' => mb_substr($message, 0, 255),
            ':metadata' => $metadata !== null ? json_encode($metadata, JSON_UNESCAPED_UNICODE) : null,
        ]);
    } catch (PDOException $e) {
        error_log('[AgroSathi DeviceLog] ' . $e->getMessage());
    }
}
