<?php
// tests/run.php
// Unit tests + 1 integration test for Lynam Fine Foods Inventory System.
// Run from project root: php tests/run.php

declare(strict_types=1);

require_once __DIR__ . '/../api/db.php';
require_once __DIR__ . '/../api/helpers.php';
require_once __DIR__ . '/../api/products.php';

$PASS = 0;
$FAIL = 0;
$TESTS = [];

function test(string $name, callable $fn): void {
    global $PASS, $FAIL, $TESTS;
    try {
        $fn();
        $PASS++;
        $TESTS[] = ['name' => $name, 'ok' => true];
        echo "[PASS] $name\n";
    } catch (Throwable $e) {
        $FAIL++;
        $TESTS[] = ['name' => $name, 'ok' => false, 'error' => $e->getMessage()];
        echo "[FAIL] $name\n";
        echo "       " . $e->getMessage() . "\n";
    }
}

function assert_true($cond, string $msg = 'Expected true'): void {
    if (!$cond) throw new RuntimeException($msg);
}
function assert_equals($expected, $actual, string $msg = ''): void {
    if ($expected !== $actual) {
        $exp = var_export($expected, true);
        $act = var_export($actual, true);
        throw new RuntimeException(($msg ? $msg . ': ' : '') . "expected $exp, got $act");
    }
}
function assert_count(int $expected, $arr, string $msg = ''): void {
    $actual = is_array($arr) ? count($arr) : -1;
    if ($actual !== $expected) throw new RuntimeException(($msg ? $msg . ': ' : '') . "expected count $expected, got $actual");
}

function make_test_db(): PDO {
    $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'lynam_test_' . bin2hex(random_bytes(4)) . '.sqlite';
    $db = get_db($path);
    // clean slate (get_db creates schema; ensure empty)
    $db->exec('DELETE FROM products');
    return $db;
}

function sample_product(array $overrides = []): array {
    return array_merge([
        'sku' => 'TST-001',
        'name' => 'Test Cheese',
        'category' => 'Dairy & Cheese',
        'unit' => '200g',
        'unit_price' => 4.50,
        'stock_quantity' => 10,
        'reorder_level' => 3,
        'supplier_name' => 'Test Supplier',
        'expiry_date' => '2027-01-01',
    ], $overrides);
}

echo "=== Lynam Fine Foods - Test Suite ===\n\n";

// -------------------- UNIT TESTS: validation --------------------
echo "-- Unit: Validation --\n";

test('validate_product accepts a valid product', function () {
    $r = validate_product(sample_product(), false);
    assert_true($r['ok'], 'Should be valid');
    assert_equals('TST-001', $r['data']['sku']);
    assert_equals(4.5, $r['data']['unit_price']);
    assert_equals(10, $r['data']['stock_quantity']);
});

test('validate_product rejects missing required fields', function () {
    $r = validate_product(['sku' => '', 'name' => ''], false);
    assert_true(!$r['ok'], 'Should be invalid');
    assert_true(isset($r['errors']['sku']), 'sku error expected');
    assert_true(isset($r['errors']['name']), 'name error expected');
    assert_true(isset($r['errors']['category']), 'category error expected');
    assert_true(isset($r['errors']['unit']), 'unit error expected');
});

test('validate_product rejects negative price and quantity', function () {
    $r = validate_product(sample_product(['unit_price' => -1, 'stock_quantity' => -5, 'reorder_level' => -2]), false);
    assert_true(!$r['ok']);
    assert_true(isset($r['errors']['unit_price']));
    assert_true(isset($r['errors']['stock_quantity']));
    assert_true(isset($r['errors']['reorder_level']));
});

test('validate_product rejects invalid expiry date', function () {
    $r = validate_product(sample_product(['expiry_date' => '2027-02-30']), false);
    assert_true(!$r['ok']);
    assert_true(isset($r['errors']['expiry_date']));
});

test('validate_product allows empty optional expiry/supplier', function () {
    $r = validate_product(sample_product(['expiry_date' => '', 'supplier_name' => '']), false);
    assert_true($r['ok'], 'Should be valid');
    assert_equals(null, $r['data']['expiry_date']);
    assert_equals('', $r['data']['supplier_name']);
});

test('validate_product rejects non-integer stock quantity', function () {
    $r = validate_product(sample_product(['stock_quantity' => 3.5]), false);
    assert_true(!$r['ok']);
    assert_true(isset($r['errors']['stock_quantity']));
});

// -------------------- UNIT TESTS: CRUD/data functions --------------------
echo "\n-- Unit: CRUD data functions --\n";

