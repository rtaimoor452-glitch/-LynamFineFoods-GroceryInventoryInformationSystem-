# Lynam Fine Foods – Grocery Inventory Information System
**Project Documentation & Requirements Specification**

---

## 1. Executive Summary
**Lynam Fine Foods – Grocery Inventory Information System** is a web-based, API-driven inventory management proof-of-concept built for an independent specialty grocery and fine food retailer. It replaces error-prone spreadsheets with a clean single-page console where authorized staff can sign in, manage product records, monitor low-stock and expiring goods, view real-time stock valuation, and export reports.

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch()` API, dynamic DOM updates, no page reloads)
- **Backend:** PHP 8+ REST-style JSON API
- **Database:** SQLite (`data/lynam_inventory.sqlite`) accessed via PHP PDO prepared statements
- **Testing:** Automated PHP unit and HTTP integration test suite (`tests/run.php`)

---

## 2. Organisation Context & Problem Statement
Lynam Fine Foods sells perishable and ambient specialty groceries (artisan cheeses, bakery items, deli products, pantry goods, and beverages). Tracking stock manually causes:
- Frequent stock-outs of fast-moving items
- Over-ordering and spoilage of perishable goods
- Manual pricing, SKU, and quantity errors
- Limited visibility into total inventory value and reorder needs

**Goal:** Deliver a lightweight, reliable digital inventory console supporting secure admin entry, full product CRUD operations, validation, alerts, and reporting.

---

## 3. What the Website Does (Implemented Features)

### 3.1 Admin Login & Session Flow
- Dedicated split-panel **Admin Login** screen (`#login-screen`) shown before accessing the dashboard
- Authenticates against the SQLite `admins` table via `POST /api/index.php/auth/login` using `password_hash()` / `password_verify()`
- Supports **Show / Hide password** toggle, inline validation errors, and **Keep me signed in** (`localStorage` vs `sessionStorage`)
- **Sign Out** button clears the active session and returns to the login screen
- Default seeded account: `admin@lynamfinefoods.ie` (or `admin`) / `admin123`

### 3.2 Inventory Dashboard & KPI Cards
- **Total Products:** Count of unique catalog items (SKUs)
- **Total Units:** Sum of stock quantities currently on hand
- **Stock Value (€):** Live retail valuation calculated as `SUM(stock_quantity * unit_price)`
- **Low Stock Count:** Number of products where `stock_quantity <= reorder_level`, plus a live count of items expiring within 14 days

### 3.3 Views, Search, Filter & Sorting
- Sidebar view switcher:
  - **All Inventory** – full product catalog
  - **Low Stock Alerts** – items at or below reorder threshold
  - **Expiring Soon (14d)** – items expiring within 14 days (or already expired)
- Debounced keyword search across **name**, **SKU**, **supplier**, and **category**
- **Category dropdown filter** populated dynamically from stored products
- **Sorting** by recently updated, name, SKU, category, unit price, stock quantity, or expiry date (ascending/descending)
- **Reset Filters** button restores default view

### 3.4 Product Management (Full CRUD via Slide-Over Drawer)
- **Create:** Add new products through the `#product-drawer` form (`POST /api/index.php/products`)
- **Read:** Browse table rows, stock-by-category bars, reorder queue, and top suppliers
- **Update:** Click **Edit** on any row (or reorder queue item) to modify fields (`PUT /api/index.php/products/{id}`)
- **Delete:** Remove products with confirmation prompt (`DELETE /api/index.php/products/{id}`)
- **No page reloads:** Every change calls the PHP API via `fetch()` and updates the UI dynamically

### 3.5 Additional Insights & Reporting
- **Stock by Category** horizontal bar breakdown in the left sidebar
- **Reorder Queue** panel highlighting items needing restock (clickable to edit)
- **Top Suppliers** panel ranked by units on hand
- **Export CSV** downloads the currently visible filtered view as `lynam-inventory.csv`
- **Connection status indicator:** Shows `Live PHP/SQLite API` when connected to the PHP server, or `Local Preview (API offline)` using browser `localStorage` if opened without the server

