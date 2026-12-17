# Lynam Fine Foods – Grocery Inventory Information System

An API-driven proof-of-concept Grocery Inventory Information System built for **Lynam Fine Foods**, an independent specialty grocery and fine food retailer.

> **Technology note (assignment compliance):** The assignment specification states "The system must be developed using JavaScript." This implementation uses **HTML5/CSS3/JavaScript for the frontend** (all UI interactions use `fetch()` API calls and DOM updates, no post-and-refresh) and **PHP + SQLite for the backend API/storage**. This was a deliberate stack choice by the student; the JavaScript-language requirement should be discussed with the module lecturer. The frontend behaviour, API architecture, CRUD functionality, and testing requirements are fully met.

## Organisation Choice & Justification
**Lynam Fine Foods** is an independent fine food and grocery retailer handling perishable and specialty stock (artisan cheeses, bakery items, pantry goods, deli products, beverages). Manual/spreadsheet tracking creates risks of stock-outs, over-ordering, pricing errors, and expired goods. A lightweight digital inventory system addresses these pain points with a realistic scope for CRUD operations and data integrity.

## Scope

### Full System (documented)
- Product & Category Management
- Supplier Directory & Purchase/Restock Orders
- Stock-In / Stock-Out (sales/spoilage) adjustments
- Low-stock & expiry monitoring alerts
- Staff user roles & audit logging
- Inventory valuation & reporting

### Proof-of-Concept (implemented in this repo)
- Full **CRUD** for grocery products via a RESTful JSON API (`/api/products`)
- Single-page frontend (HTML5, CSS3, Vanilla JavaScript) that uses `fetch()` to call the API and updates the DOM dynamically (no page reloads)
- Additional features: search, category filter, sorting, client+server validation, SQLite integrity constraints, low-stock highlighting, live inventory summary (total items, units, stock value, low-stock count)
- Automated tests: unit tests for key CRUD/validation functions + 1 integration test (frontend/API interaction over HTTP)

## Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API, DOM manipulation)
- **Backend:** PHP 8+ (built-in development server / any PHP-capable host)
- **Database:** SQLite (via PHP PDO)
- **Testing:** PHP test scripts (no external dependency)

## Project Structure
```text
api/
  db.php              # PDO SQLite connection, schema init, seed data
  helpers.php         # Validation + JSON response helpers (unit-tested)
  products.php        # Product CRUD data functions (unit-tested) + request handling
  index.php           # API router (entry point)
public/
  index.html          # Single-page UI
  styles.css          # Basic layout (uncomplicated, functional)
  app.js              # Frontend logic: fetch() API calls + DOM rendering
tests/
  run.php             # Runs unit tests + integration test
docs/
  REQUIREMENTS.md     # Full requirements & PoC scope
data/                 # SQLite DB created at runtime (gitignored)
ATTRIBUTIONS.md
README.md
```

## How to Run

### 1. Requirements
- PHP 8.0+ with `pdo_sqlite` extension enabled

Check:
```bash
php -v
php -m | findstr sqlite
```

### 2. Start the application
From the project root:
```bash
php -S localhost:8000 -t .
```
Then open: http://localhost:8000/public/

The API is available at: http://localhost:8000/api/index.php/products

### 3. Run tests
From the project root:
```bash
php tests/run.php
```

## API Endpoints (Products)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/index.php/products` | List products (supports `q`, `category`, `sort`, `order`) |
| GET | `/api/index.php/products/{id}` | Get one product |
| POST | `/api/index.php/products` | Create a product (JSON body) |
| PUT | `/api/index.php/products/{id}` | Update a product (JSON body) |
| DELETE | `/api/index.php/products/{id}` | Delete a product |
| GET | `/api/index.php/categories` | List distinct categories |
| GET | `/api/index.php/summary` | Inventory summary report |

### Example JSON (create/update)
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

## Development & Attribution
Developed incrementally with Git commits. Third-party references and any assistance are documented in [ATTRIBUTIONS.md](./ATTRIBUTIONS.md).
