<?php
declare(strict_types=1);

/**
 * AgroSathi Secure Server-Side Blynk IoT Client
 *
 * Architecture:
 *   Agricultural Sensors -> Blynk IoT Cloud -> PHP Backend (this file) -> MySQL -> Frontend
 *
 * Security & Integrity Guarantees:
 * - Tokens are loaded ONLY from server environment (.env) and never returned in responses.
 * - Uses cURL with HTTPS certificate verification enabled.
 * - Validates every sensor reading against physical bounds before storing in MySQL.
 * - When real credentials are unavailable, runs in clearly labelled DEMO MODE
 *   (source = 'demo', is_demo = true) and NEVER pretends demo data is real sensor output.
 */

final class BlynkClient
{
    private array $config;

    public function __construct(?array $config = null)
    {
        $this->config = $config ?? require dirname(__DIR__) . '/config/blynk.php';
    }

    public function getPublicStatus(): array
    {
        return [
            'configured' => $this->config['auth_token'] !== '',
            'demo_mode' => (bool)$this->config['demo_mode'],
            'api_base_url' => $this->config['base_url'],
            'pin_map' => $this->config['pin_map'],
            'validation_ranges' => $this->config['validation_ranges'],
            'token_exposed' => false,
            'note' => $this->config['demo_mode']
                ? 'DEMO MODE active: no live Blynk Auth Token is configured in server .env.'
                : 'Live Blynk Cloud mode configured.',
        ];
    }

    /**
     * Resolve effective token for a device (supports per-device env key name, never raw token in DB).
     */
    public function resolveToken(?string $tokenEnvKey = null): string
    {
        if ($tokenEnvKey !== null && $tokenEnvKey !== '' && preg_match('/^[A-Z0-9_]+$/', $tokenEnvKey)) {
            $deviceToken = trim((string)env($tokenEnvKey, ''));
            if ($deviceToken !== '') {
                return $deviceToken;
            }
        }
        return trim((string)$this->config['auth_token']);
    }

    public function resolvePinMap(?array $devicePinMap = null): array
    {
        $defaults = $this->config['pin_map'];
        if (!$devicePinMap) {
            return $defaults;
        }

        $merged = $defaults;
        foreach ($defaults as $metric => $defaultPin) {
            if (isset($devicePinMap[$metric]) && preg_match('/^V\d{1,3}$/i', (string)$devicePinMap[$metric])) {
                $merged[$metric] = strtoupper((string)$devicePinMap[$metric]);
            }
        }
        return $merged;
    }

    public function validateMetrics(array $metrics): array
    {
        $ranges = $this->config['validation_ranges'];
        $clean = [];
        $errors = [];

        foreach ($ranges as $metric => $rule) {
            if (!array_key_exists($metric, $metrics) || $metrics[$metric] === null || $metrics[$metric] === '') {
                continue;
            }
            if (!is_numeric($metrics[$metric])) {
                $errors[$metric][] = "{$metric} must be numeric.";
                continue;
            }
            $value = (float)$metrics[$metric];
            if (is_nan($value) || is_infinite($value) || $value < $rule['min'] || $value > $rule['max']) {
                $errors[$metric][] = "{$metric} must be between {$rule['min']} and {$rule['max']} {$rule['unit']}.";
                continue;
            }
            $clean[$metric] = round($value, 2);
        }

        return ['values' => $clean, 'errors' => $errors];
    }

    /**
     * Fetch readings for a device from Blynk Cloud (or clearly marked DEMO MODE when no token exists).
     */
    public function fetchDeviceReadings(?string $tokenEnvKey = null, ?array $devicePinMap = null, bool $forceDemo = false): array
    {
        $pinMap = $this->resolvePinMap($devicePinMap);
        $token = $this->resolveToken($tokenEnvKey);

        if ($forceDemo || $this->config['demo_mode'] || $token === '') {
            return [
                'ok' => true,
                'source' => 'demo',
                'is_demo' => true,
                'message' => 'DEMO MODE: Simulated sample values generated because live Blynk credentials are not configured.',
                'pin_map' => $pinMap,
                'recorded_at' => date('Y-m-d H:i:s'),
                'metrics' => [
                    'soil_moisture'   => 58.40,
                    'temperature'     => 24.60,
                    'humidity'        => 66.20,
                    'soil_ph'         => 6.40,
                    'water_level'     => 42.00,
                    'light_intensity' => 38500.00,
                ],
                'raw_errors' => [],
            ];
        }

        if (!function_exists('curl_init')) {
            return [
                'ok' => false,
                'source' => 'blynk',
                'is_demo' => false,
                'error_code' => 'CURL_MISSING',
                'message' => 'PHP cURL extension is required for live Blynk Cloud sync.',
                'metrics' => [],
                'raw_errors' => ['curl_init not available'],
            ];
        }

        $baseUrl = $this->config['base_url'];
        $timeout = (int)$this->config['timeout_seconds'];
        $rawMetrics = [];
        $fetchErrors = [];

        foreach ($pinMap as $metric => $pin) {
            $url = $baseUrl . '/get?token=' . rawurlencode($token) . '&' . rawurlencode($pin);
            $ch = curl_init($url);
            if ($ch === false) {
                $fetchErrors[] = "Failed to initialize cURL for pin {$pin}.";
                continue;
            }

            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => $timeout,
                CURLOPT_CONNECTTIMEOUT => min(5, $timeout),
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_HTTPHEADER => ['Accept: application/json'],
            ]);

            $body = curl_exec($ch);
            $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlErr = curl_error($ch);
            curl_close($ch);

            if ($body === false || $curlErr !== '') {
                $fetchErrors[] = "Connection error on pin {$pin}: " . $curlErr;
                continue;
            }

            if ($httpCode !== 200) {
                $fetchErrors[] = "Blynk API returned HTTP {$httpCode} for pin {$pin}.";
                continue;
            }

            $decoded = json_decode(trim($body), true);
            $value = is_array($decoded) ? ($decoded[0] ?? null) : trim($body);
            if (is_numeric($value)) {
                $rawMetrics[$metric] = (float)$value;
            } else {
                $fetchErrors[] = "Non-numeric value received from pin {$pin}.";
            }
        }

        if (empty($rawMetrics)) {
            return [
                'ok' => false,
                'source' => 'blynk',
                'is_demo' => false,
                'error_code' => 'BLYNK_FETCH_FAILED',
                'message' => 'Unable to retrieve valid sensor values from Blynk Cloud.',
                'pin_map' => $pinMap,
                'metrics' => [],
                'raw_errors' => $fetchErrors,
            ];
        }

        $validated = $this->validateMetrics($rawMetrics);
        if (empty($validated['values'])) {
            return [
                'ok' => false,
                'source' => 'blynk',
                'is_demo' => false,
                'error_code' => 'BLYNK_VALIDATION_FAILED',
                'message' => 'Retrieved Blynk values failed physical range validation.',
                'pin_map' => $pinMap,
                'metrics' => [],
                'raw_errors' => array_merge($fetchErrors, [$validated['errors']]),
            ];
        }

        return [
            'ok' => true,
            'source' => 'blynk',
            'is_demo' => false,
            'message' => 'Live readings fetched from Blynk Cloud.',
            'pin_map' => $pinMap,
            'recorded_at' => date('Y-m-d H:i:s'),
            'metrics' => $validated['values'],
            'raw_errors' => array_merge($fetchErrors, $validated['errors'] ? [$validated['errors']] : []),
        ];
    }
}
