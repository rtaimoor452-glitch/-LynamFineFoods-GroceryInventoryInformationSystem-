<?php
// api/index.php
// REST-style API router for the Lynam Fine Foods Grocery Inventory System.
// Run locally from the project root:
//   php -S localhost:8000 -t .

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

// Extract route path after /api/index.php
$path = $_SERVER['PATH_INFO'] ?? '';
if ($path === '' || $path === false) {
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $script = $_SERVER['SCRIPT_NAME'] ?? '';
    if ($script !== '' && strpos($uri, $script) === 0) {
        $path = substr($uri, strlen($script));
    } else {
        $pos = strpos($uri, '/products');
        if ($pos === false) $pos = strpos($uri, '/categories');
        if ($pos === false) $pos = strpos($uri, '/summary');
        if ($pos === false) $pos = strpos($uri, '/auth');
        $path = $pos !== false ? substr($uri, $pos) : $uri;
    }
}
$path = '/' . trim($path, '/');
$segments = array_values(array_filter(explode('/', trim($path, '/')), fn($s) => $s !== ''));

// Database setup (supports DB_PATH override for automated tests)
$dbPath = getenv('DB_PATH') ?: null;
$db = get_db($dbPath ?: null);
seed_products($db);
seed_admin($db);

$resource = $segments[0] ?? '';

// Auth route: POST /api/index.php/auth/login
if ($resource === 'auth') {
    $action = $segments[1] ?? '';
    if ($action === 'login' && $method === 'POST') {
        try {
            $body = read_json_body();
            $username = trim((string)($body['username'] ?? ''));
            $password = (string)($body['password'] ?? '');

            if ($username === '' || $password === '') {
                json_response([
                    'error' => 'Please enter both username and password.',
                    'errors' => [
                        'username' => $username === '' ? 'This field is required.' : null,
                        'password' => $password === '' ? 'This field is required.' : null,
                    ],
                ], 400);
                exit;
            }

            $lookup = $username;
            if (strtolower($username) === 'admin') {
                $lookup = 'admin@lynamfinefoods.ie';
            }

            $stmt = $db->prepare('SELECT id, username, display_name, password_hash FROM admins WHERE username = :username');
            $stmt->execute([':username' => $lookup]);
            $admin = $stmt->fetch();

            if (!$admin || !password_verify($password, $admin['password_hash'])) {
                json_response(['error' => 'Invalid admin credentials.'], 401);
                exit;
            }

            json_response([
                'message' => 'Signed in successfully.',
                'user' => [
                    'id' => (int)$admin['id'],
                    'username' => $admin['username'],
                    'displayName' => $admin['display_name'],
                ],
            ]);
            exit;
        } catch (InvalidArgumentException $e) {
            json_response(['error' => $e->getMessage()], 400);
            exit;
        }
    }

    json_response(['error' => 'Not found.'], 404);
    exit;
}

$id = isset($segments[1]) && ctype_digit($segments[1]) ? (int)$segments[1] : null;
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
                'POST /api/index.php/auth/login',
                'GET /api/index.php/products',
                'GET /api/index.php/products/{id}',
                'POST /api/index.php/products',
                'PUT /api/index.php/products/{id}',
                'DELETE /api/index.php/products/{id}',
                'GET /api/index.php/categories',
                'GET /api/index.php/summary',
            ],
        ]);
        break;

    default:
        json_response(['error' => 'Not found.'], 404);
        break;
}
