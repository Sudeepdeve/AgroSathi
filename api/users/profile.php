<?php
declare(strict_types=1);

/**
 * GET           /api/users/profile.php   -> Retrieve own user + farmer profile
 * POST/PUT/PATCH /api/users/profile.php  -> Create or update own user contact info & farmer profile
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST', 'PUT', 'PATCH']);
$user = require_auth($pdo);
$userId = (int)$user['user_id'];

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT f.farmer_id, f.user_id, f.farm_name, f.farm_size, f.farm_size_unit,
                f.province_id, p.name AS province_name,
                f.district_id, d.name AS district_name,
                f.municipality, f.ward_no, f.address_line,
                f.latitude, f.longitude, f.farming_type, f.years_experience, f.bio,
                f.created_at, f.updated_at
         FROM farmers f
         LEFT JOIN provinces p ON p.province_id = f.province_id
         LEFT JOIN districts d ON d.district_id = f.district_id
         WHERE f.user_id = :uid
         LIMIT 1'
    );
    $stmt->execute([':uid' => $userId]);
    $profile = $stmt->fetch() ?: null;

    json_success('Profile retrieved.', [
        'user' => $user,
        'farmer_profile' => $profile,
    ]);
}

// State-changing update/create
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$fullName = array_key_exists('full_name', $input)
    ? $v->requiredString($input, 'full_name', 'Full name', 2, 100)
    : $user['full_name'];
$phone = array_key_exists('phone', $input)
    ? $v->phone($input, 'phone', false)
    : $user['phone'];

$farmName = $v->optionalString($input, 'farm_name', 'Farm name', 150);
$farmSize = $v->decimal($input, 'farm_size', 'Farm size', 0.0, 100000.0, false);
$farmSizeUnit = $v->enum($input, 'farm_size_unit', 'Farm size unit', ['ropani', 'bigha', 'kattha', 'hectare', 'acre', 'sqm'], 'ropani', false);
$provinceId = $v->positiveInt($input, 'province_id', 'Province', false);
$districtId = $v->positiveInt($input, 'district_id', 'District', false);
$municipality = $v->optionalString($input, 'municipality', 'Municipality', 150);
$wardNo = $v->optionalString($input, 'ward_no', 'Ward number', 20);
$addressLine = $v->optionalString($input, 'address_line', 'Address', 255);
$latitude = $v->decimal($input, 'latitude', 'Latitude', -90.0, 90.0, false);
$longitude = $v->decimal($input, 'longitude', 'Longitude', -180.0, 180.0, false);
$farmingType = $v->enum($input, 'farming_type', 'Farming type', ['organic', 'conventional', 'mixed', 'hydroponic'], 'conventional', false);
$yearsExperience = array_key_exists('years_experience', $input) && $input['years_experience'] !== null && $input['years_experience'] !== ''
    ? $v->decimal($input, 'years_experience', 'Years of experience', 0.0, 100.0, false)
    : null;
$bio = $v->optionalString($input, 'bio', 'Bio', 2000);
$v->failIfInvalid();

// Validate province & district consistency
if ($provinceId !== null) {
    $chk = $pdo->prepare('SELECT 1 FROM provinces WHERE province_id = :pid LIMIT 1');
    $chk->execute([':pid' => $provinceId]);
    if (!$chk->fetchColumn()) {
        json_error('Selected province does not exist.', 422, 'INVALID_PROVINCE');
    }
}
if ($districtId !== null) {
    $chk = $pdo->prepare('SELECT province_id FROM districts WHERE district_id = :did LIMIT 1');
    $chk->execute([':did' => $districtId]);
    $distProvince = $chk->fetchColumn();
    if (!$distProvince) {
        json_error('Selected district does not exist.', 422, 'INVALID_DISTRICT');
    }
    if ($provinceId !== null && (int)$distProvince !== $provinceId) {
        json_error('Selected district does not belong to the chosen province.', 422, 'LOCATION_MISMATCH');
    }
    $provinceId = (int)$distProvince;
}

$pdo->beginTransaction();
try {
    // Update safe user contact fields
    $pdo->prepare('UPDATE users SET full_name = :name, phone = :phone WHERE user_id = :uid')
        ->execute([
            ':name' => $fullName,
            ':phone' => $phone,
            ':uid' => $userId,
        ]);

    // Check if farmer profile already exists
    $existsStmt = $pdo->prepare('SELECT farmer_id FROM farmers WHERE user_id = :uid LIMIT 1');
    $existsStmt->execute([':uid' => $userId]);
    $existingFarmerId = $existsStmt->fetchColumn();

    if ($existingFarmerId) {
        $upd = $pdo->prepare(
            'UPDATE farmers SET
                farm_name = COALESCE(:farm_name, farm_name),
                farm_size = COALESCE(:farm_size, farm_size),
                farm_size_unit = COALESCE(:farm_size_unit, farm_size_unit),
                province_id = COALESCE(:province_id, province_id),
                district_id = COALESCE(:district_id, district_id),
                municipality = COALESCE(:municipality, municipality),
                ward_no = COALESCE(:ward_no, ward_no),
                address_line = COALESCE(:address_line, address_line),
                latitude = COALESCE(:latitude, latitude),
                longitude = COALESCE(:longitude, longitude),
                farming_type = COALESCE(:farming_type, farming_type),
                years_experience = COALESCE(:years_experience, years_experience),
                bio = COALESCE(:bio, bio)
             WHERE user_id = :uid'
        );
        $upd->execute([
            ':farm_name' => $farmName,
            ':farm_size' => $farmSize,
            ':farm_size_unit' => array_key_exists('farm_size_unit', $input) ? $farmSizeUnit : null,
            ':province_id' => $provinceId,
            ':district_id' => $districtId,
            ':municipality' => $municipality,
            ':ward_no' => $wardNo,
            ':address_line' => $addressLine,
            ':latitude' => $latitude,
            ':longitude' => $longitude,
            ':farming_type' => array_key_exists('farming_type', $input) ? $farmingType : null,
            ':years_experience' => $yearsExperience !== null ? (int)$yearsExperience : null,
            ':bio' => $bio,
            ':uid' => $userId,
        ]);
        $action = 'profile.updated';
    } else {
        $ins = $pdo->prepare(
            'INSERT INTO farmers (
                user_id, farm_name, farm_size, farm_size_unit, province_id, district_id,
                municipality, ward_no, address_line, latitude, longitude,
                farming_type, years_experience, bio
             ) VALUES (
                :uid, :farm_name, :farm_size, :farm_size_unit, :province_id, :district_id,
                :municipality, :ward_no, :address_line, :latitude, :longitude,
                :farming_type, :years_experience, :bio
             )'
        );
        $ins->execute([
            ':uid' => $userId,
            ':farm_name' => $farmName,
            ':farm_size' => $farmSize,
            ':farm_size_unit' => $farmSizeUnit,
            ':province_id' => $provinceId,
            ':district_id' => $districtId,
            ':municipality' => $municipality,
            ':ward_no' => $wardNo,
            ':address_line' => $addressLine,
            ':latitude' => $latitude,
            ':longitude' => $longitude,
            ':farming_type' => $farmingType,
            ':years_experience' => $yearsExperience !== null ? (int)$yearsExperience : null,
            ':bio' => $bio,
        ]);
        $action = 'profile.created';
    }

    log_audit($pdo, $userId, $action, 'farmer', $userId);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$updatedUser = fetch_safe_user($pdo, $userId);
$stmt = $pdo->prepare(
    'SELECT f.*, p.name AS province_name, d.name AS district_name
     FROM farmers f
     LEFT JOIN provinces p ON p.province_id = f.province_id
     LEFT JOIN districts d ON d.district_id = f.district_id
     WHERE f.user_id = :uid LIMIT 1'
);
$stmt->execute([':uid' => $userId]);
$updatedProfile = $stmt->fetch();

json_success(
    $action === 'profile.created' ? 'Farmer profile created.' : 'Profile updated.',
    [
        'user' => $updatedUser,
        'farmer_profile' => $updatedProfile,
    ],
    $action === 'profile.created' ? 201 : 200
);
