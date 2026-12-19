<?php
declare(strict_types=1);

/**
 * GET  /api/marketplace/index.php  -> Public browse, search & filter marketplace listings
 * POST /api/marketplace/index.php  -> Create a marketplace listing from seller's own inventory
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST']);

if ($method === 'GET') {
    $pg = get_pagination_params();
    $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
    $categoryId = isset($_GET['category_id']) && is_numeric($_GET['category_id']) ? (int)$_GET['category_id'] : null;
    $provinceId = isset($_GET['province_id']) && is_numeric($_GET['province_id']) ? (int)$_GET['province_id'] : null;
    $districtId = isset($_GET['district_id']) && is_numeric($_GET['district_id']) ? (int)$_GET['district_id'] : null;
    $minPrice = isset($_GET['min_price']) && is_numeric($_GET['min_price']) ? (float)$_GET['min_price'] : null;
    $maxPrice = isset($_GET['max_price']) && is_numeric($_GET['max_price']) ? (float)$_GET['max_price'] : null;
    $status = trim((string)($_GET['status'] ?? 'available'));
    $sort = trim((string)($_GET['sort'] ?? 'newest'));

    $where = [];
    $params = [];

    if ($status === 'all') {
        $where[] = 'm.status IN ("available", "sold")';
    } elseif (in_array($status, ['available', 'sold', 'inactive'], true)) {
        $where[] = 'm.status = :status';
        $params[':status'] = $status;
        if ($status === 'available') {
            $where[] = 'm.selling_quantity > 0';
        }
    } else {
        $where[] = 'm.status = "available" AND m.selling_quantity > 0';
    }

    if ($search !== '') {
        $where[] = '(m.title LIKE :search1 OR i.product_name LIKE :search2 OR i.description LIKE :search3 OR i.category LIKE :search4)';
        $like = '%' . $search . '%';
        $params[':search1'] = $like;
        $params[':search2'] = $like;
        $params[':search3'] = $like;
        $params[':search4'] = $like;
    }
    if ($categoryId !== null && $categoryId > 0) {
        $where[] = 'i.category_id = :cat_id';
        $params[':cat_id'] = $categoryId;
    }
    if ($provinceId !== null && $provinceId > 0) {
        $where[] = 'f.province_id = :prov_id';
        $params[':prov_id'] = $provinceId;
    }
    if ($districtId !== null && $districtId > 0) {
        $where[] = 'f.district_id = :dist_id';
        $params[':dist_id'] = $districtId;
    }
    if ($minPrice !== null && $minPrice >= 0) {
        $where[] = 'm.price_per_unit >= :min_price';
        $params[':min_price'] = $minPrice;
    }
    if ($maxPrice !== null && $maxPrice >= 0) {
        $where[] = 'm.price_per_unit <= :max_price';
        $params[':max_price'] = $maxPrice;
    }

    $orderBy = match ($sort) {
        'price_asc' => 'm.price_per_unit ASC, m.listing_id DESC',
        'price_desc' => 'm.price_per_unit DESC, m.listing_id DESC',
        'qty_desc' => 'm.selling_quantity DESC, m.listing_id DESC',
        default => 'm.created_at DESC, m.listing_id DESC',
    };

    $whereSql = !empty($where) ? implode(' AND ', $where) : '1=1';

    $countSql = "SELECT COUNT(*)
                 FROM marketplace m
                 INNER JOIN inventory i ON i.inventory_id = m.inventory_id
                 INNER JOIN users u ON u.user_id = m.seller_id
                 LEFT JOIN farmers f ON f.user_id = u.user_id
                 WHERE {$whereSql}";
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $sql = "SELECT m.listing_id, m.inventory_id, m.seller_id,
                   COALESCE(m.title, i.product_name) AS title,
                   i.product_name, i.category_id, COALESCE(pc.name, i.category) AS category_name,
                   i.unit, i.description, i.harvest_date,
                   m.price_per_unit, m.selling_quantity, m.min_order_quantity,
                   m.location_note, m.status, m.available_from, m.available_until,
                   m.created_at, m.updated_at,
                   u.full_name AS seller_name,
                   f.farm_name, p.name AS province_name, d.name AS district_name
            FROM marketplace m
            INNER JOIN inventory i ON i.inventory_id = m.inventory_id
            INNER JOIN users u ON u.user_id = m.seller_id
            LEFT JOIN product_categories pc ON pc.category_id = i.category_id
            LEFT JOIN farmers f ON f.user_id = u.user_id
            LEFT JOIN provinces p ON p.province_id = f.province_id
            LEFT JOIN districts d ON d.district_id = f.district_id
            WHERE {$whereSql}
            ORDER BY {$orderBy}
            LIMIT :limit OFFSET :offset";

    $stmt = $pdo->prepare($sql);
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();

    json_success(
        'Marketplace listings retrieved.',
        $stmt->fetchAll(),
        200,
        pagination_meta($total, $pg['page'], $pg['limit'])
    );
}

// POST: Create marketplace listing
$user = require_auth($pdo);
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$inventoryId = $v->positiveInt($input, 'inventory_id', 'Inventory ID', true);
$title = $v->optionalString($input, 'title', 'Title', 180);
$pricePerUnit = $v->decimal($input, 'price_per_unit', 'Price per unit', 0.01, 10000000.0, true);
$sellingQuantity = $v->decimal($input, 'selling_quantity', 'Selling quantity', 0.01, 10000000.0, true);
$minOrderQty = $v->decimal($input, 'min_order_quantity', 'Minimum order quantity', 0.01, 10000000.0, false) ?? 1.00;
$locationNote = $v->optionalString($input, 'location_note', 'Location note', 255);
$availableFrom = $v->date($input, 'available_from', 'Available from', false);
$availableUntil = $v->date($input, 'available_until', 'Available until', false);
$status = $v->enum($input, 'status', 'Status', ['available', 'inactive'], 'available', false) ?? 'available';

if ($sellingQuantity !== null && $minOrderQty > $sellingQuantity) {
    $v->addError('min_order_quantity', 'Minimum order quantity cannot exceed selling quantity.');
}
if ($availableFrom !== null && $availableUntil !== null && $availableUntil < $availableFrom) {
    $v->addError('available_until', 'Available until date cannot be earlier than available from date.');
}
$v->failIfInvalid();

$pdo->beginTransaction();
try {
    $invStmt = $pdo->prepare(
        'SELECT inventory_id, user_id, product_name, quantity, reserved_quantity, status
         FROM inventory WHERE inventory_id = :id FOR UPDATE'
    );
    $invStmt->execute([':id' => $inventoryId]);
    $inv = $invStmt->fetch();

    if (!$inv) {
        $pdo->rollBack();
        json_error('Referenced inventory item does not exist.', 404, 'INVENTORY_NOT_FOUND');
    }

    assert_ownership_or_admin($user, (int)$inv['user_id'], 'inventory item');

    if ($inv['status'] === 'archived') {
        $pdo->rollBack();
        json_error('Cannot list an archived inventory item.', 422, 'INVENTORY_ARCHIVED');
    }

    $available = (float)$inv['quantity'] - (float)$inv['reserved_quantity'];
    if ((float)$sellingQuantity > $available) {
        $pdo->rollBack();
        json_error(
            "Selling quantity ({$sellingQuantity}) exceeds available inventory ({$available}).",
            422,
            'EXCEEDS_AVAILABLE_INVENTORY'
        );
    }

    // Ensure one active listing per inventory item
    $dupStmt = $pdo->prepare('SELECT listing_id FROM marketplace WHERE inventory_id = :id LIMIT 1');
    $dupStmt->execute([':id' => $inventoryId]);
    if ($dupStmt->fetch()) {
        $pdo->rollBack();
        json_error(
            'A marketplace listing already exists for this inventory item. Please update the existing listing instead.',
            409,
            'LISTING_EXISTS'
        );
    }

    $sellerId = (int)$inv['user_id'];
    $ins = $pdo->prepare(
        'INSERT INTO marketplace (
            inventory_id, seller_id, title, price_per_unit, selling_quantity,
            min_order_quantity, location_note, status, available_from, available_until
         ) VALUES (
            :inv_id, :seller_id, :title, :price, :qty,
            :min_qty, :loc, :status, :from_date, :until_date
         )'
    );
    $ins->execute([
        ':inv_id' => $inventoryId,
        ':seller_id' => $sellerId,
        ':title' => $title ?? (string)$inv['product_name'],
        ':price' => $pricePerUnit,
        ':qty' => $sellingQuantity,
        ':min_qty' => $minOrderQty,
        ':loc' => $locationNote,
        ':status' => $status,
        ':from_date' => $availableFrom,
        ':until_date' => $availableUntil,
    ]);

    $listingId = (int)$pdo->lastInsertId();
    log_audit($pdo, (int)$user['user_id'], 'marketplace.created', 'marketplace', $listingId, [
        'inventory_id' => $inventoryId,
        'selling_quantity' => $sellingQuantity,
        'price_per_unit' => $pricePerUnit,
    ]);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$fetch = $pdo->prepare(
    'SELECT m.*, i.product_name, i.unit, i.quantity AS inventory_quantity,
            (i.quantity - i.reserved_quantity) AS available_inventory
     FROM marketplace m
     INNER JOIN inventory i ON i.inventory_id = m.inventory_id
     WHERE m.listing_id = :id'
);
$fetch->execute([':id' => $listingId]);

json_success('Marketplace listing created.', $fetch->fetch(), 201);
