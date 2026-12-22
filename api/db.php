<?php
// api/db.php
// SQLite PDO connection, schema initialization, and seed data for Lynam Fine Foods.

function db_path(): string {
    $dir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data';
    if (!is_dir($dir)) {
        mkdir($dir, 0777, true);
    }
    return $dir . DIRECTORY_SEPARATOR . 'lynam_inventory.sqlite';
}

function get_db(?string $path = null): PDO {
    static $connections = [];
    $path = $path ?: db_path();
    if (isset($connections[$path])) {
        return $connections[$path];
    }

    $pdo = new PDO('sqlite:' . $path);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA foreign_keys = ON;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');

    init_schema($pdo);
    $connections[$path] = $pdo;
    return $pdo;
}

function init_schema(PDO $db): void {
    $db->exec("
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL UNIQUE COLLATE NOCASE,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            unit TEXT NOT NULL,
            unit_price REAL NOT NULL CHECK (unit_price >= 0),
            stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
            reorder_level INTEGER NOT NULL DEFAULT 5 CHECK (reorder_level >= 0),
            supplier_name TEXT DEFAULT '',
            expiry_date TEXT DEFAULT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
        CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);

        CREATE TABLE IF NOT EXISTS admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE COLLATE NOCASE,
            display_name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
    ");
}

function seed_products(PDO $db): int {
    $count = (int)$db->query('SELECT COUNT(*) FROM products')->fetchColumn();
    if ($count > 0) {
        return 0;
    }

    $items = [
        ['LFF-CHE-001', 'Cashel Blue Cheese', 'Dairy & Cheese', '200g', 5.45, 14, 5, 'Tipperary Farmhouse Cheeses', '2027-01-15'],
        ['LFF-BAK-002', 'Sourdough Country Loaf', 'Bakery', '800g', 4.20, 4, 6, 'Artisan Hearth Bakery', '2026-12-24'],
        ['LFF-PAN-003', 'Extra Virgin Olive Oil', 'Pantry', '500ml', 11.90, 22, 5, 'Mediterranean Imports Ltd', '2027-09-30'],
        ['LFF-BEV-004', 'Single-Origin Roast Coffee Beans', 'Beverages', '250g', 8.75, 3, 5, 'Dublin Roastery Co.', '2027-06-01'],
        ['LFF-DEL-005', 'Irish Smoked Salmon', 'Deli', '150g', 7.95, 9, 4, 'Atlantic Smokehouse', '2026-12-31'],
    ];

    $stmt = $db->prepare("INSERT INTO products
        (sku, name, category, unit, unit_price, stock_quantity, reorder_level, supplier_name, expiry_date)
        VALUES (:sku, :name, :category, :unit, :unit_price, :stock_quantity, :reorder_level, :supplier_name, :expiry_date)");

    $db->beginTransaction();
    foreach ($items as $it) {
        $stmt->execute([
            ':sku' => $it[0],
            ':name' => $it[1],
            ':category' => $it[2],
            ':unit' => $it[3],
            ':unit_price' => $it[4],
            ':stock_quantity' => $it[5],
            ':reorder_level' => $it[6],
            ':supplier_name' => $it[7],
            ':expiry_date' => $it[8],
        ]);
    }
    $db->commit();

    return count($items);
}

function seed_admin(PDO $db): int {
    $count = (int)$db->query('SELECT COUNT(*) FROM admins')->fetchColumn();
    if ($count > 0) {
        return 0;
    }

    $stmt = $db->prepare("INSERT INTO admins (username, display_name, password_hash)
        VALUES (:username, :display_name, :password_hash)");
    $stmt->execute([
        ':username' => 'admin@lynamfinefoods.ie',
        ':display_name' => 'Store Admin',
        ':password_hash' => password_hash('admin123', PASSWORD_DEFAULT),
    ]);

    return 1;
}
