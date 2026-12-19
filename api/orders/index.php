<?php
declare(strict_types=1);

/**
 * GET  /api/orders/index.php  -> List buyer orders, seller orders (via ?role=buyer|seller|all)
 * POST /api/orders/index.php  -> Create an order inside a safe DB transaction (NO real payment processing)
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST']);
$user = require_auth($pdo);
$userId = (int)$user['user_id'];

if ($method === 'GET') {
    $pg = get_pagination_params();
    $view = strtolower(trim((string)($_GET['view'] ?? $_GET['role'] ?? 'all')));
    $status = trim((string)($_GET['status'] ?? ''));

    $where = [];
    $params = [];

    if ($view === 'buyer') {
        $where[] = 'o.buyer_id = :uid';
        $params[':uid'] = $userId;
    } elseif ($view === 'seller') {
        $where[] = 'o.seller_id = :uid';
        $params[':uid'] = $userId;
    } elseif (is_admin($user) && isset($_GET['all']) && $_GET['all'] === '1') {
        $where[] = '1=1';
    } else {
        $where[] = '(o.buyer_id = :uid_b OR o.seller_id = :uid_s)';
        $params[':uid_b'] = $userId;
        $params[':uid_s'] = $userId;
    }

    if ($status !== '' && in_array($status, ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'], true)) {
        $where[] = 'o.status = :status';
        $params[':status'] = $status;
    }

    $whereSql = implode(' AND ', $where);

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM orders o WHERE {$whereSql}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $sql = "SELECT o.order_id, o.order_number, o.buyer_id, o.seller_id,
                   b.full_name AS buyer_name, s.full_name AS seller_name,
                   o.status, o.total_amount, o.currency, o.delivery_address,
                   o.delivery_phone, o.notes, o.cancelled_reason,
                   o.created_at, o.updated_at,
                   (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_count,
                   t.payment_method, t.payment_status
            FROM orders o
            INNER JOIN users b ON b.user_id = o.buyer_id
            INNER JOIN users s ON s.user_id = o.seller_id
            LEFT JOIN transactions t ON t.order_id = o.order_id
            WHERE {$whereSql}
            ORDER BY o.created_at DESC, o.order_id DESC
            LIMIT :limit OFFSET :offset";

    $stmt = $pdo->prepare($sql);
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();

    json_success(
        'Orders retrieved.',
        $stmt->fetchAll(),
        200,
        pagination_meta($total, $pg['page'], $pg['limit'])
    );
}

// POST: Create order
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$deliveryAddress = $v->requiredString($input, 'delivery_address', 'Delivery address', 5, 255);
$deliveryPhone = $v->phone($input, 'delivery_phone', false);
$notes = $v->optionalString($input, 'notes', 'Notes', 1000);
$paymentMethod = $v->enum(
    $input,
    'payment_method',
    'Payment method',
    ['cash_on_delivery', 'bank_transfer', 'esewa', 'khalti', 'other'],
    'cash_on_delivery',
    false
) ?? 'cash_on_delivery';

// Accept either items[] array OR shorthand {listing_id, quantity}
$rawItems = $input['items'] ?? null;
if (!is_array($rawItems) || empty($rawItems)) {
    if (isset($input['listing_id'], $input['quantity'])) {
        $rawItems = [['listing_id' => $input['listing_id'], 'quantity' => $input['quantity']]];
    } else {
        $v->addError('items', 'At least one order item (listing_id and quantity) is required.');
    }
}
$v->failIfInvalid();

// Validate & merge duplicate listing IDs inside the same request
$normalizedItems = [];
foreach ($rawItems as $idx => $entry) {
    if (!is_array($entry)) {
        json_error("Order item at index {$idx} must be an object.", 422, 'INVALID_ORDER_ITEM');
    }
    $lid = isset($entry['listing_id']) && is_numeric($entry['listing_id']) ? (int)$entry['listing_id'] : 0;
    $qty = isset($entry['quantity']) && is_numeric($entry['quantity']) ? round((float)$entry['quantity'], 2) : 0.0;
    if ($lid <= 0 || $qty <= 0.0) {
        json_error("Order item at index {$idx} must have positive listing_id and quantity.", 422, 'INVALID_ORDER_ITEM');
    }
    $normalizedItems[$lid] = round(($normalizedItems[$lid] ?? 0.0) + $qty, 2);
}

ksort($normalizedItems); // Deterministic lock ordering to avoid deadlocks

$pdo->beginTransaction();
try {
    $sellerId = null;
    $totalAmount = 0.0;
    $preparedItems = [];

    foreach ($normalizedItems as $listingId => $qty) {
        // Lock marketplace row first, then inventory row
        $lStmt = $pdo->prepare(
            'SELECT m.listing_id, m.inventory_id, m.seller_id, m.title,
                    m.price_per_unit, m.selling_quantity, m.min_order_quantity, m.status,
                    i.product_name, i.unit, i.quantity AS inv_qty, i.reserved_quantity AS inv_reserved,
                    i.status AS inv_status
             FROM marketplace m
             INNER JOIN inventory i ON i.inventory_id = m.inventory_id
             WHERE m.listing_id = :lid
             FOR UPDATE'
        );
        $lStmt->execute([':lid' => $listingId]);
        $row = $lStmt->fetch();

        if (!$row) {
            $pdo->rollBack();
            json_error("Marketplace listing #{$listingId} not found.", 404, 'LISTING_NOT_FOUND');
        }

        if ($row['status'] !== 'available') {
            $pdo->rollBack();
            json_error("Listing '{$row['product_name']}' is not currently available.", 422, 'LISTING_UNAVAILABLE');
        }

        $rowSellerId = (int)$row['seller_id'];
        if ($rowSellerId === $userId) {
            $pdo->rollBack();
            json_error('You cannot place an order on your own marketplace listing.', 422, 'SELF_ORDER_NOT_ALLOWED');
        }

        if ($sellerId === null) {
            $sellerId = $rowSellerId;
        } elseif ($sellerId !== $rowSellerId) {
            $pdo->rollBack();
            json_error(
                'All items in a single order must belong to the same seller. Please place separate orders per seller.',
                422,
                'MULTIPLE_SELLERS_NOT_ALLOWED'
            );
        }

        $minOrder = (float)$row['min_order_quantity'];
        $sellingQty = (float)$row['selling_quantity'];
        $availableInv = (float)$row['inv_qty'] - (float)$row['inv_reserved'];

        if ($qty < $minOrder) {
            $pdo->rollBack();
            json_error(
                "Minimum order quantity for '{$row['product_name']}' is {$minOrder} {$row['unit']}.",
                422,
                'BELOW_MIN_ORDER_QTY'
            );
        }
        if ($qty > $sellingQty || $qty > $availableInv) {
            $pdo->rollBack();
            json_error(
                "Requested quantity ({$qty}) for '{$row['product_name']}' exceeds available stock ({$sellingQty}).",
                422,
                'INSUFFICIENT_STOCK'
            );
        }

        $unitPrice = (float)$row['price_per_unit'];
        $subtotal = round($unitPrice * $qty, 2);
        $totalAmount = round($totalAmount + $subtotal, 2);

        $preparedItems[] = [
            'listing_id' => (int)$row['listing_id'],
            'inventory_id' => (int)$row['inventory_id'],
            'product_name' => (string)($row['title'] ?: $row['product_name']),
            'unit' => (string)$row['unit'],
            'quantity' => $qty,
            'unit_price' => $unitPrice,
            'subtotal' => $subtotal,
            'new_selling_qty' => round($sellingQty - $qty, 2),
        ];
    }

    $orderNumber = generate_order_number();
    $orderStmt = $pdo->prepare(
        'INSERT INTO orders (
            order_number, buyer_id, seller_id, status, total_amount, currency,
            delivery_address, delivery_phone, notes
         ) VALUES (
            :num, :buyer, :seller, "pending", :total, "NPR",
            :addr, :phone, :notes
         )'
    );
    $orderStmt->execute([
        ':num' => $orderNumber,
        ':buyer' => $userId,
        ':seller' => $sellerId,
        ':total' => $totalAmount,
        ':addr' => $deliveryAddress,
        ':phone' => $deliveryPhone,
        ':notes' => $notes,
    ]);
    $orderId = (int)$pdo->lastInsertId();

    $itemIns = $pdo->prepare(
        'INSERT INTO order_items (
            order_id, listing_id, inventory_id, product_name, unit, quantity, unit_price, subtotal
         ) VALUES (
            :oid, :lid, :iid, :pname, :unit, :qty, :price, :sub
         )'
    );
    $updMarket = $pdo->prepare(
        'UPDATE marketplace
         SET selling_quantity = :new_qty,
             status = CASE WHEN :new_qty_chk <= 0 THEN "sold" ELSE status END
         WHERE listing_id = :lid'
    );
    $updInv = $pdo->prepare(
        'UPDATE inventory
         SET reserved_quantity = reserved_quantity + :qty
         WHERE inventory_id = :iid'
    );

    foreach ($preparedItems as $item) {
        $itemIns->execute([
            ':oid' => $orderId,
            ':lid' => $item['listing_id'],
            ':iid' => $item['inventory_id'],
            ':pname' => $item['product_name'],
            ':unit' => $item['unit'],
            ':qty' => $item['quantity'],
            ':price' => $item['unit_price'],
            ':sub' => $item['subtotal'],
        ]);

        $updMarket->execute([
            ':new_qty' => $item['new_selling_qty'],
            ':new_qty_chk' => $item['new_selling_qty'],
            ':lid' => $item['listing_id'],
        ]);

        $updInv->execute([
            ':qty' => $item['quantity'],
            ':iid' => $item['inventory_id'],
        ]);
    }

    // Create offline payment tracking record (NO real payment processing!)
    $txnRef = 'TXN-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(4)));
    $pdo->prepare(
        'INSERT INTO transactions (order_id, payer_id, payee_id, amount, currency, payment_method, payment_status, reference_code)
         VALUES (:oid, :payer, :payee, :amount, "NPR", :method, "pending", :ref)'
    )->execute([
        ':oid' => $orderId,
        ':payer' => $userId,
        ':payee' => $sellerId,
        ':amount' => $totalAmount,
        ':method' => $paymentMethod,
        ':ref' => $txnRef,
    ]);

    create_notification(
        $pdo,
        (int)$sellerId,
        'order',
        "New Order Received ({$orderNumber})",
        "You have received a new order worth NPR {$totalAmount}. Please review and confirm.",
        'order',
        $orderId
    );
    create_notification(
        $pdo,
        $userId,
        'order',
        "Order Placed ({$orderNumber})",
        "Your order worth NPR {$totalAmount} has been placed successfully (payment status: pending — no online payment processed).",
        'order',
        $orderId
    );

    log_audit($pdo, $userId, 'order.created', 'order', $orderId, [
        'order_number' => $orderNumber,
        'seller_id' => $sellerId,
        'total_amount' => $totalAmount,
        'item_count' => count($preparedItems),
    ]);

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$fetchOrder = $pdo->prepare('SELECT * FROM orders WHERE order_id = :oid');
$fetchOrder->execute([':oid' => $orderId]);
$order = $fetchOrder->fetch();

$fetchItems = $pdo->prepare('SELECT * FROM order_items WHERE order_id = :oid ORDER BY order_item_id ASC');
$fetchItems->execute([':oid' => $orderId]);
$order['items'] = $fetchItems->fetchAll();

$order['payment_note'] = 'No real payment processing is performed. Transaction record is for order tracking only.';

json_success('Order placed successfully.', $order, 201);