test('product_create inserts and returns a product', function () {
    $db = make_test_db();
    $created = product_create($db, sample_product());
    assert_true(is_array($created));
    assert_true($created['id'] > 0);
    assert_equals('TST-001', $created['sku']);
    assert_equals('Test Cheese', $created['name']);
    assert_equals(10, (int)$created['stock_quantity']);
});

test('product_find_all returns products and supports search filter', function () {
    $db = make_test_db();
    product_create($db, sample_product(['sku' => 'A-001', 'name' => 'Blue Cheese', 'category' => 'Dairy']));
    product_create($db, sample_product(['sku' => 'A-002', 'name' => 'Sourdough', 'category' => 'Bakery']));
    $all = product_find_all($db, []);
    assert_count(2, $all);
    $filtered = product_find_all($db, ['q' => 'Blue']);
    assert_count(1, $filtered);
    assert_equals('Blue Cheese', $filtered[0]['name']);
    $byCat = product_find_all($db, ['category' => 'Bakery']);
    assert_count(1, $byCat);
    assert_equals('Sourdough', $byCat[0]['name']);
});

test('product_find_one returns null for missing id', function () {
    $db = make_test_db();
    $missing = product_find_one($db, 99999);
    assert_true($missing === null);
});

test('product_update updates an existing product', function () {
    $db = make_test_db();
    $created = product_create($db, sample_product());
    $updated = product_update($db, (int)$created['id'], sample_product([
        'name' => 'Updated Cheese',
        'stock_quantity' => 25,
        'unit_price' => 6.99
    ]));
    assert_true(is_array($updated));
    assert_equals('Updated Cheese', $updated['name']);
    assert_equals(25, (int)$updated['stock_quantity']);
    assert_equals(6.99, (float)$updated['unit_price']);
});

test('product_delete removes a product', function () {
    $db = make_test_db();
    $created = product_create($db, sample_product());
    $ok = product_delete($db, (int)$created['id']);
    assert_true($ok === true);
    $gone = product_find_one($db, (int)$created['id']);
    assert_true($gone === null);
});

test('product_delete returns false for missing product', function () {
    $db = make_test_db();
    $ok = product_delete($db, 123456);
    assert_true($ok === false);
});

test('product_summary returns correct totals', function () {
    $db = make_test_db();
    product_create($db, sample_product(['sku'=>'S-001','stock_quantity'=>10,'unit_price'=>2.0,'reorder_level'=>5])); // ok
    product_create($db, sample_product(['sku'=>'S-002','stock_quantity'=>2,'unit_price'=>3.0,'reorder_level'=>5]));  // low
    $summary = product_summary($db);
    assert_equals(2, $summary['total_products']);
    assert_equals(12, $summary['total_units']);
    assert_equals(26.0, (float)$summary['stock_value']); // 10*2 + 2*3 = 26
    assert_equals(1, $summary['low_stock_count']);
});

test('duplicate SKU throws PDOException (integrity constraint)', function () {
    $db = make_test_db();
    product_create($db, sample_product(['sku' => 'DUP-001']));
    $threw = false;
    try {
        product_create($db, sample_product(['sku' => 'DUP-001', 'name' => 'Another']));
    } catch (PDOException $e) {
        $threw = true;
        assert_true(stripos($e->getMessage(), 'UNIQUE') !== false);
    }
    assert_true($threw, 'Expected UNIQUE constraint exception');
});

// -------------------- INTEGRATION TEST: HTTP API (front-backend interaction) --------------------
echo "\n-- Integration: HTTP API (backend + SQLite over HTTP) --\n";

