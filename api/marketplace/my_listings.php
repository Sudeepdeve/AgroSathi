<?php
declare(strict_types=1);

/**
 * GET /api/marketplace/my_listings.php
 * Authenticated seller views their own marketplace listings.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);
$user = require_auth($pdo);

$pg = get_pagination_params();
$sellerId = (int)$user['user_id'];

$countStmt = $pdo->prepare('SELECT COUNT(*) FROM marketplace WHERE seller_id = :sid');
$countStmt->execute([':sid' => $sellerId]);
$total = (int)$countStmt->fetchColumn();

$stmt = $pdo->prepare(
    'SELECT m.*, i.product_name, i.unit, i.quantity AS inventory_quantity,
            i.reserved_quantity, (i.quantity - i.reserved_quantity) AS available_inventory,
            i.status AS inventory_status
     FROM marketplace m
     INNER JOIN inventory i ON i.inventory_id = m.inventory_id
     WHERE m.seller_id = :sid
     ORDER BY m.updated_at DESC, m.listing_id DESC
     LIMIT :limit OFFSET :offset'
);
$stmt->bindValue(':sid', $sellerId, PDO::PARAM_INT);
$stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
$stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
$stmt->execute();

json_success(
    'Your marketplace listings retrieved.',
    $stmt->fetchAll(),
    200,
    pagination_meta($total, $pg['page'], $pg['limit'])
);
