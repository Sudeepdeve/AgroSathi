<?php
declare(strict_types=1);

/**
 * AgroSathi Database-Backed Rate Limiter
 * Uses the `rate_limits` table so limits persist reliably across requests.
 */

function enforce_rate_limit(
    PDO $pdo,
    string $action,
    ?string $identifier = null,
    int $maxAttempts = 10,
    int $windowSeconds = 300
): void {
    $ip = get_client_ip();
    $bucketRaw = $action . '|' . $ip . '|' . ($identifier !== null ? strtolower(trim($identifier)) : '');
    $bucketKey = hash('sha256', $bucketRaw);

    $now = date('Y-m-d H:i:s');
    $expiresAt = date('Y-m-d H:i:s', time() + $windowSeconds);

    try {
        // Opportunistic cleanup of expired buckets
        if (random_int(1, 20) === 1) {
            $pdo->prepare('DELETE FROM rate_limits WHERE expires_at < :now')->execute([':now' => $now]);
        }

        $stmt = $pdo->prepare('SELECT rate_limit_id, attempts, expires_at FROM rate_limits WHERE bucket_key = :key LIMIT 1');
        $stmt->execute([':key' => $bucketKey]);
        $row = $stmt->fetch();

        if (!$row || $row['expires_at'] <= $now) {
            $upsert = $pdo->prepare(
                'INSERT INTO rate_limits (bucket_key, attempts, window_start, expires_at)
                 VALUES (:key, 1, :ws, :exp)
                 ON DUPLICATE KEY UPDATE attempts = 1, window_start = VALUES(window_start), expires_at = VALUES(expires_at)'
            );
            $upsert->execute([
                ':key' => $bucketKey,
                ':ws' => $now,
                ':exp' => $expiresAt,
            ]);
            return;
        }

        $attempts = (int)$row['attempts'];
        if ($attempts >= $maxAttempts) {
            $retryAfter = max(1, strtotime($row['expires_at']) - time());
            header('Retry-After: ' . $retryAfter);
            json_error(
                'Too many requests. Please wait before trying again.',
                429,
                'RATE_LIMIT_EXCEEDED',
                ['retry_after_seconds' => $retryAfter]
            );
        }

        $upd = $pdo->prepare('UPDATE rate_limits SET attempts = attempts + 1 WHERE rate_limit_id = :id');
        $upd->execute([':id' => $row['rate_limit_id']]);
    } catch (PDOException $e) {
        // Log failure without breaking legitimate traffic on transient DB glitch
        error_log('[AgroSathi RateLimiter] ' . $e->getMessage());
    }
}

function clear_rate_limit(PDO $pdo, string $action, ?string $identifier = null): void
{
    $ip = get_client_ip();
    $bucketRaw = $action . '|' . $ip . '|' . ($identifier !== null ? strtolower(trim($identifier)) : '');
    $bucketKey = hash('sha256', $bucketRaw);

    try {
        $pdo->prepare('DELETE FROM rate_limits WHERE bucket_key = :key')->execute([':key' => $bucketKey]);
    } catch (PDOException $e) {
        error_log('[AgroSathi RateLimiter Clear] ' . $e->getMessage());
    }
}