### 3.6 Validation & Data Integrity
- **Client-side validation (`public/app.js`):** Checks required fields, non-negative numbers, whole-number quantities, and valid `YYYY-MM-DD` expiry dates before sending requests
- **Server-side validation (`api/helpers.php`):** Enforces required fields, max string lengths, numeric ranges, integer checks, and strict calendar date validation (`2027-02-30` is rejected)
- **Database constraints (`api/db.php`):** `NOT NULL`, `UNIQUE COLLATE NOCASE` on `sku` (returns HTTP `409` on duplicates), and `CHECK (... >= 0)` on prices and quantities

---

## 4. System Architecture & File Structure

```text
.
├── api/
│   ├── db.php         # PDO SQLite connection, schema init, product & admin seeders
│   ├── helpers.php    # JSON helpers, input normalization, validation, sort/order sanitizers
│   ├── products.php   # Product CRUD queries, categories, summary, HTTP handler
│   └── index.php      # REST router (/auth/login, /products, /categories, /summary)
├── public/
│   ├── index.html     # Admin login screen, dashboard shell, KPI cards, table, drawer
│   ├── styles.css     # Responsive layout, theme variables, login & dashboard styling
│   └── app.js         # Fetch API client, auth flow, validation, DOM rendering, CSV export
├── tests/
│   └── run.php        # Automated unit tests + HTTP integration test suite
├── data/
│   └── lynam_inventory.sqlite  # Runtime SQLite database (auto-created, gitignored)
├── docs/
│   └── REQUIREMENTS.md  # This project documentation & requirements specification
├── README.md          # Quick start guide
└── ATTRIBUTIONS.md    # Credits and third-party references
```

### Request Flow
1. User interacts with `public/index.html` (login form, search, add/edit/delete drawer).
2. `public/app.js` sends a JSON `fetch()` request to `../api/index.php/...`.
3. `api/index.php` routes the request, opens `data/lynam_inventory.sqlite` via `api/db.php`, and seeds initial records if the database is empty.
4. `api/helpers.php` validates incoming JSON payloads; `api/products.php` executes prepared SQL statements.
5. JSON response returns with appropriate HTTP status (`200`, `201`, `400`, `401`, `404`, `409`, `500`), and `public/app.js` updates the DOM immediately.

---

## 5. Database Schema (`data/lynam_inventory.sqlite`)

### Table: `products`
| Column | Type | Constraints / Description |
|---|---|---|
| `id` | `INTEGER` | Primary key, autoincrement |
| `sku` | `TEXT` | `NOT NULL`, `UNIQUE COLLATE NOCASE` (unique product code) |
| `name` | `TEXT` | `NOT NULL` (max 120 chars) |
| `category` | `TEXT` | `NOT NULL` (max 60 chars) |
| `unit` | `TEXT` | `NOT NULL` (e.g. `200g`, `500ml`, `each`) |
| `unit_price` | `REAL` | `NOT NULL`, `CHECK (unit_price >= 0)` |
| `stock_quantity` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (stock_quantity >= 0)` |
| `reorder_level` | `INTEGER` | `NOT NULL`, `DEFAULT 5`, `CHECK (reorder_level >= 0)` |
| `supplier_name` | `TEXT` | Optional (default empty string) |
| `expiry_date` | `TEXT` | Optional ISO date (`YYYY-MM-DD`) |
| `created_at` | `TEXT` | Auto-generated UTC timestamp |
| `updated_at` | `TEXT` | Auto-updated UTC timestamp |

Indexes: `idx_products_category` on `products(category)`, `idx_products_name` on `products(name)`.

### Table: `admins`
| Column | Type | Constraints / Description |
|---|---|---|
| `id` | `INTEGER` | Primary key, autoincrement |
| `username` | `TEXT` | `NOT NULL`, `UNIQUE COLLATE NOCASE` |
| `display_name` | `TEXT` | `NOT NULL` |
| `password_hash` | `TEXT` | `NOT NULL` (`password_hash()` bcrypt/default hash) |
| `created_at` | `TEXT` | Auto-generated UTC timestamp |

---

## 6. REST API Reference

Base URL (local dev server): `http://localhost:8000/api/index.php`

