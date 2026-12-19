<?php
declare(strict_types=1);

/**
 * GET /api/users/locations.php
 * Public reference data for Nepal's 7 provinces and 77 districts.
 */

define('AGROSATHI_SKIP_SESSION', true);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_method(['GET']);

$provinceId = isset($_GET['province_id']) ? (int)$_GET['province_id'] : null;

$provinces = $pdo->query('SELECT province_id, name, code FROM provinces ORDER BY province_id ASC')->fetchAll();

if ($provinceId !== null && $provinceId > 0) {
    $dStmt = $pdo->prepare('SELECT district_id, province_id, name FROM districts WHERE province_id = :pid ORDER BY name ASC');
    $dStmt->execute([':pid' => $provinceId]);
    $districts = $dStmt->fetchAll();
} else {
    $districts = $pdo->query('SELECT district_id, province_id, name FROM districts ORDER BY province_id ASC, name ASC')->fetchAll();
}

json_success('Locations retrieved.', [
    'provinces' => $provinces,
    'districts' => $districts,
]);
