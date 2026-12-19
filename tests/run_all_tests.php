<?php
declare(strict_types=1);

/**
 * AgroSathi Complete Automated Backend Test Suite
 * Executes REAL HTTP calls against Apache (http://127.0.0.1/AgroSathi/api/*)
 * using isolated cookie jars for Farmer A, Farmer B, Buyer, and Admin.
 * Preserves all existing production/seed records and cleans up ONLY test-created rows.
 *
 * Usage: C:\xampp\php\php.exe C:\xampp\htdocs\AgroSathi\tests\run_all_tests.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only.');
}

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';

$baseUrl = 'http://127.0.0.1/AgroSathi';
$pdo = get_db();
$runTag = 't' . time() . '_' . random_int(100, 999);

$cookies = [
    'farmerA' => tempnam(sys_get_temp_dir(), 'ags_fa_'),
    'farmerB' => tempnam(sys_get_temp_dir(), 'ags_fb_'),
    'buyer'   => tempnam(sys_get_temp_dir(), 'ags_by_'),
    'admin'   => tempnam(sys_get_temp_dir(), 'ags_ad_'),
    'anon'    => tempnam(sys_get_temp_dir(), 'ags_an_'),
];

$csrf = ['farmerA' => '', 'farmerB' => '', 'buyer' => '', 'admin' => ''];
$cleanup = [
    'user_ids' => [],
    'article_ids' => [],
    'category_ids' => [],
];

$results = [];
$passed = 0;
$failed = 0;

function test_assert(string $module, string $name, bool $condition, string $detail = ''): void
{
    global $results, $passed, $failed;
    if ($condition) {
        $passed++;
        $status = 'PASS';
    } else {
        $failed++;
        $status = 'FAIL';
    }
    $results[] = ['module' => $module, 'test' => $name, 'status' => $status, 'detail' => $detail];
    echo "[{$status}] [{$module}] {$name}" . ($detail !== '' ? " -> {$detail}" : '') . PHP_EOL;
}

function api_call(string $method, string $path, ?string $cookieFile = null, ?array $body = null, array $headers = []): array
{
    global $baseUrl;
    $ch = curl_init($baseUrl . $path);
    $hdrs = array_merge(['Accept: application/json'], $headers);
    if ($body !== null) {
        $hdrs[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE));
    }
    $opts = [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER => true,
        CURLOPT_HTTPHEADER => $hdrs,
        CURLOPT_TIMEOUT => 15,
    ];
    if ($cookieFile !== null) {
        $opts[CURLOPT_COOKIEJAR] = $cookieFile;
        $opts[CURLOPT_COOKIEFILE] = $cookieFile;
    }
    curl_setopt_array($ch, $opts);
    $raw = (string)curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $headerSize = (int)curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    $err = curl_error($ch);
    curl_close($ch);

    $bodyStr = substr($raw, $headerSize);
    $json = json_decode($bodyStr, true);
    return [
        'code' => $code,
        'headers' => substr($raw, 0, $headerSize),
        'body' => $bodyStr,
        'json' => is_array($json) ? $json : null,
        'error' => $err,
    ];
}

function csrf_hdr(string $token): array
{
    return $token !== '' ? ["X-CSRF-Token: {$token}"] : [];
}

try {
    echo "==========================================================" . PHP_EOL;
    echo " AGROSATHI AUTOMATED BACKEND TEST SUITE ({$runTag})" . PHP_EOL;
    echo "==========================================================" . PHP_EOL;

    // ------------------------------------------------------------------
    // 1. HEALTH & SECURITY ACCESS CONTROLS
    // ------------------------------------------------------------------
    $h = api_call('GET', '/api/health.php');
    $dbTime = strtotime((string)($h['json']['data']['database_time'] ?? ''));
    $phpTime = strtotime((string)($h['json']['data']['server_time'] ?? ''));
    $skew = abs($dbTime - $phpTime);
    test_assert('Health', 'GET /api/health.php operational', $h['code'] === 200 && ($h['json']['success'] ?? false) === true, "HTTP {$h['code']}");
    test_assert('Health', 'PHP and MySQL clocks synchronized', $skew <= 5, "skew={$skew}s");

    $sec1 = api_call('GET', '/config/database.php');
    $sec2 = api_call('GET', '/includes/auth.php');
    $sec3 = api_call('GET', '/database/agrosathi_db.sql');
    $sec4 = api_call('GET', '/.env.example');
    test_assert('Security', '.htaccess blocks /config/database.php', $sec1['code'] === 403, "HTTP {$sec1['code']}");
    test_assert('Security', '.htaccess blocks /includes/auth.php', $sec2['code'] === 403, "HTTP {$sec2['code']}");
    test_assert('Security', '.htaccess blocks /database/agrosathi_db.sql', $sec3['code'] === 403, "HTTP {$sec3['code']}");
    test_assert('Security', '.htaccess blocks /.env.example', $sec4['code'] === 403, "HTTP {$sec4['code']}");

    // ------------------------------------------------------------------
    // 2. AUTHENTICATION & AUTHORIZATION
    // ------------------------------------------------------------------
    $faEmail = "farmer_a_{$runTag}@example.com";
    $fbEmail = "farmer_b_{$runTag}@example.com";
    $byEmail = "buyer_{$runTag}@example.com";
    $adEmail = "admin_{$runTag}@example.com";
    $pw = 'AgroTest123';

    $regA = api_call('POST', '/api/auth/register.php', $cookies['farmerA'], [
        'full_name' => 'राम बहादुर किसान',
        'email' => $faEmail,
        'phone' => '9801112233',
        'password' => $pw,
        'password_confirmation' => $pw,
        'role' => 'farmer',
    ]);
    $faId = (int)($regA['json']['data']['user']['user_id'] ?? 0);
    if ($faId > 0) $cleanup['user_ids'][] = $faId;
    $csrf['farmerA'] = (string)($regA['json']['data']['csrf_token'] ?? '');
    test_assert('Auth', 'Register Farmer A (with Nepali Unicode)', $regA['code'] === 201 && $faId > 0, "HTTP {$regA['code']}");
    test_assert('Security', 'Register response never exposes password_hash', !isset($regA['json']['data']['user']['password_hash']) && !str_contains($regA['body'], 'password_hash'));

    // Verify DB stores bcrypt hash (not plain text)
    $hashRow = $pdo->prepare('SELECT password_hash FROM users WHERE user_id = :uid');
    $hashRow->execute([':uid' => $faId]);
    $storedHash = (string)$hashRow->fetchColumn();
    test_assert('Security', 'Password hashed securely in DB', $storedHash !== $pw && password_verify($pw, $storedHash));

    // Duplicate registration
    $dupReg = api_call('POST', '/api/auth/register.php', $cookies['anon'], [
        'full_name' => 'Duplicate Farmer',
        'email' => $faEmail,
        'password' => $pw,
        'role' => 'farmer',
    ]);
    test_assert('Auth', 'Duplicate email registration rejected (409)', $dupReg['code'] === 409, "HTTP {$dupReg['code']}");

    // Attempt self-register as admin
    $adminSelfReg = api_call('POST', '/api/auth/register.php', $cookies['anon'], [
        'full_name' => 'Sneaky Admin',
        'email' => "sneaky_{$runTag}@example.com",
        'password' => $pw,
        'role' => 'admin',
    ]);
    test_assert('Security', 'Self-registration as admin blocked (422)', $adminSelfReg['code'] === 422, "HTTP {$adminSelfReg['code']}");

    // Register Farmer B & Buyer
    $regB = api_call('POST', '/api/auth/register.php', $cookies['farmerB'], [
        'full_name' => 'Sita Farmer B',
        'email' => $fbEmail,
        'phone' => '9802223344',
        'password' => $pw,
        'role' => 'farmer',
    ]);
    $fbId = (int)($regB['json']['data']['user']['user_id'] ?? 0);
    if ($fbId > 0) $cleanup['user_ids'][] = $fbId;
    $csrf['farmerB'] = (string)($regB['json']['data']['csrf_token'] ?? '');
    test_assert('Auth', 'Register Farmer B', $regB['code'] === 201 && $fbId > 0);

    $regBuyer = api_call('POST', '/api/auth/register.php', $cookies['buyer'], [
        'full_name' => 'Hari Buyer',
        'email' => $byEmail,
        'phone' => '9803334455',
        'password' => $pw,
        'role' => 'buyer',
    ]);
    $buyerId = (int)($regBuyer['json']['data']['user']['user_id'] ?? 0);
    if ($buyerId > 0) $cleanup['user_ids'][] = $buyerId;
    $csrf['buyer'] = (string)($regBuyer['json']['data']['csrf_token'] ?? '');
    test_assert('Auth', 'Register Buyer', $regBuyer['code'] === 201 && $buyerId > 0);

    // Invalid login
    $badLogin = api_call('POST', '/api/auth/login.php', $cookies['anon'], [
        'email' => $faEmail,
        'password' => 'WrongPass999',
    ]);
    test_assert('Auth', 'Invalid login rejected (401)', $badLogin['code'] === 401, "HTTP {$badLogin['code']}");

    // Logout & re-login Farmer A to verify persistence
    $logoutA = api_call('POST', '/api/auth/logout.php', $cookies['farmerA'], [], csrf_hdr($csrf['farmerA']));
    test_assert('Auth', 'Logout succeeds (200)', $logoutA['code'] === 200);
    $meAfterOut = api_call('GET', '/api/auth/me.php', $cookies['farmerA']);
    test_assert('Auth', 'Unauthenticated /api/auth/me.php rejected (401)', $meAfterOut['code'] === 401);

    $loginA = api_call('POST', '/api/auth/login.php', $cookies['farmerA'], [
        'email' => $faEmail,
        'password' => $pw,
    ]);
    $csrf['farmerA'] = (string)($loginA['json']['data']['csrf_token'] ?? '');
    test_assert('Auth', 'Login Farmer A succeeds (200)', $loginA['code'] === 200 && $csrf['farmerA'] !== '');

    $meA = api_call('GET', '/api/auth/me.php', $cookies['farmerA']);
    test_assert('Session', 'Session persists on /api/auth/me.php', $meA['code'] === 200 && (int)($meA['json']['data']['user']['user_id'] ?? 0) === $faId);

    // ------------------------------------------------------------------
    // 3. FARMER PROFILE & LOCATIONS
    // ------------------------------------------------------------------
    $locs = api_call('GET', '/api/users/locations.php?province_id=3');
    test_assert('Profile', 'Locations returns provinces & Bagmati districts', $locs['code'] === 200 && count($locs['json']['data']['provinces'] ?? []) === 7 && count($locs['json']['data']['districts'] ?? []) === 13);

    // CSRF block check
    $noCsrf = api_call('PUT', '/api/users/profile.php', $cookies['farmerA'], ['farm_name' => 'No CSRF Farm']);
    test_assert('Security', 'State-changing request without CSRF blocked (403)', $noCsrf['code'] === 403, "HTTP {$noCsrf['code']}");

    // Province/District mismatch check (Province 1 Koshi + District 23 Kathmandu)
    $badLoc = api_call('PUT', '/api/users/profile.php', $cookies['farmerA'], [
        'province_id' => 1,
        'district_id' => 23,
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Profile', 'Province/district mismatch rejected (422)', $badLoc['code'] === 422, "HTTP {$badLoc['code']}");

    // Valid profile update
    $updProf = api_call('PUT', '/api/users/profile.php', $cookies['farmerA'], [
        'full_name' => 'राम बहादुर किसान',
        'phone' => '9841001122',
        'farm_name' => 'Everest Organic Farm',
        'farm_size' => 12.5,
        'farm_size_unit' => 'ropani',
        'province_id' => 3,
        'district_id' => 27,
        'municipality' => 'Bharatpur',
        'farming_type' => 'organic',
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Profile', 'Update farmer profile succeeds (200)', $updProf['code'] === 200 && ($updProf['json']['data']['farmer_profile']['farm_name'] ?? '') === 'Everest Organic Farm');

    $getProf = api_call('GET', '/api/users/profile.php', $cookies['farmerA']);
    test_assert('Profile', 'Retrieve updated profile persists', $getProf['code'] === 200 && ($getProf['json']['data']['farmer_profile']['district_name'] ?? '') === 'Chitwan');

    // ------------------------------------------------------------------
    // 4. INVENTORY CRUD & OWNERSHIP
    // ------------------------------------------------------------------
    $meta = api_call('GET', '/api/inventory/meta.php');
    test_assert('Inventory', 'Metadata returns categories & units', $meta['code'] === 200 && count($meta['json']['data']['categories'] ?? []) >= 5 && count($meta['json']['data']['units'] ?? []) >= 5);

    // Invalid negative quantity
    $badInv = api_call('POST', '/api/inventory/index.php', $cookies['farmerA'], [
        'product_name' => 'Bad Qty',
        'quantity' => -5,
        'unit' => 'kg',
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Inventory', 'Negative quantity rejected (422)', $badInv['code'] === 422, "HTTP {$badInv['code']}");

    // Create inventory item
    $invAdd = api_call('POST', '/api/inventory/index.php', $cookies['farmerA'], [
        'product_name' => "Organic Tomato {$runTag}",
        'category_id' => 2,
        'unit_id' => 1,
        'quantity' => 100,
        'description' => 'Fresh Chitwan tunnel tomatoes',
    ], csrf_hdr($csrf['farmerA']));
    $invId = (int)($invAdd['json']['data']['inventory_id'] ?? 0);
    test_assert('Inventory', 'Add inventory item (201)', $invAdd['code'] === 201 && $invId > 0, "id={$invId}");

    // Search & filter
    $invList = api_call('GET', "/api/inventory/index.php?search={$runTag}&status=in_stock", $cookies['farmerA']);
    test_assert('Inventory', 'Search & filter own inventory', $invList['code'] === 200 && count($invList['json']['data'] ?? []) === 1);

    // Ownership enforcement: Farmer B cannot read, update, or delete Farmer A's inventory
    $bRead = api_call('GET', "/api/inventory/detail.php?id={$invId}", $cookies['farmerB']);
    $bUpd = api_call('PUT', "/api/inventory/detail.php?id={$invId}", $cookies['farmerB'], ['quantity' => 1], csrf_hdr($csrf['farmerB']));
    $bDel = api_call('DELETE', "/api/inventory/detail.php?id={$invId}", $cookies['farmerB'], [], csrf_hdr($csrf['farmerB']));
    test_assert('Inventory', 'Ownership: Farmer B cannot read Farmer A item (403)', $bRead['code'] === 403);
    test_assert('Inventory', 'Ownership: Farmer B cannot update Farmer A item (403)', $bUpd['code'] === 403);
    test_assert('Inventory', 'Ownership: Farmer B cannot delete Farmer A item (403)', $bDel['code'] === 403);

    // Update inventory quantity
    $invUpd = api_call('PUT', "/api/inventory/detail.php?id={$invId}", $cookies['farmerA'], ['quantity' => 80], csrf_hdr($csrf['farmerA']));
    test_assert('Inventory', 'Update own inventory quantity (200)', $invUpd['code'] === 200 && (float)($invUpd['json']['data']['quantity'] ?? 0) === 80.0);

    // Create & delete a disposable inventory item
    $invTmp = api_call('POST', '/api/inventory/index.php', $cookies['farmerA'], [
        'product_name' => 'Temp Item',
        'unit' => 'kg',
        'quantity' => 5,
    ], csrf_hdr($csrf['farmerA']));
    $tmpInvId = (int)($invTmp['json']['data']['inventory_id'] ?? 0);
    test_assert('Inventory', 'Low-stock auto status computed', ($invTmp['json']['data']['status'] ?? '') === 'low_stock');
    $invDel = api_call('DELETE', "/api/inventory/detail.php?id={$tmpInvId}", $cookies['farmerA'], [], csrf_hdr($csrf['farmerA']));
    test_assert('Inventory', 'Delete own unused inventory item (200)', $invDel['code'] === 200);

    // ------------------------------------------------------------------
    // 5. MARKETPLACE CRUD & VALIDATION
    // ------------------------------------------------------------------
    // Selling quantity exceeds available inventory (120 > 80)
    $badList = api_call('POST', '/api/marketplace/index.php', $cookies['farmerA'], [
        'inventory_id' => $invId,
        'price_per_unit' => 95,
        'selling_quantity' => 120,
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Marketplace', 'Exceeding available inventory rejected (422)', $badList['code'] === 422, "HTTP {$badList['code']}");

    // Farmer B tries to list Farmer A's inventory
    $bList = api_call('POST', '/api/marketplace/index.php', $cookies['farmerB'], [
        'inventory_id' => $invId,
        'price_per_unit' => 95,
        'selling_quantity' => 10,
    ], csrf_hdr($csrf['farmerB']));
    test_assert('Marketplace', 'Cannot list another user inventory (403)', $bList['code'] === 403);

    // Valid listing
    $newList = api_call('POST', '/api/marketplace/index.php', $cookies['farmerA'], [
        'inventory_id' => $invId,
        'title' => "Fresh Organic Tomato {$runTag}",
        'price_per_unit' => 90,
        'selling_quantity' => 50,
        'min_order_quantity' => 2,
        'location_note' => 'Bharatpur, Chitwan',
    ], csrf_hdr($csrf['farmerA']));
    $listingId = (int)($newList['json']['data']['listing_id'] ?? 0);
    test_assert('Marketplace', 'Create valid listing (201)', $newList['code'] === 201 && $listingId > 0, "id={$listingId}");

    // Duplicate listing for same inventory rejected
    $dupList = api_call('POST', '/api/marketplace/index.php', $cookies['farmerA'], [
        'inventory_id' => $invId,
        'price_per_unit' => 90,
        'selling_quantity' => 10,
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Marketplace', 'Duplicate listing for same inventory rejected (409)', $dupList['code'] === 409);

    // Public search & filter
    $pubList = api_call('GET', "/api/marketplace/index.php?search={$runTag}&min_price=80&max_price=100");
    test_assert('Marketplace', 'Public search & price filter works', $pubList['code'] === 200 && count($pubList['json']['data'] ?? []) === 1);

    // Seller views own listings & updates price
    $myListings = api_call('GET', '/api/marketplace/my_listings.php', $cookies['farmerA']);
    test_assert('Marketplace', 'Seller my_listings.php returns listing', $myListings['code'] === 200 && count($myListings['json']['data'] ?? []) >= 1);

    $updList = api_call('PUT', "/api/marketplace/detail.php?id={$listingId}", $cookies['farmerA'], [
        'price_per_unit' => 95,
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Marketplace', 'Seller updates listing price (200)', $updList['code'] === 200 && (float)($updList['json']['data']['price_per_unit'] ?? 0) === 95.0);

    // ------------------------------------------------------------------
    // 6. ORDERS & TRANSACTIONAL INVENTORY CONSISTENCY
    // ------------------------------------------------------------------
    // Farmer A tries to buy own listing
    $selfOrd = api_call('POST', '/api/orders/index.php', $cookies['farmerA'], [
        'listing_id' => $listingId,
        'quantity' => 5,
        'delivery_address' => 'Bharatpur Ward 10',
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Orders', 'Self-order rejected (422)', $selfOrd['code'] === 422);

    // Buyer tries to oversell (60 > 50)
    $overOrd = api_call('POST', '/api/orders/index.php', $cookies['buyer'], [
        'listing_id' => $listingId,
        'quantity' => 60,
        'delivery_address' => 'Kathmandu Baneshwor',
    ], csrf_hdr($csrf['buyer']));
    test_assert('Orders', 'Overselling rejected (422)', $overOrd['code'] === 422);

    // Buyer creates Order 1 (15 kg) then cancels it -> inventory must return to original 80 / 0 reserved / 50 listed
    $ord1 = api_call('POST', '/api/orders/index.php', $cookies['buyer'], [
        'items' => [['listing_id' => $listingId, 'quantity' => 15]],
        'delivery_address' => 'Kathmandu New Baneshwor',
        'delivery_phone' => '9803334455',
    ], csrf_hdr($csrf['buyer']));
    $ord1Id = (int)($ord1['json']['data']['order_id'] ?? 0);
    test_assert('Orders', 'Order 1 created (201, total=1425 NPR)', $ord1['code'] === 201 && (float)($ord1['json']['data']['total_amount'] ?? 0) === 1425.0);

    $chkRes1 = $pdo->prepare('SELECT i.quantity, i.reserved_quantity, m.selling_quantity FROM inventory i INNER JOIN marketplace m ON m.inventory_id = i.inventory_id WHERE i.inventory_id = :id');
    $chkRes1->execute([':id' => $invId]);
    $state1 = $chkRes1->fetch();
    test_assert('Orders', 'Order creation reserves inventory & deducts listing qty', (float)$state1['quantity'] === 80.0 && (float)$state1['reserved_quantity'] === 15.0 && (float)$state1['selling_quantity'] === 35.0);

    // Farmer B cannot view Buyer/Farmer A order
    $bOrdView = api_call('GET', "/api/orders/detail.php?id={$ord1Id}", $cookies['farmerB']);
    test_assert('Orders', 'Unauthorized third party blocked from order (403)', $bOrdView['code'] === 403);

    // Buyer cancels Order 1
    $cancel1 = api_call('PUT', '/api/orders/status.php', $cookies['buyer'], [
        'order_id' => $ord1Id,
        'status' => 'cancelled',
        'cancelled_reason' => 'Testing cancellation rollback',
    ], csrf_hdr($csrf['buyer']));
    test_assert('Orders', 'Buyer cancels pending order (200)', $cancel1['code'] === 200);

    $chkRes1->execute([':id' => $invId]);
    $stateAfterCancel = $chkRes1->fetch();
    test_assert('Orders', 'Cancellation restores listing & releases reserved qty', (float)$stateAfterCancel['quantity'] === 80.0 && (float)$stateAfterCancel['reserved_quantity'] === 0.0 && (float)$stateAfterCancel['selling_quantity'] === 50.0);

    // Buyer creates Order 2 (20 kg) -> Seller fulfills through delivered
    $ord2 = api_call('POST', '/api/orders/index.php', $cookies['buyer'], [
        'listing_id' => $listingId,
        'quantity' => 20,
        'delivery_address' => 'Lalitpur Patan',
    ], csrf_hdr($csrf['buyer']));
    $ord2Id = (int)($ord2['json']['data']['order_id'] ?? 0);
    test_assert('Orders', 'Order 2 created (201)', $ord2['code'] === 201 && $ord2Id > 0);

    // Buyer tries to mark confirmed (must be forbidden!)
    $buyerConfirm = api_call('PUT', '/api/orders/status.php', $cookies['buyer'], ['order_id' => $ord2Id, 'status' => 'confirmed'], csrf_hdr($csrf['buyer']));
    test_assert('Orders', 'Buyer cannot confirm order (403)', $buyerConfirm['code'] === 403);

    // Seller transitions pending -> confirmed -> processing -> shipped -> delivered
    foreach (['confirmed', 'processing', 'shipped', 'delivered'] as $st) {
        $tr = api_call('PUT', '/api/orders/status.php', $cookies['farmerA'], ['order_id' => $ord2Id, 'status' => $st], csrf_hdr($csrf['farmerA']));
        test_assert('Orders', "Seller transitions order to {$st}", $tr['code'] === 200 && ($tr['json']['data']['status'] ?? '') === $st);
    }

    $chkRes1->execute([':id' => $invId]);
    $stateDelivered = $chkRes1->fetch();
    test_assert('Orders', 'Delivered order atomically deducts inventory (80->60, res=0, listed=30)', (float)$stateDelivered['quantity'] === 60.0 && (float)$stateDelivered['reserved_quantity'] === 0.0 && (float)$stateDelivered['selling_quantity'] === 30.0);

    // Buyer & Seller order lists
    $buyerOrds = api_call('GET', '/api/orders/index.php?view=buyer', $cookies['buyer']);
    $sellerOrds = api_call('GET', '/api/orders/index.php?view=seller', $cookies['farmerA']);
    test_assert('Orders', 'Buyer retrieves buyer orders', $buyerOrds['code'] === 200 && count($buyerOrds['json']['data'] ?? []) === 2);
    test_assert('Orders', 'Seller retrieves seller orders', $sellerOrds['code'] === 200 && count($sellerOrds['json']['data'] ?? []) === 2);

    // ------------------------------------------------------------------
    // 7. AGRICULTURE INFORMATION & CROPS
    // ------------------------------------------------------------------
    $cats = api_call('GET', '/api/agriculture/categories.php');
    $arts = api_call('GET', '/api/agriculture/articles.php?search=soil');
    $crops = api_call('GET', '/api/agriculture/crops.php');
    test_assert('Agriculture', 'List agriculture categories', $cats['code'] === 200 && count($cats['json']['data'] ?? []) >= 5);
    test_assert('Agriculture', 'Search articles distinguishes sample vs official', $arts['code'] === 200 && isset($arts['json']['data'][0]['verification_label']));
    test_assert('Agriculture', 'Crops reference data retrieved', $crops['code'] === 200 && count($crops['json']['data'] ?? []) >= 5);

    $farmerPostArt = api_call('POST', '/api/agriculture/articles.php', $cookies['farmerA'], [
        'category_id' => 1,
        'title' => 'Unauthorized',
        'content' => 'Should be forbidden for farmers.',
    ], csrf_hdr($csrf['farmerA']));
    test_assert('Agriculture', 'Non-admin cannot create article (403)', $farmerPostArt['code'] === 403);

    // ------------------------------------------------------------------
    // 8. IOT MONITORING & BLYNK DEMO MODE
    // ------------------------------------------------------------------
    $bStatus = api_call('GET', '/api/monitoring/blynk_status.php', $cookies['farmerA']);
    test_assert('IoT', 'Blynk status returns DEMO MODE & hides tokens', $bStatus['code'] === 200 && ($bStatus['json']['data']['demo_mode'] ?? false) === true && ($bStatus['json']['data']['token_exposed'] ?? true) === false);

    $regDev = api_call('POST', '/api/monitoring/devices.php', $cookies['farmerA'], [
        'device_name' => "Field Sensor {$runTag}",
        'device_type' => 'multi_sensor',
        'data_source' => 'blynk',
        'location_label' => 'Plot A',
        'blynk_pin_map' => ['soil_moisture' => 'V0', 'temperature' => 'V1', 'humidity' => 'V2', 'soil_ph' => 'V3', 'water_level' => 'V4', 'light_intensity' => 'V5'],
    ], csrf_hdr($csrf['farmerA']));
    $devId = (int)($regDev['json']['data']['device_id'] ?? 0);
    $devKey = (string)($regDev['json']['data']['device_api_key'] ?? '');
    test_assert('IoT', 'Register IoT device returns API key once (201)', $regDev['code'] === 201 && $devId > 0 && str_starts_with($devKey, 'ags_dev_'));

    // Invalid sensor value (> 100% humidity)
    $badRead = api_call('POST', '/api/monitoring/readings.php', null, [
        'humidity' => 150,
    ], ["X-Device-Key: {$devKey}"]);
    test_assert('IoT', 'Out-of-range sensor reading rejected (422)', $badRead['code'] === 422);

    // Valid reading via Device API Key (low moisture triggers alert notification!)
    $okRead = api_call('POST', '/api/monitoring/readings.php', null, [
        'soil_moisture' => 20.5,
        'temperature' => 26.2,
        'humidity' => 62.0,
        'soil_ph' => 6.4,
        'water_level' => 35.0,
        'light_intensity' => 41000.0,
    ], ["X-Device-Key: {$devKey}"]);
    test_assert('IoT', 'Ingest reading via X-Device-Key (201)', $okRead['code'] === 201);

    // Blynk DEMO sync
    $sync = api_call('POST', '/api/monitoring/blynk_sync.php', $cookies['farmerA'], [
        'device_id' => $devId,
    ], csrf_hdr($csrf['farmerA']));
    test_assert('IoT', 'Blynk sync runs transparently in DEMO MODE', $sync['code'] === 201 && ($sync['json']['data']['is_demo'] ?? false) === true && ($sync['json']['data']['source'] ?? '') === 'demo');

    // Cross-user reading access blocked
    $bDevRead = api_call('GET', "/api/monitoring/readings.php?device_id={$devId}", $cookies['farmerB']);
    test_assert('IoT', 'Farmer B cannot view Farmer A readings (403)', $bDevRead['code'] === 403);

    // Owner retrieves history & summary
    $hist = api_call('GET', "/api/monitoring/readings.php?device_id={$devId}", $cookies['farmerA']);
    test_assert('IoT', 'Owner retrieves sensor history & summary', $hist['code'] === 200 && count($hist['json']['data'] ?? []) === 2 && isset($hist['json']['meta']['summary']['avg_soil_moisture']));

    // ------------------------------------------------------------------
    // 9. NOTIFICATIONS
    // ------------------------------------------------------------------
    $notifs = api_call('GET', '/api/notifications/index.php', $cookies['farmerA']);
    $unreadBefore = (int)($notifs['json']['meta']['unread_count'] ?? 0);
    $firstNid = (int)($notifs['json']['data'][0]['notification_id'] ?? 0);
    test_assert('Notifications', 'Retrieve notifications with unread count', $notifs['code'] === 200 && $unreadBefore >= 2 && $firstNid > 0, "unread={$unreadBefore}");

    $readOne = api_call('POST', '/api/notifications/read.php', $cookies['farmerA'], ['notification_id' => $firstNid], csrf_hdr($csrf['farmerA']));
    test_assert('Notifications', 'Mark single notification as read', $readOne['code'] === 200 && (int)($readOne['json']['data']['unread_count'] ?? 99) === $unreadBefore - 1);

    $readAll = api_call('POST', '/api/notifications/read.php', $cookies['farmerA'], ['mark_all' => true], csrf_hdr($csrf['farmerA']));
    test_assert('Notifications', 'Mark all notifications as read', $readAll['code'] === 200 && (int)($readAll['json']['data']['unread_count'] ?? 99) === 0);

    // ------------------------------------------------------------------
    // 10. ADMIN AUTHORIZATION & MANAGEMENT
    // ------------------------------------------------------------------
    $nonAdminDash = api_call('GET', '/api/admin/dashboard.php', $cookies['farmerA']);
    test_assert('Admin', 'Farmer blocked from admin dashboard (403)', $nonAdminDash['code'] === 403);

    // Create temporary admin user in DB for test verification only
    $adminRoleId = (int)$pdo->query('SELECT role_id FROM roles WHERE role_name = "admin" LIMIT 1')->fetchColumn();
    $adminHash = password_hash($pw, PASSWORD_DEFAULT);
    $pdo->prepare('INSERT INTO users (role_id, full_name, email, password_hash, status) VALUES (:rid, :name, :email, :hash, "active")')
        ->execute([':rid' => $adminRoleId, ':name' => 'Temp Test Admin', ':email' => $adEmail, ':hash' => $adminHash]);
    $adminId = (int)$pdo->lastInsertId();
    $cleanup['user_ids'][] = $adminId;

    $adLogin = api_call('POST', '/api/auth/login.php', $cookies['admin'], ['email' => $adEmail, 'password' => $pw]);
    $csrf['admin'] = (string)($adLogin['json']['data']['csrf_token'] ?? '');
    test_assert('Admin', 'Admin login succeeds (200)', $adLogin['code'] === 200);

    $adDash = api_call('GET', '/api/admin/dashboard.php', $cookies['admin']);
    test_assert('Admin', 'Admin dashboard returns stats', $adDash['code'] === 200 && isset($adDash['json']['data']['users']['total']));

    $adUsers = api_call('GET', '/api/admin/users.php', $cookies['admin']);
    test_assert('Admin', 'Admin lists users without password_hash', $adUsers['code'] === 200 && !str_contains($adUsers['body'], 'password_hash'));

    // Admin creates verified official announcement & deletes it later
    $adArt = api_call('POST', '/api/admin/articles.php', $cookies['admin'], [
        'category_id' => 6,
        'title' => "Official Test Notice {$runTag}",
        'content' => 'Temporary automated test announcement verifying official flag rules.',
        'content_type' => 'official_announcement',
        'is_verified_official' => true,
        'source_name' => 'Test Verification Source',
        'source_url' => 'https://moald.gov.np',
    ], csrf_hdr($csrf['admin']));
    $testArtId = (int)($adArt['json']['data']['article_id'] ?? 0);
    if ($testArtId > 0) $cleanup['article_ids'][] = $testArtId;
    test_assert('Admin', 'Admin creates verified official announcement (201)', $adArt['code'] === 201 && $testArtId > 0);

    $adLogs = api_call('GET', '/api/admin/logs.php', $cookies['admin']);
    $adDevLogs = api_call('GET', '/api/admin/logs.php?type=device', $cookies['admin']);
    test_assert('Admin', 'Admin views audit logs', $adLogs['code'] === 200 && count($adLogs['json']['data'] ?? []) > 0);
    test_assert('Admin', 'Admin views device activity logs', $adDevLogs['code'] === 200 && count($adDevLogs['json']['data'] ?? []) > 0);

    // SQL Injection probe check (search param)
    $sqli = api_call('GET', "/api/marketplace/index.php?search=" . urlencode("' OR 1=1 -- "));
    test_assert('Security', 'SQL injection probe in search returns safe empty set', $sqli['code'] === 200 && count($sqli['json']['data'] ?? []) === 0);

} finally {
    // Clean up ONLY rows created by this test run (preserve seed/existing records!)
    foreach ($cleanup['article_ids'] as $aid) {
        $pdo->prepare('DELETE FROM agriculture_articles WHERE article_id = :id')->execute([':id' => $aid]);
    }
    if (!empty($cleanup['user_ids'])) {
        $in = implode(',', array_map('intval', $cleanup['user_ids']));
        // Delete dependent records in FK-safe order
        $pdo->exec("DELETE FROM transactions WHERE payer_id IN ({$in}) OR payee_id IN ({$in})");
        $pdo->exec("DELETE FROM orders WHERE buyer_id IN ({$in}) OR seller_id IN ({$in})");
        $pdo->exec("DELETE FROM audit_logs WHERE user_id IN ({$in})");
        $pdo->exec("DELETE FROM users WHERE user_id IN ({$in})");
    }
    foreach ($cookies as $cf) {
        @unlink($cf);
    }
}

echo PHP_EOL . "==========================================================" . PHP_EOL;
echo " TOTAL: " . ($passed + $failed) . " | PASSED: {$passed} | FAILED: {$failed}" . PHP_EOL;
echo "==========================================================" . PHP_EOL;

file_put_contents(__DIR__ . '/last_test_results.json', json_encode([
    'run_tag' => $runTag,
    'ran_at' => date('Y-m-d H:i:s'),
    'total' => $passed + $failed,
    'passed' => $passed,
    'failed' => $failed,
    'results' => $results,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

exit($failed > 0 ? 1 : 0);
