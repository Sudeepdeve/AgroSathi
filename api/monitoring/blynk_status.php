<?php
declare(strict_types=1);

/**
 * GET /api/monitoring/blynk_status.php
 * Returns public-safe Blynk integration configuration status.
 * SECURITY: NEVER returns any auth token or secret!
 */

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_once dirname(__DIR__, 2) . '/includes/blynk_client.php';

require_method(['GET']);
require_auth($pdo);

$client = new BlynkClient();
json_success('Blynk integration status retrieved.', $client->getPublicStatus());
