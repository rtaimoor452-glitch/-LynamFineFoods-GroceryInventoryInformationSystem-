# Information System Requirements – Lynam Fine Foods

## 1. Organisational Context
**Organisation:** Lynam Fine Foods (fictional but realistic independent specialty grocery and fine food retailer).

**Business context:** Lynam Fine Foods sells perishable and ambient grocery items such as artisan cheeses, bakery goods, deli products, pantry items, and beverages. Stock is currently tracked manually/spreadsheet-style, which creates risks of:
- stock-outs of popular items,
- over-ordering and waste (especially perishables),
- pricing/quantity errors,
- poor visibility of low-stock and inventory value.

**Objective:** Specify the requirements for a Grocery Inventory Information System and implement a proof-of-concept (PoC) that demonstrates core CRUD inventory management using an API-driven web application.

---

## 2. Full Information System Requirements (Proposed)

### 2.1 Stakeholders / Users
- **Store Manager:** manages catalogue, reviews stock value/low-stock reports, sets reorder levels.
- **Store Assistant:** updates stock quantities, adds new deliveries/items, checks product details.
- **Owner (read/reporting):** views summary reports and stock status.

### 2.2 Functional Requirements (Full System)
1. **Product & Category Management**
   - Create/read/update/delete products and categories.
   - Store SKU, name, category, unit, cost/sell price, supplier, expiry date, reorder threshold.
2. **Supplier Management**
   - Maintain supplier contact details and supplied products.
3. **Stock Control (Inventory Movements)**
   - Record stock-in (deliveries), stock-out (sales/spoilage/waste), and adjustments.
   - Maintain current quantity on hand and movement history (audit trail).
4. **Search, Sort & Filtering**
   - Search by SKU/name/supplier/category.
   - Sort by name, stock, price, expiry date.
5. **Alerts & Reporting**
   - Low-stock report (quantity <= reorder level).
   - Expiring-soon report.
   - Inventory valuation (total units / stock value).
6. **Validation & Data Integrity**
   - Required fields, numeric/range validation, unique SKU, valid dates.
   - Prevent negative stock and invalid price values.
7. **Security & Access (future)**
   - Login/roles (manager vs assistant), audit logs, protected API endpoints.

### 2.3 Non-Functional Requirements (Full System)
- **Usability:** simple, clear UI; fast CRUD workflows.
- **Reliability:** persistent storage, consistent validation, safe error handling.
- **Maintainability:** modular code, clear API, documented setup.
- **Performance:** responsive for small-business dataset (hundreds to low thousands of products).
- **Security:** authentication/authorisation, input validation, least-privilege DB access (future).

### 2.4 Data Requirements (Full System – high level)
Main entities (proposed):
- **Category**(category_id, name, description)
- **Supplier**(supplier_id, name, contact_person, phone, email)
- **Product**(product_id, sku, name, category_id, supplier_id, unit, unit_price, cost_price, reorder_level, expiry_date)
- **Inventory**(inventory_id, product_id, quantity_on_hand, last_updated)
- **StockMovement**(movement_id, product_id, movement_type[IN/OUT/ADJUST], quantity, reason, movement_date, user_id)
- **User**(user_id, name, role, username, password_hash) *(future)*

---

## 3. Proof-of-Concept (PoC) Scope (Implemented)

The PoC implements the core of the full system: **Product Inventory CRUD**.

### 3.1 Implemented Entity: `products`
| Field | Type | Constraints / Notes |
|---|---|---|
| `id` | INTEGER | Primary key, autoincrement |
| `sku` | TEXT | Required, unique, non-empty |
| `name` | TEXT | Required, non-empty |
| `category` | TEXT | Required, non-empty |
| `unit` | TEXT | Required (e.g. 200g, 500ml, each) |
| `unit_price` | REAL | Required, numeric, `>= 0` |
| `stock_quantity` | INTEGER | Required, integer, `>= 0` |
| `reorder_level` | INTEGER | Required, integer, `>= 0` (default 5) |
| `supplier_name` | TEXT | Optional |
| `expiry_date` | TEXT | Optional ISO date `YYYY-MM-DD` |
| `created_at` | TEXT | Auto timestamp |
| `updated_at` | TEXT | Auto timestamp |

### 3.2 CRUD Operations (PoC)
- **Create:** Add a product (`POST /api/index.php/products`)
- **Read:** List/search/filter/sort products (`GET /api/index.php/products`) and get one product (`GET /api/index.php/products/{id}`)
- **Update:** Edit a product (`PUT /api/index.php/products/{id}`)
- **Delete:** Remove a product (`DELETE /api/index.php/products/{id}`)

### 3.3 Additional Features (PoC)
- Search by name/SKU/supplier/category keyword (`q`)
- Category filter
- Sorting (name, price, stock, expiry, updated) + order
- Client-side and server-side validation
- SQLite integrity constraints (`UNIQUE`, `CHECK`, `NOT NULL`)
- Low-stock visual indicator and low-stock count
- Inventory summary report (total products, total units, total stock value, low-stock items)

### 3.4 Architecture
- **Frontend:** HTML5/CSS3/Vanilla JavaScript. User enters data in HTML form inputs; JS sends `fetch()` requests to API and renders results into the DOM (tables/messages/summary cards). No post-and-refresh workflow.
- **Backend:** PHP REST-style JSON API.
- **Database:** SQLite (file DB) accessed via PDO prepared statements.

### 3.5 Testing (PoC)
- **Unit tests:** validation and CRUD/data-function tests (PHP).
- **Integration test:** starts PHP built-in server, performs real HTTP API requests against the running backend and SQLite DB (frontend-backend interaction path verified by API over HTTP; browser UI manually testable).

### 3.6 Out of Scope for PoC (documented only)
- Authentication/roles
- Supplier and category master tables as separate CRUD screens
- Stock movement audit history
- Sales/POS integration
- Expiry email alerts
