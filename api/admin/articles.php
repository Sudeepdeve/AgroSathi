<?php
declare(strict_types=1);

/**
 * GET/POST/PUT/PATCH/DELETE /api/admin/articles.php
 * Admin article management wrapper (supports draft, published, archived, official verification).
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
$admin = require_admin($pdo);

if ($method === 'GET') {
    $_GET['status'] = $_GET['status'] ?? 'all';
    require dirname(__DIR__) . '/agriculture/articles.php';
    exit;
}

if ($method === 'POST') {
    require dirname(__DIR__) . '/agriculture/articles.php';
    exit;
}

require dirname(__DIR__) . '/agriculture/article.php';
