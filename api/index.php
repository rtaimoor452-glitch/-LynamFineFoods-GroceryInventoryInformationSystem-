<?php
// api/index.php
// Simple REST-style router for the Lynam Fine Foods Inventory API.
// Usage (PHP built-in server from project root):
//   php -S localhost:8000 -t .
// Then call: /api/index.php/products

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/products.php';

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Determine path after this script.
// Supports: /api/index.php/products, /api/index.php/products/1, or PATH_INFO
$path = $_SERVER['PATH_INFO'] ?? '';
if ($path === '' || $path === false) {
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $script = $_SERVER['SCRIPT_NAME'] ?? ''; // e.g. /api/index.php
    if ($script !== '' && strpos($uri, $script) === 0) {
        $path = substr($uri, strlen($script));
    } else {
        // Fallback: try to find /products... in uri
        $pos = strpos($uri, '/products');
        if ($pos === false) $pos = strpos($uri, '/categories');
        if ($pos === false) $pos = strpos($uri, '/summary');
        $path = $pos !== false ? substr($uri, $pos) : $uri;
    }
}
$path = '/' . trim($path, '/');
$segments = array_values(array_filter(explode('/', trim($path, '/')), fn($s) => $s !== ''));

// DB (supports test override via env)
$dbPath = getenv('DB_PATH') ?: null;
$db = get_db($dbPath ?: null);
seed_products($db);

$resource = $segments[0] ?? '';
$id = isset($segments[1]) && ctype_digit($segments[1]) ? (int)$segments[1] : null;
// Also allow /products/abc (invalid id) to be handled
if (isset($segments[1]) && $id === null && $segments[1] !== '') {
    json_response(['error' => 'Invalid ID.'], 400);
    exit;
}

switch ($resource) {
    case 'products':
        handle_products_request($db, $method, $id, $_GET);
        break;

    case 'categories':
        if ($method !== 'GET' || $id !== null) {
            json_response(['error' => 'Method not allowed.'], 405);
            break;
        }
        json_response(['data' => product_categories($db)]);
        break;

    case 'summary':
        if ($method !== 'GET' || $id !== null) {
            json_response(['error' => 'Method not allowed.'], 405);
            break;
        }
        json_response(['data' => product_summary($db)]);
        break;

    case '':
        json_response([
            'name' => 'Lynam Fine Foods Inventory API',
            'endpoints' => [
                'GET /api/index.php/products',
                'GET /api/index.php/products/{id}',
                'POST /api/index.php/products',
                'PUT /api/index.php/products/{id}',
                'DELETE /api/index.php/products/{id}',
                'GET /api/index.php/categories',
                'GET /api/index.php/summary'
            ]
        ]);
        break;

    default:
        json_response(['error' => 'Not found.'], 404);
        break;
}
