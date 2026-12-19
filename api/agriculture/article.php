<?php
declare(strict_types=1);

/**
 * GET        /api/agriculture/article.php?id=X   -> Public view article
 * PUT/PATCH  /api/agriculture/article.php?id=X   -> Admin update article
 * DELETE     /api/agriculture/article.php?id=X   -> Admin delete article
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

$method = require_method(['GET', 'PUT', 'PATCH', 'DELETE']);
$input = in_array($method, ['PUT', 'PATCH', 'DELETE'], true) ? get_json_input() : [];
$articleId = get_int_param('id', $input) ?? get_int_param('article_id', $input);

if ($articleId === null) {
    json_error('Valid article id parameter is required.', 400, 'MISSING_ID');
}

$stmt = $pdo->prepare(
    'SELECT a.*, c.name AS category_name, c.name_ne AS category_name_ne, u.full_name AS author_name,
            CASE
                WHEN a.is_verified_official = 1 THEN "VERIFIED OFFICIAL ANNOUNCEMENT"
                WHEN a.content_type = "farming_guide" THEN "SAMPLE FARMING GUIDE"
                ELSE "SAMPLE INFORMATION"
            END AS verification_label
     FROM agriculture_articles a
     INNER JOIN agriculture_categories c ON c.category_id = a.category_id
     LEFT JOIN users u ON u.user_id = a.author_id
     WHERE a.article_id = :id LIMIT 1'
);
$stmt->execute([':id' => $articleId]);
$article = $stmt->fetch();

if (!$article) {
    json_error('Article not found.', 404, 'NOT_FOUND');
}

if ($method === 'GET') {
    $viewer = current_user($pdo);
    if ($article['status'] !== 'published' && ($viewer === null || !is_admin($viewer))) {
        json_error('Article not found.', 404, 'NOT_FOUND');
    }
    json_success('Article retrieved.', $article);
}

$admin = require_admin($pdo);
csrf_verify_request($input);

if ($method === 'DELETE') {
    $pdo->prepare('DELETE FROM agriculture_articles WHERE article_id = :id')->execute([':id' => $articleId]);
    log_audit($pdo, (int)$admin['user_id'], 'article.deleted', 'agriculture_article', $articleId);
    json_success('Article deleted.');
}

// PUT / PATCH update
$v = new Validator();
$categoryId = array_key_exists('category_id', $input)
    ? $v->positiveInt($input, 'category_id', 'Category ID', true)
    : (int)$article['category_id'];
$title = array_key_exists('title', $input)
    ? $v->requiredString($input, 'title', 'Title', 3, 200)
    : (string)$article['title'];
$summary = array_key_exists('summary', $input)
    ? $v->optionalString($input, 'summary', 'Summary', 400)
    : $article['summary'];
$content = array_key_exists('content', $input)
    ? $v->requiredString($input, 'content', 'Content', 10, 20000)
    : (string)$article['content'];
$contentType = array_key_exists('content_type', $input)
    ? $v->enum($input, 'content_type', 'Content type', ['sample_info', 'farming_guide', 'official_announcement'], null, true)
    : (string)$article['content_type'];
$isVerified = array_key_exists('is_verified_official', $input)
    ? (int)(bool)$input['is_verified_official']
    : (int)$article['is_verified_official'];
$sourceName = array_key_exists('source_name', $input)
    ? $v->optionalString($input, 'source_name', 'Source name', 180)
    : $article['source_name'];
$sourceUrl = array_key_exists('source_url', $input)
    ? $v->url($input, 'source_url', 'Source URL', false)
    : $article['source_url'];
$status = array_key_exists('status', $input)
    ? $v->enum($input, 'status', 'Status', ['draft', 'published', 'archived'], null, true)
    : (string)$article['status'];

if ($isVerified === 1 && $contentType !== 'official_announcement') {
    $v->addError('is_verified_official', 'Only official_announcement entries can be marked as verified official.');
}
$v->failIfInvalid();

$publishedAt = ($status === 'published' && empty($article['published_at'])) ? date('Y-m-d H:i:s') : $article['published_at'];

$pdo->prepare(
    'UPDATE agriculture_articles SET
        category_id = :cat_id,
        title = :title,
        summary = :summary,
        content = :content,
        content_type = :ctype,
        is_verified_official = :verified,
        source_name = :source_name,
        source_url = :source_url,
        status = :status,
        published_at = :published_at
     WHERE article_id = :id'
)->execute([
    ':cat_id' => $categoryId,
    ':title' => $title,
    ':summary' => $summary,
    ':content' => $content,
    ':ctype' => $contentType,
    ':verified' => $isVerified,
    ':source_name' => $sourceName,
    ':source_url' => $sourceUrl,
    ':status' => $status,
    ':published_at' => $publishedAt,
    ':id' => $articleId,
]);

log_audit($pdo, (int)$admin['user_id'], 'article.updated', 'agriculture_article', $articleId, ['status' => $status]);
$fetch = $pdo->prepare('SELECT * FROM agriculture_articles WHERE article_id = :id');
$fetch->execute([':id' => $articleId]);
json_success('Article updated.', $fetch->fetch());
