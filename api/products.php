<?php
// api/products.php
// Product CRUD data functions and HTTP request handler.

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

function product_find_all(PDO $db, array $opts = []): array {
    $q = trim((string)($opts['q'] ?? ''));
    $category = trim((string)($opts['category'] ?? ''));
    $sort = sanitize_sort((string)($opts['sort'] ?? 'updated_at'));
    $order = sanitize_order((string)($opts['order'] ?? 'desc'));

    $where = [];
    $params = [];
    if ($q !== '') {
        $where[] = '(name LIKE :q OR sku LIKE :q OR supplier_name LIKE :q OR category LIKE :q)';
        $params[':q'] = '%' . $q . '%';
    }
    if ($category !== '') {
        $where[] = 'category = :category';
        $params[':category'] = $category;
    }

    $sql = 'SELECT * FROM products';
    if ($where) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= " ORDER BY $sort $order, id DESC";

    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function product_find_one(PDO $db, int $id): ?array {
    $stmt = $db->prepare('SELECT * FROM products WHERE id = :id');
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function product_create(PDO $db, array $data): array {
    $stmt = $db->prepare("INSERT INTO products
        (sku, name, category, unit, unit_price, stock_quantity, reorder_level, supplier_name, expiry_date, created_at, updated_at)
        VALUES (:sku, :name, :category, :unit, :unit_price, :stock_quantity, :reorder_level, :supplier_name, :expiry_date, datetime('now'), datetime('now'))");
    $stmt->execute([
        ':sku' => $data['sku'],
        ':name' => $data['name'],
        ':category' => $data['category'],
        ':unit' => $data['unit'],
        ':unit_price' => $data['unit_price'],
        ':stock_quantity' => $data['stock_quantity'],
        ':reorder_level' => $data['reorder_level'],
        ':supplier_name' => $data['supplier_name'] ?? '',
        ':expiry_date' => $data['expiry_date'] ?? null,
    ]);
    $id = (int)$db->lastInsertId();
    return product_find_one($db, $id);
}

function product_update(PDO $db, int $id, array $data): ?array {
    $existing = product_find_one($db, $id);
    if (!$existing) {
        return null;
    }

    $stmt = $db->prepare("UPDATE products SET
        sku = :sku,
        name = :name,
        category = :category,
        unit = :unit,
        unit_price = :unit_price,
        stock_quantity = :stock_quantity,
        reorder_level = :reorder_level,
        supplier_name = :supplier_name,
        expiry_date = :expiry_date,
        updated_at = datetime('now')
        WHERE id = :id");
    $stmt->execute([
        ':id' => $id,
        ':sku' => $data['sku'],
        ':name' => $data['name'],
        ':category' => $data['category'],
        ':unit' => $data['unit'],
        ':unit_price' => $data['unit_price'],
        ':stock_quantity' => $data['stock_quantity'],
        ':reorder_level' => $data['reorder_level'],
        ':supplier_name' => $data['supplier_name'] ?? '',
        ':expiry_date' => $data['expiry_date'] ?? null,
    ]);
    return product_find_one($db, $id);
}

function product_delete(PDO $db, int $id): bool {
    $stmt = $db->prepare('DELETE FROM products WHERE id = :id');
    $stmt->execute([':id' => $id]);
    return $stmt->rowCount() > 0;
}

function product_categories(PDO $db): array {
    $rows = $db->query("SELECT DISTINCT category FROM products WHERE trim(category) <> '' ORDER BY category ASC")->fetchAll();
    return array_map(fn($r) => $r['category'], $rows);
}

function product_summary(PDO $db): array {
    $row = $db->query("SELECT
        COUNT(*) AS total_products,
        COALESCE(SUM(stock_quantity), 0) AS total_units,
        COALESCE(SUM(stock_quantity * unit_price), 0) AS stock_value,
        COALESCE(SUM(CASE WHEN stock_quantity <= reorder_level THEN 1 ELSE 0 END), 0) AS low_stock_count
        FROM products")->fetch();
    return [
        'total_products' => (int)$row['total_products'],
        'total_units' => (int)$row['total_units'],
        'stock_value' => round((float)$row['stock_value'], 2),
        'low_stock_count' => (int)$row['low_stock_count'],
    ];
}

function handle_products_request(PDO $db, string $method, ?int $id, array $query): void {
    try {
        if ($method === 'GET' && $id === null) {
            json_response(['data' => product_find_all($db, $query)]);
            return;
        }
        if ($method === 'GET' && $id !== null) {
            $product = product_find_one($db, $id);
            if (!$product) {
                json_response(['error' => 'Product not found.'], 404);
                return;
            }
            json_response(['data' => $product]);
            return;
        }
        if ($method === 'POST' && $id === null) {
            $input = normalize_product_input(read_json_body(), false);
            $v = validate_product($input, false);
            if (!$v['ok']) {
                json_response(['error' => 'Validation failed.', 'errors' => $v['errors']], 400);
                return;
            }
            $created = product_create($db, $v['data']);
            json_response(['message' => 'Product created.', 'data' => $created], 201);
            return;
        }
        if ($method === 'PUT' && $id !== null) {
            $existing = product_find_one($db, $id);
            if (!$existing) {
                json_response(['error' => 'Product not found.'], 404);
                return;
            }
            $input = normalize_product_input(read_json_body(), false);
            $v = validate_product($input, false);
            if (!$v['ok']) {
                json_response(['error' => 'Validation failed.', 'errors' => $v['errors']], 400);
                return;
            }
            $updated = product_update($db, $id, $v['data']);
            json_response(['message' => 'Product updated.', 'data' => $updated]);
            return;
        }
        if ($method === 'DELETE' && $id !== null) {
            $deleted = product_delete($db, $id);
            if (!$deleted) {
                json_response(['error' => 'Product not found.'], 404);
                return;
            }
            json_response(['message' => 'Product deleted.']);
            return;
        }

        json_response(['error' => 'Method not allowed.'], 405);
    } catch (InvalidArgumentException $e) {
        json_response(['error' => $e->getMessage()], 400);
    } catch (PDOException $e) {
        $msg = $e->getMessage();
        if (stripos($msg, 'UNIQUE') !== false && stripos($msg, 'sku') !== false) {
            json_response([
                'error' => 'Validation failed.',
                'errors' => ['sku' => 'SKU must be unique. This SKU already exists.'],
            ], 409);
            return;
        }
        json_response(['error' => 'Database error.', 'detail' => $msg], 500);
    }
}
