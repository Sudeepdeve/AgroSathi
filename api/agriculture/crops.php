<?php
declare(strict_types=1);

/**
 * GET /api/agriculture/crops.php
 * Public crop encyclopedia reference data with optimal sensor thresholds and seasons.
 */

define('AGROSATHI_SKIP_SESSION', true);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);

$search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
$categoryId = isset($_GET['category_id']) && is_numeric($_GET['category_id']) ? (int)$_GET['category_id'] : null;

$where = ['1=1'];
$params = [];

if ($search !== '') {
    $where[] = '(c.name LIKE :search1 OR c.scientific_name LIKE :search2 OR c.description LIKE :search3)';
    $like = '%' . $search . '%';
    $params[':search1'] = $like;
    $params[':search2'] = $like;
    $params[':search3'] = $like;
}
if ($categoryId !== null && $categoryId > 0) {
    $where[] = 'c.crop_category_id = :cat_id';
    $params[':cat_id'] = $categoryId;
}

$sql = 'SELECT c.*, cc.name AS category_name,
               GROUP_CONCAT(s.name ORDER BY s.season_id SEPARATOR ", ") AS seasons
        FROM crops c
        INNER JOIN crop_categories cc ON cc.crop_category_id = c.crop_category_id
        LEFT JOIN crop_seasons cs ON cs.crop_id = c.crop_id
        LEFT JOIN seasons s ON s.season_id = cs.season_id
        WHERE ' . implode(' AND ', $where) . '
        GROUP BY c.crop_id
        ORDER BY c.name ASC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

json_success('Crops retrieved.', $stmt->fetchAll());
