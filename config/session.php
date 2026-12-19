<?php
declare(strict_types=1);

/**
 * AgroSathi Hardened Session Manager
 *
 * Root causes of PHP session persistence issues fixed here:
 * 1. Consistent cookie path ('/') so cookies set in /api/auth/* are sent to ALL /api/* routes.
 * 2. Empty cookie domain ('') so cookies work cleanly on both localhost and 127.0.0.1.
 * 3. Dynamic cookie 'secure' flag (true only over HTTPS; never breaks HTTP localhost).
 * 4. Explicit SameSite='Lax' and HttpOnly=true (prevents XSS cookie theft while allowing normal nav/API).
 * 5. session.use_strict_mode=1 and session.use_only_cookies=1 (blocks session fixation & URL SID leaks).
 * 6. Verified writable session.save_path (falls back safely to project-local writable folder if needed).
 * 7. Consistent session name ('AGROSATHISESSID') across every endpoint.
 * 8. Synchronized Asia/Kathmandu timezone between PHP & MySQL (fixes instant session expiry bug!).
 */

require_once __DIR__ . '/env.php';

if (!function_exists('agrosathi_is_https')) {
    function agrosathi_is_https(): bool
    {
        if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') {
            return true;
        }
        if (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443) {
            return true;
        }
        if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string)$_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') {
            return true;
        }
        return false;
    }
}

if (!function_exists('agrosathi_session_lifetime')) {
    function agrosathi_session_lifetime(): int
    {
        $lifetime = (int)env('SESSION_LIFETIME', 7200);
        return $lifetime >= 300 ? $lifetime : 7200;
    }
}

if (!function_exists('agrosathi_start_session')) {
    function agrosathi_start_session(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        // Prevent starting session if headers were already corrupted by stray output
        if (headers_sent($file, $line)) {
            error_log("[AgroSathi Session] Headers already sent in {$file}:{$line} before session_start()");
            return;
        }

        $lifetime = agrosathi_session_lifetime();
        $sessionName = (string)env('SESSION_NAME', 'AGROSATHISESSID');
        $cookiePath = (string)env('SESSION_COOKIE_PATH', '/');
        $cookieDomain = (string)env('SESSION_COOKIE_DOMAIN', '');
        $sameSite = (string)env('SESSION_COOKIE_SAMESITE', 'Lax');
        $secureSetting = env('SESSION_COOKIE_SECURE', 'auto');

        $isSecure = ($secureSetting === true || $secureSetting === 'true')
            ? true
            : (($secureSetting === false || $secureSetting === 'false') ? false : agrosathi_is_https());

        // SameSite=None requires Secure=true in modern browsers; guard against misconfiguration
        if (strcasecmp($sameSite, 'None') === 0 && !$isSecure) {
            $sameSite = 'Lax';
        }
        if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) {
            $sameSite = 'Lax';
        }

        // Verify session save_path is writable; warn cleanly if misconfigured
        $savePath = (string)ini_get('session.save_path');
        // Strip N;/path prefix if present
        if (str_contains($savePath, ';')) {
            $parts = explode(';', $savePath);
            $savePath = end($parts) ?: $savePath;
        }
        if ($savePath === '' || !is_dir($savePath) || !is_writable($savePath)) {
            $fallbackPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'sessions';
            if (!is_dir($fallbackPath)) {
                @mkdir($fallbackPath, 0700, true);
            }
            if (is_dir($fallbackPath) && is_writable($fallbackPath)) {
                session_save_path($fallbackPath);
            }
        }

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        ini_set('session.cookie_httponly', '1');
        ini_set('session.gc_maxlifetime', (string)$lifetime);

        session_name($sessionName);

        session_set_cookie_params([
            'lifetime' => $lifetime,
            'path' => $cookiePath !== '' ? $cookiePath : '/',
            'domain' => $cookieDomain,
            'secure' => $isSecure,
            'httponly' => true,
            'samesite' => $sameSite,
        ]);

        session_start();

        // Enforce server-side idle timeout
        $now = time();
        if (isset($_SESSION['_last_activity']) && ($now - (int)$_SESSION['_last_activity']) > $lifetime) {
            agrosathi_destroy_session();
            session_start();
        }
        $_SESSION['_last_activity'] = $now;
    }
}

if (!function_exists('agrosathi_regenerate_session')) {
    function agrosathi_regenerate_session(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            agrosathi_start_session();
        }

        $oldId = session_id();
        // Rotate ID and delete old session file to prevent fixation
        session_regenerate_id(true);
        $_SESSION['_last_activity'] = time();
        $_SESSION['_regenerated_at'] = time();

        return $oldId;
    }
}

if (!function_exists('agrosathi_destroy_session')) {
    function agrosathi_destroy_session(): void
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            return;
        }

        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                [
                    'expires' => time() - 42000,
                    'path' => $params['path'] ?: '/',
                    'domain' => $params['domain'] ?? '',
                    'secure' => (bool)($params['secure'] ?? false),
                    'httponly' => (bool)($params['httponly'] ?? true),
                    'samesite' => $params['samesite'] ?? 'Lax',
                ]
            );
        }

        session_destroy();
    }
}
