<?php
declare(strict_types=1);

/**
 * AgroSathi Database Connection (PDO Singleton)
 * - Uses utf8mb4 for full Nepali Unicode (Devanagari) support.
 * - Disables emulated prepares for real server-side prepared statements.
 * - Synchronizes MySQL session timezone with PHP (Asia/Kathmandu, +05:45)
 *   to prevent session/rate-limit expiry skew.
 */

require_once __DIR__ . '/env.php';

if (!function_exists('get_db')) {
    function get_db(): PDO
    {
        static $pdo = null;

        if ($pdo instanceof PDO) {
            return $pdo;
        }

        $host = (string)env('DB_HOST', '127.0.0.1');
        $port = (string)env('DB_PORT', '3306');
        $dbName = (string)env('DB_NAME', 'agrosathi_db');
        $user = (string)env('DB_USER', 'root');
        $pass = (string)env('DB_PASS', '');
        $charset = (string)env('DB_CHARSET', 'utf8mb4');
        $dbTimezone = (string)env('DB_TIMEZONE', '+05:45');

        $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset={$charset}";

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES {$charset} COLLATE {$charset}_unicode_ci",
        ];

        try {
            $pdo = new PDO($dsn, $user, $pass, $options);
            // Lock MySQL session timezone to match PHP (fixes XAMPP Europe/Berlin vs +05:45 skew)
            if (preg_match('/^[+-]\d{2}:\d{2}$/', $dbTimezone)) {
                $pdo->exec("SET time_zone = '{$dbTimezone}'");
            }
        } catch (PDOException $e) {
            error_log('[AgroSathi DB Error] ' . $e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Database connection failed. Please verify MySQL is running and configured properly.',
                'error_code' => 'DB_CONNECTION_ERROR',
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        return $pdo;
    }
}
