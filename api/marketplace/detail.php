<?php
declare(strict_types=1);

/**
 * GET           /api/marketplace/detail.php?id=X -> Public listing detail
 * PUT/PATCH     /api/marketplace/detail.php?id=X -> Seller (or admin) updates listing
 * DELETE        /api/marketplace/detail.php?id=X -> Seller (or admin) deletes listing
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'PUT', 'PATCH', 'DELETE']);
$input = in_array($method, ['PUT', 'PATCH', 'DELETE'], true) ? get_json_input() : [];
$listingId = get_int_param('id', $input) ?? get_int_param('listing_id', $input);

if ($listingId === null) {
    json_error('Valid listing id parameter is required.', 400, 'MISSING_ID');
}

$stmt = $pdo->prepare(
    'SELECT m.listing_id, m.inventory_id, m.seller_id,
            COALESCE(m.title, i.product_name) AS title,
            i.product_name, i.category_id, COALESCE(pc.name, i.category) AS category_name,
            i.unit, i.description, i.harvest_date, i.quantity AS inventory_quantity,
            i.reserved_quantity,
            m.price_per_unit, m.selling_quantity, m.min_order_quantity,
            m.location_note, m.status, m.available_from, m.available_until,
            m.created_at, m.updated_at,
            u.full_name AS seller_name, u.phone AS seller_phone,
            f.farm_name, p.name AS province_name, d.name AS district_name
     FROM marketplace m
     INNER JOIN inventory i ON i.inventory_id = m.inventory_id
     INNER JOIN users u ON u.user_id = m.seller_id
     LEFT JOIN product_categories pc ON pc.category_id = i.category_id
     LEFT JOIN farmers f ON f.user_id = u.user_id
     LEFT JOIN provinces p ON p.province_id = f.province_id
     LEFT JOIN districts d ON d.district_id = f.district_id
     WHERE m.listing_id = :id LIMIT 1'
);
$stmt->execute([':id' => $listingId]);
$listing = $stmt->fetch();

if (!$listing) {
    json_error('Marketplace listing not found.', 404, 'NOT_FOUND');
}

if ($method === 'GET') {
    // Only expose seller phone & raw inventory quantities to owner or admin
    $viewer = current_user($pdo);
    $isOwnerOrAdmin = $viewer !== null && ((int)$viewer['user_id'] === (int)$listing['seller_id'] || is_admin($viewer));
    if (!$isOwnerOrAdmin) {
        if ($listing['status'] === 'inactive') {
            json_error('Marketplace listing not found.', 404, 'NOT_FOUND');
        }
        unset($listing['seller_phone'], $listing['inventory_quantity'], $listing['reserved_quantity']);
    }
    json_success('Marketplace listing retrieved.', $listing);
}

$user = require_auth($pdo);
assert_ownership_or_admin($user, (int)$listing['seller_id'], 'marketplace listing');
csrf_verify_request($input);

if ($method === 'DELETE') {
    $ordChk = $pdo->prepare('SELECT COUNT(*) FROM order_items WHERE listing_id = :id');
    $ordChk->execute([':id' => $listingId]);
    if ((int)$ordChk->fetchColumn() > 0) {
        json_error(
            'Cannot delete a listing with existing orders. Set its status to inactive instead.',
            409,
            'LISTING_HAS_ORDERS'
        );
    }

    $pdo->prepare('DELETE FROM marketplace WHERE listing_id = :id')->execute([':id' => $listingId]);
    log_audit($pdo, (int)$user['user_id'], 'marketplace.deleted', 'marketplace', $listingId);
    json_success('Marketplace listing deleted.');
}

// PUT / PATCH update
$v = new Validator();
$title = array_key_exists('title', $input)
    ? $v->requiredString($input, 'title', 'Title', 2, 180)
    : (string)$listing['title'];
$pricePerUnit = array_key_exists('price_per_unit', $input)
    ? $v->decimal($input, 'price_per_unit', 'Price per unit', 0.01, 10000000.0, true)
    : (float)$listing['price_per_unit'];
$sellingQuantity = array_key_exists('selling_quantity', $input)
    ? $v->decimal($input, 'selling_quantity', 'Selling quantity', 0.0, 10000000.0, true)
    : (float)$listing['selling_quantity'];
$minOrderQty = array_key_exists('min_order_quantity', $input)
    ? $v->decimal($input, 'min_order_quantity', 'Minimum order quantity', 0.01, 10000000.0, true)
    : (float)$listing['min_order_quantity'];
$locationNote = array_key_exists('location_note', $input)
    ? $v->optionalString($input, 'location_note', 'Location note', 255)
    : $listing['location_note'];
$status = array_key_exists('status', $input)
    ? $v->enum($input, 'status', 'Status', ['available', 'sold', 'inactive'], null, true)
    : (string)$listing['status'];
$availableFrom = array_key_exists('available_from', $input)
    ? $v->date($input, 'available_from', 'Available from', false)
    : $listing['available_from'];
$availableUntil = array_key_exists('available_until', $input)
    ? $v->date($input, 'available_until', 'Available until', false)
    : $listing['available_until'];

if ((float)$sellingQuantity > 0 && (float)$minOrderQty > (float)$sellingQuantity) {
    $v->addError('min_order_quantity', 'Minimum order quantity cannot exceed selling quantity.');
}
if ($availableFrom !== null && $availableUntil !== null && $availableUntil < $availableFrom) {
    $v->addError('available_until', 'Available until date cannot be earlier than available from date.');
}
$v->failIfInvalid();

$pdo->beginTransaction();
try {
    $invStmt = $pdo->prepare('SELECT quantity, reserved_quantity FROM inventory WHERE inventory_id = :id FOR UPDATE');
    $invStmt->execute([':id' => (int)$listing['inventory_id']]);
    $inv = $invStmt->fetch();

    $available = (float)$inv['quantity'] - (float)$inv['reserved_quantity'];
    if ((float)$sellingQuantity > $available) {
        $pdo->rollBack();
        json_error(
            "Selling quantity ({$sellingQuantity}) exceeds available inventory ({$available}).",
            422,
            'EXCEEDS_AVAILABLE_INVENTORY'
        );
    }

    if ((float)$sellingQuantity === 0.0 && $status === 'available') {
        $status = 'sold';
    }

    $upd = $pdo->prepare(
        'UPDATE marketplace SET
            title = :title,
            price_per_unit = :price,
            selling_quantity = :qty,
            min_order_quantity = :min_qty,
            location_note = :loc,
            status = :status,
            available_from = :from_date,
            available_until = :until_date
         WHERE listing_id = :id'
    );
    $upd->execute([
        ':title' => $title,
        ':price' => $pricePerUnit,
        ':qty' => $sellingQuantity,
        ':min_qty' => $minOrderQty,
        ':loc' => $locationNote,
        ':status' => $status,
        ':from_date' => $availableFrom,
        ':until_date' => $availableUntil,
        ':id' => $listingId,
    ]);

    log_audit($pdo, (int)$user['user_id'], 'marketplace.updated', 'marketplace', $listingId, [
        'selling_quantity' => $sellingQuantity,
        'price_per_unit' => $pricePerUnit,
        'status' => $status,
    ]);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$fetch = $pdo->prepare('SELECT * FROM marketplace WHERE listing_id = :id');
$fetch->execute([':id' => $listingId]);
json_success('Marketplace listing updated.', $fetch->fetch());
