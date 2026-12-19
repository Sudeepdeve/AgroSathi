<?php
declare(strict_types=1);

/**
 * AgroSathi Server-Side Validation Helpers
 */

final class Validator
{
    private array $errors = [];

    public function errors(): array
    {
        return $this->errors;
    }

    public function fails(): bool
    {
        return !empty($this->errors);
    }

    public function addError(string $field, string $message): void
    {
        $this->errors[$field][] = $message;
    }

    public function failIfInvalid(): void
    {
        if ($this->fails()) {
            json_error('Validation failed.', 422, 'VALIDATION_ERROR', $this->errors);
        }
    }

    public function requiredString(array $data, string $field, string $label, int $min = 1, int $max = 255): string
    {
        $value = trim((string)($data[$field] ?? ''));
        $len = mb_strlen($value, 'UTF-8');

        if ($value === '') {
            $this->addError($field, "{$label} is required.");
            return '';
        }
        if ($len < $min) {
            $this->addError($field, "{$label} must be at least {$min} characters.");
        }
        if ($len > $max) {
            $this->addError($field, "{$label} must not exceed {$max} characters.");
        }
        return $value;
    }

    public function optionalString(array $data, string $field, string $label, int $max = 1000): ?string
    {
        if (!array_key_exists($field, $data) || $data[$field] === null) {
            return null;
        }
        $value = trim((string)$data[$field]);
        if ($value === '') {
            return null;
        }
        if (mb_strlen($value, 'UTF-8') > $max) {
            $this->addError($field, "{$label} must not exceed {$max} characters.");
        }
        return $value;
    }

    public function email(array $data, string $field = 'email', bool $required = true): string
    {
        $value = strtolower(trim((string)($data[$field] ?? '')));
        if ($value === '') {
            if ($required) {
                $this->addError($field, 'Email address is required.');
            }
            return '';
        }
        if (mb_strlen($value) > 150 || !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $this->addError($field, 'Please enter a valid email address.');
        }
        return $value;
    }

    public function password(array $data, string $field = 'password', int $min = 8, int $max = 128): string
    {
        $value = (string)($data[$field] ?? '');
        if ($value === '') {
            $this->addError($field, 'Password is required.');
            return '';
        }
        if (strlen($value) < $min) {
            $this->addError($field, "Password must be at least {$min} characters.");
        }
        if (strlen($value) > $max) {
            $this->addError($field, "Password must not exceed {$max} characters.");
        }
        if (!preg_match('/[A-Za-z]/', $value) || !preg_match('/\d/', $value)) {
            $this->addError($field, 'Password must include at least one letter and one number.');
        }
        return $value;
    }

    public function phone(array $data, string $field = 'phone', bool $required = false): ?string
    {
        $value = trim((string)($data[$field] ?? ''));
        if ($value === '') {
            if ($required) {
                $this->addError($field, 'Phone number is required.');
            }
            return null;
        }
        if (!preg_match('/^[0-9+\-\s()]{7,20}$/', $value)) {
            $this->addError($field, 'Phone number format is invalid.');
        }
        return $value;
    }

    public function decimal(
        array $data,
        string $field,
        string $label,
        ?float $min = null,
        ?float $max = null,
        bool $required = true
    ): ?float {
        if (!array_key_exists($field, $data) || $data[$field] === null || $data[$field] === '') {
            if ($required) {
                $this->addError($field, "{$label} is required.");
            }
            return null;
        }
        if (!is_numeric($data[$field])) {
            $this->addError($field, "{$label} must be a valid number.");
            return null;
        }
        $num = (float)$data[$field];
        if (is_nan($num) || is_infinite($num)) {
            $this->addError($field, "{$label} must be a finite number.");
            return null;
        }
        if ($min !== null && $num < $min) {
            $this->addError($field, "{$label} must be at least {$min}.");
        }
        if ($max !== null && $num > $max) {
            $this->addError($field, "{$label} must not exceed {$max}.");
        }
        return round($num, 2);
    }

    public function positiveInt(array $data, string $field, string $label, bool $required = true): ?int
    {
        if (!array_key_exists($field, $data) || $data[$field] === null || $data[$field] === '') {
            if ($required) {
                $this->addError($field, "{$label} is required.");
            }
            return null;
        }
        if (!is_numeric($data[$field]) || (int)$data[$field] != $data[$field] || (int)$data[$field] <= 0) {
            $this->addError($field, "{$label} must be a positive integer.");
            return null;
        }
        return (int)$data[$field];
    }

    public function enum(array $data, string $field, string $label, array $allowed, ?string $default = null, bool $required = true): ?string
    {
        $raw = $data[$field] ?? null;
        if ($raw === null || trim((string)$raw) === '') {
            if ($default !== null) {
                return $default;
            }
            if ($required) {
                $this->addError($field, "{$label} is required.");
            }
            return null;
        }
        $value = trim((string)$raw);
        if (!in_array($value, $allowed, true)) {
            $this->addError($field, "{$label} must be one of: " . implode(', ', $allowed) . '.');
        }
        return $value;
    }

    public function date(array $data, string $field, string $label, bool $required = false): ?string
    {
        $value = trim((string)($data[$field] ?? ''));
        if ($value === '') {
            if ($required) {
                $this->addError($field, "{$label} is required.");
            }
            return null;
        }
        $dt = DateTimeImmutable::createFromFormat('Y-m-d', $value);
        if (!$dt || $dt->format('Y-m-d') !== $value) {
            $this->addError($field, "{$label} must use YYYY-MM-DD format.");
            return null;
        }
        return $value;
    }

    public function url(array $data, string $field, string $label, bool $required = false): ?string
    {
        $value = trim((string)($data[$field] ?? ''));
        if ($value === '') {
            if ($required) {
                $this->addError($field, "{$label} is required.");
            }
            return null;
        }
        if (mb_strlen($value) > 255 || !filter_var($value, FILTER_VALIDATE_URL)) {
            $this->addError($field, "{$label} must be a valid URL.");
            return null;
        }
        $scheme = strtolower((string)parse_url($value, PHP_URL_SCHEME));
        if (!in_array($scheme, ['http', 'https'], true)) {
            $this->addError($field, "{$label} must start with http:// or https://.");
        }
        return $value;
    }
}
