<?php
declare(strict_types=1);

/**
 * PUT/PATCH/POST /api/orders/status.php
 * Updates order status with strict state machine, role checks, and atomic inventory accounting.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['PUT', 'PATCH', 'POST']);
$user = require_auth($pdo);
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$orderId = get_int_param('id', $input) ?? get_int_param('order_id', $input);
if ($orderId === null) {
    $v->addError('order_id', 'Valid order_id is required.');
}
$newStatus = $v->enum(
    $input,
    'status',
    'Order status',
    ['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
    null,
    true
);
$cancelledReason = $v->optionalString($input, 'cancelled_reason', 'Cancellation reason', 255);
$v->failIfInvalid();

$allowedTransitions = [
    'pending'    => ['confirmed', 'cancelled'],
    'confirmed'  => ['processing', 'cancelled'],
    'processing' => ['shipped', 'cancelled'],
    'shipped'    => ['delivered'],
    'delivered'  => [],
    'cancelled'  => [],
];

$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare('SELECT * FROM orders WHERE order_id = :oid FOR UPDATE');
    $stmt->execute([':oid' => $orderId]);
    $order = $stmt->fetch();

    if (!$order) {
        $pdo->rollBack();
        json_error('Order not found.', 404, 'NOT_FOUND');
    }

    $uid = (int)$user['user_id'];
    $isBuyer = ($uid === (int)$order['buyer_id']);
    $isSeller = ($uid === (int)$order['seller_id']);
    $admin = is_admin($user);

    if (!$isBuyer && !$isSeller && !$admin) {
        $pdo->rollBack();
        json_error('You do not have permission to update this order.', 403, 'FORBIDDEN');
    }

    $currentStatus = (string)$order['status'];
    if ($newStatus === $currentStatus) {
        $pdo->rollBack();
        json_success("Order is already '{$currentStatus}'.", $order);
    }

    if (!in_array($newStatus, $allowedTransitions[$currentStatus] ?? [], true)) {
        $pdo->rollBack();
        json_error(
            "Invalid status transition from '{$currentStatus}' to '{$newStatus}'.",
            422,
            'INVALID_STATUS_TRANSITION'
        );
    }

    // Role authorization for transitions
    if ($isBuyer && !$admin && !$isSeller) {
        if ($newStatus !== 'cancelled' || $currentStatus !== 'pending') {
            $pdo->rollBack();
            json_error('Buyers may only cancel their own pending orders.', 403, 'FORBIDDEN');
        }
    }

    $itemsStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = :oid ORDER BY inventory_id ASC');
    $itemsStmt->execute([':oid' => $orderId]);
    $items = $itemsStmt->fetchAll();

    if ($newStatus === 'cancelled') {
        // Atomically release reserved inventory and restore marketplace selling quantity
        $restoreMarket = $pdo->prepare(
            'UPDATE marketplace
             SET selling_quantity = selling_quantity + :qty,
                 status = CASE WHEN status = "sold" THEN "available" ELSE status END
             WHERE listing_id = :lid'
        );
        $releaseInv = $pdo->prepare(
            'UPDATE inventory
             SET reserved_quantity = GREATEST(reserved_quantity - :qty, 0)
             WHERE inventory_id = :iid'
        );
        foreach ($items as $item) {
            $restoreMarket->execute([':qty' => $item['quantity'], ':lid' => $item['listing_id']]);
            $releaseInv->execute([':qty' => $item['quantity'], ':iid' => $item['inventory_id']]);
        }

        $pdo->prepare(
            'UPDATE transactions SET payment_status = "failed" WHERE order_id = :oid AND payment_status = "pending"'
        )->execute([':oid' => $orderId]);
    } elseif ($newStatus === 'delivered') {
        // Atomically deduct actual inventory quantity and release reservation
        $lockInv = $pdo->prepare('SELECT quantity, reserved_quantity FROM inventory WHERE inventory_id = :iid FOR UPDATE');
        $finalizeInv = $pdo->prepare(
            'UPDATE inventory
             SET quantity = :new_qty,
                 reserved_quantity = :new_res,
                 status = :new_status
             WHERE inventory_id = :iid'
        );

        foreach ($items as $item) {
            $lockInv->execute([':iid' => $item['inventory_id']]);
            $inv = $lockInv->fetch();
            $qty = (float)$item['quantity'];

            $newQty = max(0.0, round((float)$inv['quantity'] - $qty, 2));
            $newRes = max(0.0, round((float)$inv['reserved_quantity'] - $qty, 2));
            if ($newRes > $newQty) {
                $newRes = $newQty;
            }
            $newInvStatus = compute_inventory_status($newQty, (float)$APP_CONFIG['low_stock_threshold']);

            $finalizeInv->execute([
                ':new_qty' => $newQty,
                ':new_res' => $newRes,
                ':new_status' => $newInvStatus,
                ':iid' => $item['inventory_id'],
            ]);
        }

        $pdo->prepare(
            'UPDATE transactions SET payment_status = "completed", paid_at = :now
             WHERE order_id = :oid AND payment_status = "pending"'
        )->execute([':now' => date('Y-m-d H:i:s'), ':oid' => $orderId]);
    }

    $pdo->prepare(
        'UPDATE orders SET status = :status, cancelled_reason = COALESCE(:reason, cancelled_reason) WHERE order_id = :oid'
    )->execute([
        ':status' => $newStatus,
        ':reason' => $newStatus === 'cancelled' ? $cancelledReason : null,
        ':oid' => $orderId,
    ]);

    // Notify both buyer and seller appropriately
    $orderNum = (string)$order['order_number'];
    $notifyUserId = $isBuyer ? (int)$order['seller_id'] : (int)$order['buyer_id'];
    create_notification(
        $pdo,
        $notifyUserId,
        'order',
        "Order {$orderNum} is now {$newStatus}",
        "Order status was updated from {$currentStatus} to {$newStatus}.",
        'order',
        $orderId
    );

    log_audit($pdo, $uid, 'order.status_updated', 'order', $orderId, [
        'from' => $currentStatus,
        'to' => $newStatus,
        'reason' => $cancelledReason,
    ]);

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$updated = $pdo->prepare('SELECT * FROM orders WHERE order_id = :oid');
$updated->execute([':oid' => $orderId]);
json_success("Order status updated to '{$newStatus}'.", $updated->fetch());