| Method | Endpoint | Description | Success Status |
|---|---|---|---|
| `POST` | `/auth/login` | Authenticate admin (`username`, `password`) | `200 OK` (`401` on invalid) |
| `GET` | `/products` | List products (`?q=`, `?category=`, `?sort=`, `?order=`) | `200 OK` |
| `GET` | `/products/{id}` | Retrieve a single product by ID | `200 OK` (`404` if missing) |
| `POST` | `/products` | Create a new product (JSON body) | `201 Created` (`400` / `409` on error) |
| `PUT` | `/products/{id}` | Update an existing product (JSON body) | `200 OK` (`400` / `404` / `409`) |
| `DELETE` | `/products/{id}` | Delete a product by ID | `200 OK` (`404` if missing) |
| `GET` | `/categories` | List distinct product categories | `200 OK` |
| `GET` | `/summary` | Return totals (`total_products`, `total_units`, `stock_value`, `low_stock_count`) | `200 OK` |

### Sample Create / Update Payload
```json
{
  "sku": "LFF-CHE-001",
  "name": "Cashel Blue Cheese",
  "category": "Dairy & Cheese",
  "unit": "200g",
  "unit_price": 5.45,
  "stock_quantity": 14,
  "reorder_level": 5,
  "supplier_name": "Tipperary Farmhouse Cheeses",
  "expiry_date": "2027-01-15"
}
```

---

## 7. Setup & How to Run Locally

**Requirements:** PHP 8.0+ with the `pdo_sqlite` extension enabled (e.g. XAMPP at `C:\xampp\php\php.exe`).

1. Open Command Prompt in the project root folder.
2. Start the built-in PHP server:
   ```cmd
   C:\xampp\php\php.exe -S localhost:8000 -t .
   ```
3. Open **http://localhost:8000/public/** in your browser.
4. Sign in with `admin@lynamfinefoods.ie` / `admin123`.
5. Confirm the sidebar status reads **Live PHP/SQLite API**.

### Inspecting the SQLite Database
- **Visual:** Open `data/lynam_inventory.sqlite` in **DB Browser for SQLite** → **Browse Data** → select `products` or `admins` from the **Table** dropdown.
- **Terminal (Command Prompt):**
  ```cmd
  C:\xampp\php\php.exe -r "$db = new PDO('sqlite:data/lynam_inventory.sqlite'); print_r($db->query('SELECT id, sku, name, stock_quantity FROM products')->fetchAll(PDO::FETCH_ASSOC));"
  ```

---

## 8. Testing & Verification

Run the automated test suite from the project root:
```cmd
C:\xampp\php\php.exe tests\run.php
```

**Test coverage (`15 passed, 0 failed`):**
- **6 Validation Unit Tests:** valid product, missing required fields, negative price/stock/reorder, invalid calendar date, optional empty fields, non-integer stock quantity
- **8 CRUD & SQLite Unit Tests:** create, search/category filtering, missing ID handling, update, delete (including missing ID), summary totals & low-stock count, duplicate SKU `UNIQUE` constraint, and `seed_admin()` password hashing/verification
- **1 HTTP Integration Test:** launches an isolated PHP server with a temporary `DB_PATH` SQLite database and exercises `POST /auth/login` (`401` and `200`), `POST /products` (`201`), `GET /products`, `GET /products/{id}`, `PUT /products/{id}`, `GET /categories`, `GET /summary`, `DELETE /products/{id}`, and `404` confirmation

---

## 9. Non-Functional Requirements
- **Usability:** Responsive layout for desktop, tablet, and mobile; slide-over drawer form and clear status feedback
- **Reliability:** Persistent SQLite storage with prepared statements and transaction-safe seeding
- **Maintainability:** Clear separation between router (`index.php`), handler/queries (`products.php`), validation (`helpers.php`), and DB setup (`db.php`)
- **Security (PoC baseline):** Password hashing for admin accounts, HTML escaping in DOM rendering, parameterized SQL queries

---

## 10. Future Enhancements (Out of Scope for Current PoC)
- Server-side session tokens / JWT protecting all product CRUD endpoints (currently `/auth/login` verifies credentials while CRUD endpoints are open for local PoC simplicity)
- Role-based access control (Manager vs. Store Assistant vs. Owner)
- Dedicated `categories` and `suppliers` CRUD tables
- `stock_movements` audit trail for stock-in, sales, and spoilage
- Automated email alerts for low-stock and expiring products
- Point-of-Sale (POS) integration
