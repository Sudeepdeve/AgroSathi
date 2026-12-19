<?php
declare(strict_types=1);

/**
 * AgroSathi Focused Apache HTTP Session Persistence Verification Test
 * Usage (CLI): C:\xampp\php\php.exe C:\xampp\htdocs\AgroSathi\tests\test_session_persistence.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only.');
}

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';

$baseUrl = 'http://127.0.0.1/AgroSathi';
$cookieFile = tempnam(sys_get_temp_dir(), 'ags_sess_');
$email = 'sess_verify_' . time() . '_' . random_int(100, 999) . '@example.com';
$password = 'SessionTest123';
$pdo = get_db();
$createdUserId = null;

function sess_http(string $method, string $url, string $cookieFile, ?array $body = null, array $headers = []): array
{
    $ch = curl_init($url);
    $hdrs = array_merge(['Accept: application/json'], $headers);
    if ($body !== null) {
        $hdrs[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER => true,
        CURLOPT_COOKIEJAR => $cookieFile,
        CURLOPT_COOKIEFILE => $cookieFile,
        CURLOPT_HTTPHEADER => $hdrs,
        CURLOPT_TIMEOUT => 10,
    ]);
    $raw = (string)curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $headerSize = (int)curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    curl_close($ch);

    $respHeaders = substr($raw, 0, $headerSize);
    $respBody = substr($raw, $headerSize);
    $json = json_decode($respBody, true);
    return ['code' => $code, 'headers' => $respHeaders, 'body' => $respBody, 'json' => $json];
}

function read_cookie_value(string $cookieFile, string $name): ?string
{
    if (!is_file($cookieFile)) {
        return null;
    }
    foreach (file($cookieFile, FILE_IGNORE_NEW_LINES) ?: [] as $line) {
        if ($line === '') {
            continue;
        }
        // libcurl prefixes HttpOnly cookies with "#HttpOnly_" in Netscape cookie jars
        if (str_starts_with($line, '#HttpOnly_')) {
            $line = substr($line, strlen('#HttpOnly_'));
        } elseif (str_starts_with($line, '#')) {
            continue;
        }
        $parts = explode("\t", $line);
        if (count($parts) >= 7 && $parts[5] === $name) {
            return $parts[6];
        }
    }
    return null;
}

$passed = 0;
$failed = 0;
$check = function (string $label, bool $ok, string $detail = '') use (&$passed, &$failed): void {
    if ($ok) {
        $passed++;
        echo "[PASS] {$label}" . ($detail !== '' ? " ({$detail})" : '') . PHP_EOL;
    } else {
        $failed++;
        echo "[FAIL] {$label}" . ($detail !== '' ? " ({$detail})" : '') . PHP_EOL;
    }
};

try {
    // 1. Register user (starts session)
    $r1 = sess_http('POST', "{$baseUrl}/api/auth/register.php", $cookieFile, [
        'full_name' => 'Session Verify Farmer',
        'email' => $email,
        'password' => $password,
        'role' => 'farmer',
    ]);
    $createdUserId = $r1['json']['data']['user']['user_id'] ?? null;
    $sidAfterReg = read_cookie_value($cookieFile, 'AGROSATHISESSID');
    $check('Register sets AGROSATHISESSID cookie', $r1['code'] === 201 && !empty($sidAfterReg), "HTTP {$r1['code']}, sid_len=" . strlen((string)$sidAfterReg));
    $check('Cookie includes HttpOnly & SameSite=Lax', stripos($r1['headers'], 'HttpOnly') !== false && stripos($r1['headers'], 'SameSite=Lax') !== false);
    $check('Cookie path is /', stripos($r1['headers'], 'path=/') !== false);

    // 2. Check /api/auth/me.php persists immediately
    $r2 = sess_http('GET', "{$baseUrl}/api/auth/me.php", $cookieFile);
    $check('Request 2 (/api/auth/me.php) retains session', $r2['code'] === 200 && ($r2['json']['data']['user']['email'] ?? '') === $email);

    // 3. Logout
    $csrf = $r2['json']['data']['csrf_token'] ?? '';
    $r3 = sess_http('POST', "{$baseUrl}/api/auth/logout.php", $cookieFile, [], ["X-CSRF-Token: {$csrf}"]);
    $check('Logout succeeds', $r3['code'] === 200);

    // 4. Confirm old session rejected
    $r4 = sess_http('GET', "{$baseUrl}/api/auth/me.php", $cookieFile);
    $check('After logout /api/auth/me.php returns 401', $r4['code'] === 401);

    // 5. Login (must regenerate session ID)
    $r5 = sess_http('POST', "{$baseUrl}/api/auth/login.php", $cookieFile, [
        'email' => $email,
        'password' => $password,
    ]);
    $sidAfterLogin = read_cookie_value($cookieFile, 'AGROSATHISESSID');
    $check('Login succeeds & regenerates session ID', $r5['code'] === 200 && !empty($sidAfterLogin) && $sidAfterLogin !== $sidAfterReg);

    // 6. Verify 3 consecutive requests across different API modules persist the session
    $r6 = sess_http('GET', "{$baseUrl}/api/auth/me.php", $cookieFile);
    $r7 = sess_http('GET', "{$baseUrl}/api/users/profile.php", $cookieFile);
    $r8 = sess_http('GET', "{$baseUrl}/api/inventory/index.php", $cookieFile);
    $check('Persistence across /api/auth/me.php', $r6['code'] === 200);
    $check('Persistence across /api/users/profile.php', $r7['code'] === 200);
    $check('Persistence across /api/inventory/index.php', $r8['code'] === 200);

    // 7. Verify MySQL user_sessions row active and timezone aligned
    $stmt = $pdo->prepare('SELECT expires_at, NOW() AS db_now, revoked_at FROM user_sessions WHERE session_id = :sid LIMIT 1');
    $stmt->execute([':sid' => $sidAfterLogin]);
    $row = $stmt->fetch();
    $check('MySQL session active & not prematurely expired', (bool)$row && $row['revoked_at'] === null && $row['expires_at'] > $row['db_now'], $row ? "exp={$row['expires_at']} now={$row['db_now']}" : 'missing');

    // 8. Logout cleanup
    $csrf2 = $r6['json']['data']['csrf_token'] ?? '';
    sess_http('POST', "{$baseUrl}/api/auth/logout.php", $cookieFile, [], ["X-CSRF-Token: {$csrf2}"]);
} finally {
    if ($createdUserId) {
        $pdo->prepare('DELETE FROM users WHERE user_id = :uid')->execute([':uid' => (int)$createdUserId]);
    }
    @unlink($cookieFile);
}

echo PHP_EOL . "Session Persistence Summary: {$passed} passed, {$failed} failed" . PHP_EOL;
exit($failed > 0 ? 1 : 0);
