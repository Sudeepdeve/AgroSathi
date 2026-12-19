<?php
declare(strict_types=1);

/**
 * GET /api/orders/detail.php?id=X
 * Retrieve an order with line items (authorized buyer, seller, or admin only).
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);
$user = require_auth($pdo);
$orderId = get_int_param('id') ?? get_int_param('order_id');

if ($orderId === null) {
    json_error('Valid order id parameter is required.', 400, 'MISSING_ID');
}

$stmt = $pdo->prepare(
    'SELECT o.*, b.full_name AS buyer_name, b.phone AS buyer_phone,
            s.full_name AS seller_name, s.phone AS seller_phone,
            t.transaction_id, t.payment_method, t.payment_status, t.reference_code, t.paid_at
     FROM orders o
     INNER JOIN users b ON b.user_id = o.buyer_id
     INNER JOIN users s ON s.user_id = o.seller_id
     LEFT JOIN transactions t ON t.order_id = o.order_id
     WHERE o.order_id = :oid LIMIT 1'
);
$stmt->execute([':oid' => $orderId]);
$order = $stmt->fetch();

if (!$order) {
    json_error('Order not found.', 404, 'NOT_FOUND');
}

$uid = (int)$user['user_id'];
if ($uid !== (int)$order['buyer_id'] && $uid !== (int)$order['seller_id'] && !is_admin($user)) {
    json_error('You do not have permission to view this order.', 403, 'FORBIDDEN');
}

$itemStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = :oid ORDER BY order_item_id ASC');
$itemStmt->execute([':oid' => $orderId]);
$order['items'] = $itemStmt->fetchAll();

json_success('Order retrieved.', $order);
