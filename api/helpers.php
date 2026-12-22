<?php
// api/helpers.php
// JSON response, request parsing, and validation helpers.

function json_response($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        throw new InvalidArgumentException('Request body must be a valid JSON object.');
    }
    return $decoded;
}

function normalize_product_input(array $input, bool $partial = false): array {
    $fields = [
        'sku',
        'name',
        'category',
        'unit',
        'unit_price',
        'stock_quantity',
        'reorder_level',
        'supplier_name',
        'expiry_date',
    ];
    $out = [];
    foreach ($fields as $f) {
        if (array_key_exists($f, $input)) {
            $out[$f] = is_string($input[$f]) ? trim($input[$f]) : $input[$f];
        } elseif (!$partial) {
            if ($f === 'supplier_name') {
                $out[$f] = '';
            } elseif ($f === 'expiry_date') {
                $out[$f] = null;
            } elseif ($f === 'reorder_level') {
                $out[$f] = 5;
            } elseif ($f === 'stock_quantity') {
                $out[$f] = 0;
            }
        }
    }
    return $out;
}

function validate_product(array $data, bool $partial = false): array {
    $errors = [];
    $clean = [];

    $required = ['sku', 'name', 'category', 'unit', 'unit_price', 'stock_quantity'];
    foreach ($required as $field) {
        if (!$partial && (!array_key_exists($field, $data) || $data[$field] === '' || $data[$field] === null)) {
            $errors[$field] = 'This field is required.';
        }
    }

    // Text fields
    $limits = [
        'sku' => 40,
        'name' => 120,
        'category' => 60,
        'unit' => 30,
        'supplier_name' => 120,
    ];
    foreach ($limits as $field => $maxLen) {
        if (!array_key_exists($field, $data)) {
            continue;
        }
        $val = $data[$field];
        if ($val === null) {
            $val = '';
        }
        if (!is_string($val) && !is_numeric($val)) {
            $errors[$field] = 'Must be text.';
            continue;
        }
        $val = trim((string)$val);
        if (in_array($field, ['sku', 'name', 'category', 'unit'], true) && $val === '') {
            $errors[$field] = 'This field is required.';
        } elseif (strlen($val) > $maxLen) {
            $errors[$field] = 'Too long (max ' . $maxLen . ' characters).';
        } else {
            $clean[$field] = $val;
        }
    }

    // Unit price
    if (array_key_exists('unit_price', $data)) {
        $val = $data['unit_price'];
        if ($val === '' || $val === null || !is_numeric($val)) {
            $errors['unit_price'] = 'Must be a number >= 0.';
        } else {
            $num = (float)$val;
            if ($num < 0) {
                $errors['unit_price'] = 'Must be a number >= 0.';
            } else {
                $clean['unit_price'] = round($num, 2);
            }
        }
    }

    // Integer quantities
    foreach (['stock_quantity', 'reorder_level'] as $field) {
        if (array_key_exists($field, $data)) {
            $val = $data[$field];
            if ($val === '' || $val === null || !is_numeric($val) || (int)$val != $val) {
                $errors[$field] = 'Must be a whole number >= 0.';
            } else {
                $num = (int)$val;
                if ($num < 0) {
                    $errors[$field] = 'Must be a whole number >= 0.';
                } else {
                    $clean[$field] = $num;
                }
            }
        } elseif (!$partial && $field === 'reorder_level') {
            $clean['reorder_level'] = 5;
        }
    }

    // Optional expiry date (YYYY-MM-DD)
    if (array_key_exists('expiry_date', $data)) {
        $val = $data['expiry_date'];
        if ($val === null || $val === '') {
            $clean['expiry_date'] = null;
        } elseif (!is_string($val) && !is_numeric($val)) {
            $errors['expiry_date'] = 'Must be a valid date (YYYY-MM-DD).';
        } else {
            $val = trim((string)$val);
            if ($val === '') {
                $clean['expiry_date'] = null;
            } else {
                $dt = DateTime::createFromFormat('Y-m-d', $val);
                $dtErrors = DateTime::getLastErrors();
                $hasWarn = is_array($dtErrors) && (($dtErrors['warning_count'] ?? 0) > 0 || ($dtErrors['error_count'] ?? 0) > 0);
                if (!$dt || $hasWarn || $dt->format('Y-m-d') !== $val) {
                    $errors['expiry_date'] = 'Must be a valid date (YYYY-MM-DD).';
                } else {
                    $clean['expiry_date'] = $val;
                }
            }
        }
    } elseif (!$partial) {
        $clean['expiry_date'] = null;
    }

    if (!$partial && !array_key_exists('supplier_name', $clean)) {
        $clean['supplier_name'] = isset($data['supplier_name']) && is_string($data['supplier_name'])
            ? trim($data['supplier_name'])
            : '';
    }

    return [
        'ok' => empty($errors),
        'errors' => $errors,
        'data' => $clean,
    ];
}

function sanitize_sort(string $sort): string {
    $allowed = [
        'id',
        'sku',
        'name',
        'category',
        'unit',
        'unit_price',
        'stock_quantity',
        'reorder_level',
        'supplier_name',
        'expiry_date',
        'updated_at',
    ];
    return in_array($sort, $allowed, true) ? $sort : 'updated_at';
}

function sanitize_order(string $order): string {
    return strtolower($order) === 'asc' ? 'ASC' : 'DESC';
}
