<?php
declare(strict_types=1);

/**
 * GET  /api/inventory/index.php  -> List, search & filter authenticated user's inventory
 * POST /api/inventory/index.php  -> Add new inventory item
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST']);
$user = require_auth($pdo);
$userId = (int)$user['user_id'];

if ($method === 'GET') {
    $pg = get_pagination_params();
    $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
    $status = trim((string)($_GET['status'] ?? ''));
    $categoryId = isset($_GET['category_id']) && is_numeric($_GET['category_id']) ? (int)$_GET['category_id'] : null;
    $categoryName = trim((string)($_GET['category'] ?? ''));

    $where = ['i.user_id = :uid'];
    $params = [':uid' => $userId];

    // Admin can optionally view another user's inventory via ?user_id=X
    if (is_admin($user) && isset($_GET['user_id']) && is_numeric($_GET['user_id'])) {
        $params[':uid'] = (int)$_GET['user_id'];
    }

    if ($search !== '') {
        $where[] = '(i.product_name LIKE :search1 OR i.description LIKE :search2 OR i.category LIKE :search3)';
        $like = '%' . $search . '%';
        $params[':search1'] = $like;
        $params[':search2'] = $like;
        $params[':search3'] = $like;
    }
    if ($status !== '' && in_array($status, ['in_stock', 'low_stock', 'out_of_stock', 'archived'], true)) {
        $where[] = 'i.status = :status';
        $params[':status'] = $status;
    }
    if ($categoryId !== null && $categoryId > 0) {
        $where[] = 'i.category_id = :cat_id';
        $params[':cat_id'] = $categoryId;
    }
    if ($categoryName !== '') {
        $where[] = '(i.category = :cat_name1 OR pc.name = :cat_name2)';
        $params[':cat_name1'] = $categoryName;
        $params[':cat_name2'] = $categoryName;
    }

    $whereSql = implode(' AND ', $where);

    $countStmt = $pdo->prepare(
        "SELECT COUNT(*) FROM inventory i LEFT JOIN product_categories pc ON pc.category_id = i.category_id WHERE {$whereSql}"
    );
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $sql = "SELECT i.inventory_id, i.user_id, i.category_id, pc.name AS category_name,
                   i.unit_id, un.symbol AS unit_symbol,
                   i.product_name, i.category, i.quantity, i.reserved_quantity,
                   GREATEST(i.quantity - i.reserved_quantity, 0) AS available_quantity,
                   i.unit, i.description, i.harvest_date, i.expiry_date, i.status,
                   i.created_at, i.updated_at,
                   m.listing_id, m.status AS listing_status, m.selling_quantity AS listed_quantity
            FROM inventory i
            LEFT JOIN product_categories pc ON pc.category_id = i.category_id
            LEFT JOIN units un ON un.unit_id = i.unit_id
            LEFT JOIN marketplace m ON m.inventory_id = i.inventory_id
            WHERE {$whereSql}
            ORDER BY i.updated_at DESC, i.inventory_id DESC
            LIMIT :limit OFFSET :offset";

    $stmt = $pdo->prepare($sql);
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();
    $items = $stmt->fetchAll();

    json_success(
        'Inventory retrieved.',
        $items,
        200,
        pagination_meta($total, $pg['page'], $pg['limit'])
    );
}

// POST: Create inventory item
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$productName = $v->requiredString($input, 'product_name', 'Product name', 2, 150);
$quantity = $v->decimal($input, 'quantity', 'Quantity', 0.01, 10000000.0, true);
$categoryId = $v->positiveInt($input, 'category_id', 'Category ID', false);
$categoryText = $v->optionalString($input, 'category', 'Category', 100);
$unitId = $v->positiveInt($input, 'unit_id', 'Unit ID', false);
$unitText = $v->optionalString($input, 'unit', 'Unit', 30);
$description = $v->optionalString($input, 'description', 'Description', 2000);
$harvestDate = $v->date($input, 'harvest_date', 'Harvest date', false);
$expiryDate = $v->date($input, 'expiry_date', 'Expiry date', false);

if ($unitId === null && ($unitText === null || $unitText === '')) {
    $v->addError('unit', 'A valid unit or unit_id is required.');
}
if ($harvestDate !== null && $expiryDate !== null && $expiryDate < $harvestDate) {
    $v->addError('expiry_date', 'Expiry date cannot be earlier than harvest date.');
}
$v->failIfInvalid();

// Resolve category
if ($categoryId !== null) {
    $catStmt = $pdo->prepare('SELECT name FROM product_categories WHERE category_id = :id AND is_active = 1 LIMIT 1');
    $catStmt->execute([':id' => $categoryId]);
    $resolvedCat = $catStmt->fetchColumn();
    if (!$resolvedCat) {
        json_error('Selected product category does not exist.', 422, 'INVALID_CATEGORY');
    }
    $categoryText = (string)$resolvedCat;
} elseif ($categoryText !== null) {
    $catStmt = $pdo->prepare('SELECT category_id, name FROM product_categories WHERE LOWER(name) = LOWER(:name) LIMIT 1');
    $catStmt->execute([':name' => $categoryText]);
    $catRow = $catStmt->fetch();
    if ($catRow) {
        $categoryId = (int)$catRow['category_id'];
        $categoryText = (string)$catRow['name'];
    }
}

// Resolve unit
if ($unitId !== null) {
    $unitStmt = $pdo->prepare('SELECT symbol FROM units WHERE unit_id = :id LIMIT 1');
    $unitStmt->execute([':id' => $unitId]);
    $resolvedUnit = $unitStmt->fetchColumn();
    if (!$resolvedUnit) {
        json_error('Selected unit does not exist.', 422, 'INVALID_UNIT');
    }
    $unitText = (string)$resolvedUnit;
} elseif ($unitText !== null) {
    $unitStmt = $pdo->prepare('SELECT unit_id, symbol FROM units WHERE LOWER(symbol) = LOWER(:u1) OR LOWER(name) = LOWER(:u2) LIMIT 1');
    $unitStmt->execute([':u1' => $unitText, ':u2' => $unitText]);
    $unitRow = $unitStmt->fetch();
    if ($unitRow) {
        $unitId = (int)$unitRow['unit_id'];
        $unitText = (string)$unitRow['symbol'];
    }
}

$status = compute_inventory_status((float)$quantity, (float)$APP_CONFIG['low_stock_threshold']);

$stmt = $pdo->prepare(
    'INSERT INTO inventory (
        user_id, category_id, unit_id, product_name, category, quantity, reserved_quantity,
        unit, description, harvest_date, expiry_date, status
     ) VALUES (
        :uid, :cat_id, :unit_id, :product_name, :category, :quantity, 0.00,
        :unit, :description, :harvest_date, :expiry_date, :status
     )'
);
$stmt->execute([
    ':uid' => $userId,
    ':cat_id' => $categoryId,
    ':unit_id' => $unitId,
    ':product_name' => $productName,
    ':category' => $categoryText,
    ':quantity' => $quantity,
    ':unit' => $unitText,
    ':description' => $description,
    ':harvest_date' => $harvestDate,
    ':expiry_date' => $expiryDate,
    ':status' => $status,
]);

$inventoryId = (int)$pdo->lastInsertId();
log_audit($pdo, $userId, 'inventory.created', 'inventory', $inventoryId, ['product_name' => $productName, 'quantity' => $quantity]);

$fetch = $pdo->prepare(
    'SELECT inventory_id, user_id, category_id, unit_id, product_name, category,
            quantity, reserved_quantity, (quantity - reserved_quantity) AS available_quantity,
            unit, description, harvest_date, expiry_date, status, created_at, updated_at
     FROM inventory WHERE inventory_id = :id'
);
$fetch->execute([':id' => $inventoryId]);

json_success('Inventory item added.', $fetch->fetch(), 201);
