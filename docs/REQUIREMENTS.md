# Information System Requirements – Lynam Fine Foods

## 1. Organisational Context
**Organisation:** Lynam Fine Foods (independent specialty grocery and fine food store).  
**Business Problem:** Manual tracking of high-turnover and specialty grocery items leads to inaccurate stock counts, missed reorders, and lack of visibility into inventory value.  
**Objective:** Specify the full Grocery Inventory Information System and implement a working proof-of-concept (PoC) focused on core product inventory management.

---

## 2. Full Information System Requirements (Logical Scope)

### 2.1 Core Modules
1. **Product & Inventory Management:** Maintain product catalogue (SKU, name, category, unit, price, stock level, reorder threshold, expiry date).
2. **Supplier Management:** Track supplier contact details, lead times, and supplied product mappings.
3. **Purchasing & Restocking:** Create purchase orders and automatically increment stock levels upon delivery confirmation.
4. **Sales / Stock-Out Tracking:** Deduct sold or spoiled quantities and log adjustment reasons.
5. **User Access Control:** Differentiate between store staff (view/update stock) and store managers (create/delete items, view financial summaries).
6. **Reporting & Alerts:** Generate low-stock reorder lists, expiring-stock warnings, and total stock valuation reports.

---

## 3. Proof-of-Concept (PoC) Requirements (Implemented Scope)

### 3.1 Data Requirements (`products` Entity)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | Integer | Primary key, auto-incremented |
| `sku` | Text | Required, unique product code (e.g., `LFF-CHE-001`) |
| `name` | Text | Required, non-empty product name |
| `category` | Text | Required (e.g., Dairy & Cheese, Bakery, Pantry, Beverages, Deli) |
| `unit` | Text | Required measurement unit (e.g., `each`, `200g`, `500ml`, `1kg`) |
| `unit_price` | Real | Required, numeric, `>= 0` |
| `stock_quantity` | Integer | Required, whole number, `>= 0` |
| `reorder_level` | Integer | Required, whole number, `>= 0` (triggers low-stock alert when `stock_quantity <= reorder_level`) |
| `supplier_name` | Text | Optional supplier label |
| `expiry_date` | Text | Optional ISO date (`YYYY-MM-DD`) |
| `created_at` | Text | Auto-generated ISO timestamp |
| `updated_at` | Text | Auto-updated ISO timestamp |

### 3.2 Core CRUD Functional Requirements
- **Create:** Add a new grocery item via `POST /api/products` from an HTML form without page reload.
- **Read:** Retrieve all products via `GET /api/products` (and single item via `GET /api/products/:id`) and render them dynamically in an HTML table.
- **Update:** Edit product details or adjust stock quantity via `PUT /api/products/:id` and refresh the DOM row/table.
- **Delete:** Remove a discontinued product via `DELETE /api/products/:id` with confirmation and immediate DOM update.

### 3.3 Additional Features
- **Search & Filter:** Filter products by keyword (name/SKU/supplier) and category.
- **Sorting:** Sort inventory by name, price, or stock quantity (ascending/descending).
- **Validation & Data Integrity:** Enforce required fields, non-negative numbers, valid ISO expiry dates, and unique SKUs on both client and server (`400` / `409` JSON error responses), backed by SQLite `CHECK` and `UNIQUE` constraints.
- **Reporting & Alerts:** Display live inventory summary metrics (total products, total units, total stock value, low-stock count) and visually highlight low-stock items.

### 3.4 Architecture & Testing Requirements
- **Architecture:** Single-page HTML5/CSS3/JS frontend communicating exclusively through `fetch()` JSON API calls to a Node.js + Express backend persisted in SQLite.
- **Testing:**
  - Unit tests covering validation rules and CRUD data-access functions.
  - At least one end-to-end integration test exercising frontend DOM interactions against the live Node.js API and SQLite database.
