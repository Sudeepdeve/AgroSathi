<?php
declare(strict_types=1);

/**
 * GET        /api/admin/marketplace.php  -> List all marketplace listings (including inactive/sold)
 * PUT/PATCH  /api/admin/marketplace.php  -> Moderate listing status
 * DELETE     /api/admin/marketplace.php  -> Remove listing (if no orders exist)
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'PUT', 'PATCH', 'DELETE']);
$admin = require_admin($pdo);

if ($method === 'GET') {
    $pg = get_pagination_params();
    $status = trim((string)($_GET['status'] ?? ''));

    $where = ['1=1'];
    $params = [];
    if ($status !== '' && in_array($status, ['available', 'sold', 'inactive'], true)) {
        $where[] = 'm.status = :status';
        $params[':status'] = $status;
    }
    $whereSql = implode(' AND ', $where);

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM marketplace m WHERE {$whereSql}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT m.*, i.product_name, i.unit, i.quantity AS inventory_quantity,
                u.full_name AS seller_name, u.email AS seller_email
         FROM marketplace m
         INNER JOIN inventory i ON i.inventory_id = m.inventory_id
         INNER JOIN users u ON u.user_id = m.seller_id
         WHERE {$whereSql}
         ORDER BY m.updated_at DESC, m.listing_id DESC
         LIMIT :limit OFFSET :offset"
    );
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();

    json_success('All marketplace listings retrieved.', $stmt->fetchAll(), 200, pagination_meta($total, $pg['page'], $pg['limit']));
}

$input = get_json_input();
csrf_verify_request($input);

$listingId = get_int_param('id', $input) ?? get_int_param('listing_id', $input);
if ($listingId === null) {
    json_error('Valid listing id is required.', 400, 'MISSING_ID');
}

if ($method === 'DELETE') {
    $ordChk = $pdo->prepare('SELECT COUNT(*) FROM order_items WHERE listing_id = :id');
    $ordChk->execute([':id' => $listingId]);
    if ((int)$ordChk->fetchColumn() > 0) {
        json_error('Cannot delete a listing referenced by orders. Set status to inactive.', 409, 'LISTING_HAS_ORDERS');
    }
    $pdo->prepare('DELETE FROM marketplace WHERE listing_id = :id')->execute([':id' => $listingId]);
    log_audit($pdo, (int)$admin['user_id'], 'admin.marketplace_deleted', 'marketplace', $listingId);
    json_success('Listing deleted by administrator.');
}

$v = new Validator();
$status = $v->enum($input, 'status', 'Status', ['available', 'sold', 'inactive'], null, true);
$v->failIfInvalid();

$chk = $pdo->prepare('SELECT listing_id, seller_id FROM marketplace WHERE listing_id = :id LIMIT 1');
$chk->execute([':id' => $listingId]);
$row = $chk->fetch();
if (!$row) {
    json_error('Marketplace listing not found.', 404, 'NOT_FOUND');
}

$pdo->prepare('UPDATE marketplace SET status = :status WHERE listing_id = :id')
    ->execute([':status' => $status, ':id' => $listingId]);

create_notification(
    $pdo,
    (int)$row['seller_id'],
    'marketplace',
    'Listing Status Updated by Admin',
    "Your marketplace listing #{$listingId} status was changed to '{$status}'.",
    'marketplace',
    $listingId
);
log_audit($pdo, (int)$admin['user_id'], 'admin.marketplace_status_updated', 'marketplace', $listingId, ['status' => $status]);
json_success('Listing status updated.', ['listing_id' => $listingId, 'status' => $status]);
