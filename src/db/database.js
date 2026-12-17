const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const DEFAULT_DB_PATH = path.join(__dirname, '..', '..', 'data', 'inventory.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

const SAMPLE_PRODUCTS = [
  {
    sku: 'LFF-CHE-001',
    name: 'Cashel Blue Cheese',
    category: 'Dairy & Cheese',
    unit: '200g',
    unit_price: 5.45,
    stock_quantity: 14,
    reorder_level: 5,
    supplier_name: 'Tipperary Farmhouse Cheeses',
    expiry_date: '2027-01-15',
  },
  {
    sku: 'LFF-BAK-002',
    name: 'Sourdough Country Loaf',
    category: 'Bakery',
    unit: '800g',
    unit_price: 4.2,
    stock_quantity: 4,
    reorder_level: 6,
    supplier_name: 'Artisan Hearth Bakery',
    expiry_date: '2026-12-20',
  },
  {
    sku: 'LFF-PAN-003',
    name: 'Extra Virgin Olive Oil',
    category: 'Pantry',
    unit: '500ml',
    unit_price: 11.9,
    stock_quantity: 22,
    reorder_level: 5,
    supplier_name: 'Mediterranean Imports Ltd',
    expiry_date: '2027-09-30',
  },
  {
    sku: 'LFF-BEV-004',
    name: 'Single-Origin Roast Coffee Beans',
    category: 'Beverages',
    unit: '250g',
    unit_price: 8.75,
    stock_quantity: 3,
    reorder_level: 5,
    supplier_name: 'Dublin Roastery Co.',
    expiry_date: '2027-06-01',
  },
];

/**
 * Opens the SQLite database and applies the inventory schema.
 * Accepts ':memory:' for isolated testing or a file path for persistent storage.
 */
function initDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');

  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
  return db;
}

/**
 * Seeds starter Lynam Fine Foods grocery items when the products table is empty.
 * Returns the number of rows inserted.
 */
function seedDefaultProducts(db) {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (count > 0) {
    return 0;
  }

  const insertStmt = db.prepare(`
    INSERT INTO products (
      sku, name, category, unit, unit_price,
      stock_quantity, reorder_level, supplier_name, expiry_date
    ) VALUES (
      @sku, @name, @category, @unit, @unit_price,
      @stock_quantity, @reorder_level, @supplier_name, @expiry_date
    )
  `);

  const insertMany = db.transaction((items) => {
    for (const item of items) {
      insertStmt.run(item);
    }
    return items.length;
  });

  return insertMany(SAMPLE_PRODUCTS);
}

module.exports = {
  DEFAULT_DB_PATH,
  SAMPLE_PRODUCTS,
  initDatabase,
  seedDefaultProducts,
};
