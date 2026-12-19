<?php
declare(strict_types=1);

/**
 * GET  /api/agriculture/articles.php  -> Public search/filter agriculture articles
 * POST /api/agriculture/articles.php  -> Create article (admin only)
 *
 * Clearly distinguishes sample educational content from verified official government announcements.
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'POST']);

if ($method === 'GET') {
    $pg = get_pagination_params();
    $viewer = current_user($pdo);
    $admin = $viewer !== null && is_admin($viewer);

    $search = trim((string)($_GET['search'] ?? $_GET['q'] ?? ''));
    $categoryId = isset($_GET['category_id']) && is_numeric($_GET['category_id']) ? (int)$_GET['category_id'] : null;
    $contentType = trim((string)($_GET['content_type'] ?? ''));
    $verifiedOnly = isset($_GET['verified_only']) && ($_GET['verified_only'] === '1' || $_GET['verified_only'] === 'true');
    $status = trim((string)($_GET['status'] ?? 'published'));

    $where = [];
    $params = [];

    if ($admin && in_array($status, ['draft', 'published', 'archived', 'all'], true)) {
        if ($status !== 'all') {
            $where[] = 'a.status = :status';
            $params[':status'] = $status;
        }
    } else {
        $where[] = 'a.status = "published"';
    }

    if ($search !== '') {
        $where[] = '(a.title LIKE :search1 OR a.summary LIKE :search2 OR a.content LIKE :search3)';
        $like = '%' . $search . '%';
        $params[':search1'] = $like;
        $params[':search2'] = $like;
        $params[':search3'] = $like;
    }
    if ($categoryId !== null && $categoryId > 0) {
        $where[] = 'a.category_id = :cat_id';
        $params[':cat_id'] = $categoryId;
    }
    if ($contentType !== '' && in_array($contentType, ['sample_info', 'farming_guide', 'official_announcement'], true)) {
        $where[] = 'a.content_type = :ctype';
        $params[':ctype'] = $contentType;
    }
    if ($verifiedOnly) {
        $where[] = 'a.is_verified_official = 1';
    }

    $whereSql = !empty($where) ? implode(' AND ', $where) : '1=1';

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM agriculture_articles a WHERE {$whereSql}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $sql = "SELECT a.article_id, a.category_id, c.name AS category_name, c.name_ne AS category_name_ne,
                   a.author_id, u.full_name AS author_name,
                   a.title, a.slug, a.summary, a.content,
                   a.content_type, a.is_verified_official,
                   CASE
                       WHEN a.is_verified_official = 1 THEN 'VERIFIED OFFICIAL ANNOUNCEMENT'
                       WHEN a.content_type = 'farming_guide' THEN 'SAMPLE FARMING GUIDE'
                       ELSE 'SAMPLE INFORMATION'
                   END AS verification_label,
                   a.source_name, a.source_url, a.status, a.published_at,
                   a.created_at, a.updated_at
            FROM agriculture_articles a
            INNER JOIN agriculture_categories c ON c.category_id = a.category_id
            LEFT JOIN users u ON u.user_id = a.author_id
            WHERE {$whereSql}
            ORDER BY a.is_verified_official DESC, a.published_at DESC, a.article_id DESC
            LIMIT :limit OFFSET :offset";

    $stmt = $pdo->prepare($sql);
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $pg['limit'], PDO::PARAM_INT);
    $stmt->bindValue(':offset', $pg['offset'], PDO::PARAM_INT);
    $stmt->execute();

    json_success(
        'Agriculture articles retrieved.',
        $stmt->fetchAll(),
        200,
        pagination_meta($total, $pg['page'], $pg['limit'])
    );
}

// POST: Admin creates article
$admin = require_admin($pdo);
$input = get_json_input();
csrf_verify_request($input);

$v = new Validator();
$categoryId = $v->positiveInt($input, 'category_id', 'Category ID', true);
$title = $v->requiredString($input, 'title', 'Title', 3, 200);
$summary = $v->optionalString($input, 'summary', 'Summary', 400);
$content = $v->requiredString($input, 'content', 'Content', 10, 20000);
$contentType = $v->enum($input, 'content_type', 'Content type', ['sample_info', 'farming_guide', 'official_announcement'], 'sample_info', false) ?? 'sample_info';
$isVerified = (int)(bool)($input['is_verified_official'] ?? false);
$sourceName = $v->optionalString($input, 'source_name', 'Source name', 180);
$sourceUrl = $v->url($input, 'source_url', 'Source URL', false);
$status = $v->enum($input, 'status', 'Status', ['draft', 'published', 'archived'], 'published', false) ?? 'published';

// Enforce strict distinction rule
if ($isVerified === 1 && $contentType !== 'official_announcement') {
    $v->addError('is_verified_official', 'Only official_announcement entries can be marked as verified official.');
}
if ($isVerified === 1 && ($sourceName === null || $sourceName === '')) {
    $v->addError('source_name', 'Verified official announcements must include an official source_name.');
}
$v->failIfInvalid();

$catChk = $pdo->prepare('SELECT 1 FROM agriculture_categories WHERE category_id = :id LIMIT 1');
$catChk->execute([':id' => $categoryId]);
if (!$catChk->fetchColumn()) {
    json_error('Selected agriculture category does not exist.', 422, 'INVALID_CATEGORY');
}

$baseSlug = slugify($title);
$slug = $baseSlug;
$slugChk = $pdo->prepare('SELECT 1 FROM agriculture_articles WHERE slug = :slug LIMIT 1');
$slugChk->execute([':slug' => $slug]);
if ($slugChk->fetchColumn()) {
    $slug = $baseSlug . '-' . bin2hex(random_bytes(3));
}

$publishedAt = ($status === 'published') ? date('Y-m-d H:i:s') : null;

$stmt = $pdo->prepare(
    'INSERT INTO agriculture_articles (
        category_id, author_id, title, slug, summary, content, content_type,
        is_verified_official, source_name, source_url, status, published_at
     ) VALUES (
        :cat_id, :author_id, :title, :slug, :summary, :content, :ctype,
        :verified, :source_name, :source_url, :status, :published_at
     )'
);
$stmt->execute([
    ':cat_id' => $categoryId,
    ':author_id' => (int)$admin['user_id'],
    ':title' => $title,
    ':slug' => $slug,
    ':summary' => $summary,
    ':content' => $content,
    ':ctype' => $contentType,
    ':verified' => $isVerified,
    ':source_name' => $sourceName,
    ':source_url' => $sourceUrl,
    ':status' => $status,
    ':published_at' => $publishedAt,
]);

$articleId = (int)$pdo->lastInsertId();
log_audit($pdo, (int)$admin['user_id'], 'article.created', 'agriculture_article', $articleId, [
    'content_type' => $contentType,
    'is_verified_official' => $isVerified,
]);

$fetch = $pdo->prepare('SELECT * FROM agriculture_articles WHERE article_id = :id');
$fetch->execute([':id' => $articleId]);
json_success('Article created.', $fetch->fetch(), 201);
