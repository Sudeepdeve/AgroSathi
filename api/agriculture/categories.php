<?php
declare(strict_types=1);

/**
 * GET        /api/agriculture/categories.php -> Public list of agriculture categories
 * POST/PUT/DELETE (admin only)               -> Manage categories
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST', 'PUT', 'DELETE']);

if ($method === 'GET') {
    $includeInactive = false;
    $viewer = current_user($pdo);
    if ($viewer !== null && is_admin($viewer) && isset($_GET['all']) && $_GET['all'] === '1') {
        $includeInactive = true;
    }

    $where = $includeInactive ? '1=1' : 'c.is_active = 1';
    $sql = "SELECT c.category_id, c.name, c.name_ne, c.slug, c.description, c.is_active,
                   COUNT(a.article_id) AS article_count
            FROM agriculture_categories c
            LEFT JOIN agriculture_articles a ON a.category_id = c.category_id AND a.status = 'published'
            WHERE {$where}
            GROUP BY c.category_id
            ORDER BY c.name ASC";
    $rows = $pdo->query($sql)->fetchAll();

    json_success('Agriculture categories retrieved.', $rows);
}

$admin = require_admin($pdo);
$input = get_json_input();
csrf_verify_request($input);

if ($method === 'POST') {
    $v = new Validator();
    $name = $v->requiredString($input, 'name', 'Category name', 2, 120);
    $nameNe = $v->optionalString($input, 'name_ne', 'Nepali name', 120);
    $description = $v->optionalString($input, 'description', 'Description', 255);
    $v->failIfInvalid();

    $slug = slugify($name);
    $stmt = $pdo->prepare(
        'INSERT INTO agriculture_categories (name, name_ne, slug, description, is_active)
         VALUES (:name, :name_ne, :slug, :desc, 1)'
    );
    try {
        $stmt->execute([
            ':name' => $name,
            ':name_ne' => $nameNe,
            ':slug' => $slug,
            ':desc' => $description,
        ]);
    } catch (PDOException $e) {
        if ((string)$e->getCode() === '23000') {
            json_error('An agriculture category with this name already exists.', 409, 'CATEGORY_EXISTS');
        }
        throw $e;
    }

    $catId = (int)$pdo->lastInsertId();
    log_audit($pdo, (int)$admin['user_id'], 'agri_category.created', 'agriculture_category', $catId, ['name' => $name]);
    json_success('Agriculture category created.', ['category_id' => $catId, 'name' => $name, 'slug' => $slug], 201);
}

$categoryId = get_int_param('id', $input) ?? get_int_param('category_id', $input);
if ($categoryId === null) {
    json_error('Valid category id is required.', 400, 'MISSING_ID');
}

if ($method === 'DELETE') {
    $chk = $pdo->prepare('SELECT COUNT(*) FROM agriculture_articles WHERE category_id = :id');
    $chk->execute([':id' => $categoryId]);
    if ((int)$chk->fetchColumn() > 0) {
        json_error('Cannot delete a category that contains articles. Deactivate it instead.', 409, 'CATEGORY_IN_USE');
    }
    $pdo->prepare('DELETE FROM agriculture_categories WHERE category_id = :id')->execute([':id' => $categoryId]);
    log_audit($pdo, (int)$admin['user_id'], 'agri_category.deleted', 'agriculture_category', $categoryId);
    json_success('Agriculture category deleted.');
}

// PUT update
$v = new Validator();
$name = $v->optionalString($input, 'name', 'Category name', 120);
$nameNe = $v->optionalString($input, 'name_ne', 'Nepali name', 120);
$description = $v->optionalString($input, 'description', 'Description', 255);
$isActive = array_key_exists('is_active', $input) ? (int)(bool)$input['is_active'] : null;
$v->failIfInvalid();

$upd = $pdo->prepare(
    'UPDATE agriculture_categories SET
        name = COALESCE(:name, name),
        name_ne = COALESCE(:name_ne, name_ne),
        description = COALESCE(:desc, description),
        is_active = COALESCE(:active, is_active)
     WHERE category_id = :id'
);
$upd->execute([
    ':name' => $name,
    ':name_ne' => $nameNe,
    ':desc' => $description,
    ':active' => $isActive,
    ':id' => $categoryId,
]);
log_audit($pdo, (int)$admin['user_id'], 'agri_category.updated', 'agriculture_category', $categoryId);
json_success('Agriculture category updated.');
