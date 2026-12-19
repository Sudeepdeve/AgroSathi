<?php
declare(strict_types=1);

/**
 * GET /api/inventory/meta.php
 * Public reference metadata: product categories and measurement units.
 */

define('AGROSATHI_SKIP_SESSION', true);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);

$categories = $pdo->query(
    'SELECT category_id, name, slug, description FROM product_categories WHERE is_active = 1 ORDER BY name ASC'
)->fetchAll();

$units = $pdo->query(
    'SELECT unit_id, name, symbol, unit_type FROM units ORDER BY unit_type ASC, name ASC'
)->fetchAll();

json_success('Inventory metadata retrieved.', [
    'categories' => $categories,
    'units' => $units,
]);