test('integration: create, read, update, delete product via running PHP API', function () {
    // This test starts the PHP built-in server and exercises the real HTTP API.
    // It verifies the backend + SQLite + API routing work together (the same interface the frontend uses).
    $php = PHP_BINARY;
    $root = realpath(__DIR__ . '/..');
    $dbPath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'lynam_integration_' . bin2hex(random_bytes(4)) . '.sqlite';
    $port = 8765;
    $addr = '127.0.0.1:' . $port;
    $base = "http://$addr/api/index.php";
    $log = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'lynam_php_server.log';

    // Start server
    $cmd = sprintf(
        '%s -S %s -t %s > %s 2>&1',
        escapeshellarg($php),
        escapeshellarg($addr),
        escapeshellarg($root),
        escapeshellarg($log)
    );

    $descriptors = [0 => ['pipe','r'], 1 => ['pipe','w'], 2 => ['pipe','w']];
    $env = $_ENV;
    $env['DB_PATH'] = $dbPath;
    $proc = proc_open($cmd, $descriptors, $pipes, $root, $env);
    if (!is_resource($proc)) {
        throw new RuntimeException('Could not start PHP built-in server for integration test.');
    }
    // close pipes
    foreach ($pipes as $p) { if (is_resource($p)) fclose($p); }

    $cleanup = function () use ($proc, $dbPath) {
        if (is_resource($proc)) {
            // Windows-friendly termination
            $status = proc_get_status($proc);
            if ($status['running'] ?? false) {
                @proc_terminate($proc);
            }
            @proc_close($proc);
        }
        foreach ([$dbPath, $dbPath . '-shm', $dbPath . '-wal'] as $f) {
            if (file_exists($f)) @unlink($f);
        }
    };

    try {
        // Wait for server to boot
        $ready = false;
        for ($i = 0; $i < 30; $i++) {
            usleep(200000); // 200ms
            $ctx = stream_context_create(['http' => ['method' => 'GET', 'timeout' => 1, 'ignore_errors' => true]]);
            $resp = @file_get_contents($base . '/summary', false, $ctx);
            if ($resp !== false) { $ready = true; break; }
        }
        if (!$ready) {
            $logTxt = file_exists($log) ? file_get_contents($log) : '(no log)';
            throw new RuntimeException("PHP server did not start. Log: " . substr((string)$logTxt, -500));
        }

        $http = function (string $method, string $url, ?array $body = null): array {
            $opts = [
                'http' => [
                    'method' => $method,
                    'header' => "Content-Type: application/json\r\nAccept: application/json\r\n",
                    'ignore_errors' => true,
                    'timeout' => 5,
                    'content' => $body !== null ? json_encode($body) : null,
                ]
            ];
            $raw = file_get_contents($url, false, stream_context_create($opts));
            $statusLine = $http_response_header[0] ?? 'HTTP/1.1 0';
            preg_match('/\s(\d{3})\s/', $statusLine, $m);
            $status = isset($m[1]) ? (int)$m[1] : 0;
            $json = $raw ? json_decode($raw, true) : null;
            return ['status' => $status, 'json' => $json, 'raw' => $raw];
        };

        // CREATE
        $create = $http('POST', $base . '/products', [
            'sku' => 'INT-001',
            'name' => 'Integration Test Cheddar',
            'category' => 'Dairy & Cheese',
            'unit' => '250g',
            'unit_price' => 3.99,
            'stock_quantity' => 12,
            'reorder_level' => 4,
            'supplier_name' => 'Test Farm',
            'expiry_date' => '2027-05-01'
        ]);
        assert_equals(201, $create['status'], 'Create status');
        assert_true(isset($create['json']['data']['id']));
        $id = (int)$create['json']['data']['id'];
        assert_equals('INT-001', $create['json']['data']['sku']);

        // READ (list)
        $list = $http('GET', $base . '/products?q=Integration', null);
        assert_equals(200, $list['status'], 'List status');
        assert_true(count($list['json']['data']) >= 1, 'List should contain created product');

        // READ (single)
        $one = $http('GET', $base . '/products/' . $id, null);
        assert_equals(200, $one['status'], 'Get-one status');
        assert_equals('Integration Test Cheddar', $one['json']['data']['name']);

        // UPDATE
        $update = $http('PUT', $base . '/products/' . $id, [
            'sku' => 'INT-001',
            'name' => 'Integration Test Cheddar (Updated)',
            'category' => 'Dairy & Cheese',
            'unit' => '250g',
            'unit_price' => 4.25,
            'stock_quantity' => 20,
            'reorder_level' => 4,
            'supplier_name' => 'Test Farm',
            'expiry_date' => '2027-05-01'
        ]);
        assert_equals(200, $update['status'], 'Update status');
        assert_equals('Integration Test Cheddar (Updated)', $update['json']['data']['name']);
        assert_equals(20, (int)$update['json']['data']['stock_quantity']);

        // SUMMARY (report endpoint)
        $summary = $http('GET', $base . '/summary', null);
        assert_equals(200, $summary['status'], 'Summary status');
        assert_true($summary['json']['data']['total_products'] >= 1);

        // DELETE
        $del = $http('DELETE', $base . '/products/' . $id, null);
        assert_equals(200, $del['status'], 'Delete status');

        // CONFIRM DELETED
        $gone = $http('GET', $base . '/products/' . $id, null);
        assert_equals(404, $gone['status'], 'Deleted product should return 404');

    } finally {
        $cleanup();
    }
});

// -------------------- Summary --------------------
echo "\n=== Results: $PASS passed, $FAIL failed ===\n";
exit($FAIL > 0 ? 1 : 0);
