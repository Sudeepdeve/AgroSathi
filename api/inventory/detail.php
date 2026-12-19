<?php
declare(strict_types=1);

/**
 * GET           /api/inventory/detail.php?id=X -> View own inventory item
 * PUT/PATCH     /api/inventory/detail.php?id=X -> Update own inventory item
 * DELETE        /api/inventory/detail.php?id=X -> Delete own inventory item
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'PUT', 'PATCH', 'DELETE']);
$user = require_auth($pdo);
$input = in_array($method, ['PUT', 'PATCH', 'DELETE'], true) ? get_json_input() : [];
$inventoryId = get_int_param('id', $input) ?? get_int_param('inventory_id', $input);

if ($inventoryId === null) {
    json_error('Valid inventory id parameter is required.', 400, 'MISSING_ID');
}

$stmt = $pdo->prepare(
    'SELECT i.*, (i.quantity - i.reserved_quantity) AS available_quantity,
            pc.name AS category_name, un.symbol AS unit_symbol
     FROM inventory i
     LEFT JOIN product_categories pc ON pc.category_id = i.category_id
     LEFT JOIN units un ON un.unit_id = i.unit_id
     WHERE i.inventory_id = :id LIMIT 1'
);
$stmt->execute([':id' => $inventoryId]);
$item = $stmt->fetch();

if (!$item) {
    json_error('Inventory item not found.', 404, 'NOT_FOUND');
}

assert_ownership_or_admin($user, (int)$item['user_id'], 'inventory item');

if ($method === 'GET') {
    json_success('Inventory item retrieved.', $item);
}

csrf_verify_request($input);

if ($method === 'DELETE') {
    // Prevent deleting inventory referenced by existing orders
    $ordChk = $pdo->prepare('SELECT COUNT(*) FROM order_items WHERE inventory_id = :id');
    $ordChk->execute([':id' => $inventoryId]);
    if ((int)$ordChk->fetchColumn() > 0) {
        json_error(
            'Cannot delete inventory item that is referenced by existing orders. You may archive it instead.',
            409,
            'INVENTORY_HAS_ORDERS'
        );
    }

    $pdo->prepare('DELETE FROM inventory WHERE inventory_id = :id')->execute([':id' => $inventoryId]);
    log_audit($pdo, (int)$user['user_id'], 'inventory.deleted', 'inventory', $inventoryId, ['product_name' => $item['product_name']]);
    json_success('Inventory item deleted.');
}

// PUT / PATCH update
$v = new Validator();
$productName = array_key_exists('product_name', $input)
    ? $v->requiredString($input, 'product_name', 'Product name', 2, 150)
    : (string)$item['product_name'];
$quantity = array_key_exists('quantity', $input)
    ? $v->decimal($input, 'quantity', 'Quantity', 0.0, 10000000.0, true)
    : (float)$item['quantity'];
$categoryId = array_key_exists('category_id', $input)
    ? $v->positiveInt($input, 'category_id', 'Category ID', false)
    : ($item['category_id'] !== null ? (int)$item['category_id'] : null);
$categoryText = array_key_exists('category', $input)
    ? $v->optionalString($input, 'category', 'Category', 100)
    : $item['category'];
$unitId = array_key_exists('unit_id', $input)
    ? $v->positiveInt($input, 'unit_id', 'Unit ID', false)
    : ($item['unit_id'] !== null ? (int)$item['unit_id'] : null);
$unitText = array_key_exists('unit', $input)
    ? $v->requiredString($input, 'unit', 'Unit', 1, 30)
    : (string)$item['unit'];
$description = array_key_exists('description', $input)
    ? $v->optionalString($input, 'description', 'Description', 2000)
    : $item['description'];
$harvestDate = array_key_exists('harvest_date', $input)
    ? $v->date($input, 'harvest_date', 'Harvest date', false)
    : $item['harvest_date'];
$expiryDate = array_key_exists('expiry_date', $input)
    ? $v->date($input, 'expiry_date', 'Expiry date', false)
    : $item['expiry_date'];
$explicitStatus = array_key_exists('status', $input)
    ? $v->enum($input, 'status', 'Status', ['in_stock', 'low_stock', 'out_of_stock', 'archived'], null, false)
    : null;

if ($harvestDate !== null && $expiryDate !== null && $expiryDate < $harvestDate) {
    $v->addError('expiry_date', 'Expiry date cannot be earlier than harvest date.');
}
$v->failIfInvalid();

if ($categoryId !== null && array_key_exists('category_id', $input)) {
    $catStmt = $pdo->prepare('SELECT name FROM product_categories WHERE category_id = :id AND is_active = 1 LIMIT 1');
    $catStmt->execute([':id' => $categoryId]);
    $catName = $catStmt->fetchColumn();
    if (!$catName) {
        json_error('Selected product category does not exist.', 422, 'INVALID_CATEGORY');
    }
    $categoryText = (string)$catName;
}

if ($unitId !== null && array_key_exists('unit_id', $input)) {
    $unitStmt = $pdo->prepare('SELECT symbol FROM units WHERE unit_id = :id LIMIT 1');
    $unitStmt->execute([':id' => $unitId]);
    $unitSym = $unitStmt->fetchColumn();
    if (!$unitSym) {
        json_error('Selected unit does not exist.', 422, 'INVALID_UNIT');
    }
    $unitText = (string)$unitSym;
}

$pdo->beginTransaction();
try {
    $lockStmt = $pdo->prepare('SELECT quantity, reserved_quantity FROM inventory WHERE inventory_id = :id FOR UPDATE');
    $lockStmt->execute([':id' => $inventoryId]);
    $locked = $lockStmt->fetch();

    $reserved = (float)$locked['reserved_quantity'];
    if ((float)$quantity < $reserved) {
        $pdo->rollBack();
        json_error(
            "Quantity cannot be less than reserved quantity ({$reserved}).",
            422,
            'QUANTITY_BELOW_RESERVED'
        );
    }

    // Ensure linked marketplace listing never exceeds new inventory quantity
    $listStmt = $pdo->prepare('SELECT listing_id, selling_quantity, status FROM marketplace WHERE inventory_id = :id FOR UPDATE');
    $listStmt->execute([':id' => $inventoryId]);
    $listing = $listStmt->fetch();
    if ($listing && (float)$listing['selling_quantity'] > ((float)$quantity - $reserved)) {
        $pdo->rollBack();
        json_error(
            'Cannot reduce inventory below the quantity currently listed on the marketplace (' . $listing['selling_quantity'] . '). Update your listing first.',
            422,
            'QUANTITY_BELOW_LISTED'
        );
    }

    $newStatus = $explicitStatus === 'archived'
        ? 'archived'
        : compute_inventory_status((float)$quantity, (float)$APP_CONFIG['low_stock_threshold']);

    $upd = $pdo->prepare(
        'UPDATE inventory SET
            category_id = :cat_id,
            unit_id = :unit_id,
            product_name = :product_name,
            category = :category,
            quantity = :quantity,
            unit = :unit,
            description = :description,
            harvest_date = :harvest_date,
            expiry_date = :expiry_date,
            status = :status
         WHERE inventory_id = :id'
    );
    $upd->execute([
        ':cat_id' => $categoryId,
        ':unit_id' => $unitId,
        ':product_name' => $productName,
        ':category' => $categoryText,
        ':quantity' => $quantity,
        ':unit' => $unitText,
        ':description' => $description,
        ':harvest_date' => $harvestDate,
        ':expiry_date' => $expiryDate,
        ':status' => $newStatus,
        ':id' => $inventoryId,
    ]);

    log_audit($pdo, (int)$user['user_id'], 'inventory.updated', 'inventory', $inventoryId, ['quantity' => $quantity, 'status' => $newStatus]);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$fetch = $pdo->prepare(
    'SELECT inventory_id, user_id, category_id, unit_id, product_name, category,
            quantity, reserved_quantity, (quantity - reserved_quantity) AS available_quantity,
            unit, description, harvest_date, expiry_date, status, created_at, updated_at
     FROM inventory WHERE inventory_id = :id'
);
$fetch->execute([':id' => $inventoryId]);

json_success('Inventory item updated.', $fetch->fetch());
