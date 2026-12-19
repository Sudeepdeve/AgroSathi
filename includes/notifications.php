<?php
declare(strict_types=1);

/**
 * AgroSathi Notification Helper
 */

function create_notification(
    PDO $pdo,
    int $userId,
    string $type,
    string $title,
    string $message,
    ?string $relatedEntityType = null,
    ?int $relatedEntityId = null
): int {
    $allowedTypes = ['system', 'order', 'inventory', 'marketplace', 'iot_alert', 'announcement'];
    if (!in_array($type, $allowedTypes, true)) {
        $type = 'system';
    }

    $stmt = $pdo->prepare(
        'INSERT INTO notifications (user_id, type, title, message, related_entity_type, related_entity_id)
         VALUES (:user_id, :type, :title, :message, :entity_type, :entity_id)'
    );
    $stmt->execute([
        ':user_id' => $userId,
        ':type' => $type,
        ':title' => mb_substr(trim($title), 0, 160),
        ':message' => trim($message),
        ':entity_type' => $relatedEntityType,
        ':entity_id' => $relatedEntityId,
    ]);

    return (int)$pdo->lastInsertId();
}
