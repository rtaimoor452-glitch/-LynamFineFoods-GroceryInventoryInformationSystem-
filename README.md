# Lynam Fine Foods – Grocery Inventory System

A simple inventory web app built for **Lynam Fine Foods** using HTML, CSS, JavaScript (`fetch`), PHP, and SQLite. It lets store staff log in and manage grocery stock in one place without page reloads.

## What it does
- Admin login screen backed by the SQLite `admins` table
- Add, edit, and delete products (with client- and server-side validation)
- Search, category filter, and sorting
- Low-stock and expiring-soon (14 days) views with a quick reorder queue
- Live inventory totals (products, units, stock value, low-stock count)
- CSV export of the current view
- Unit tests and an HTTP integration test

## Project files
```text
api/
  db.php         # SQLite connection, tables, and sample data
  helpers.php    # JSON helpers and input validation
  products.php   # Product CRUD queries and request handling
  index.php      # API router (/auth/login, /products, /categories, /summary)
public/
  index.html     # Login screen and dashboard layout
  styles.css     # Styling
  app.js         # Frontend logic and API calls
tests/
  run.php        # Unit and integration tests
data/
  lynam_inventory.sqlite  # Created automatically on first run (gitignored)
```

## How to run
You need PHP 8+ with `pdo_sqlite` enabled (e.g. XAMPP).

Start the server from the project folder:
```cmd
C:\xampp\php\php.exe -S localhost:8000 -t .
```

Then open **http://localhost:8000/public/** in your browser.

**Default admin login:**
- Username: `admin@lynamfinefoods.ie` (or `admin`)
- Password: `admin123`

## Database
Everything is saved in `data/lynam_inventory.sqlite` inside two tables: `products` and `admins`. You can open it with DB Browser for SQLite or inspect it quickly from Command Prompt:
```cmd
C:\xampp\php\php.exe -r "$db = new PDO('sqlite:data/lynam_inventory.sqlite'); print_r($db->query('SELECT id, sku, name, stock_quantity FROM products')->fetchAll(PDO::FETCH_ASSOC));"
```

## Running tests
```cmd
C:\xampp\php\php.exe tests\run.php
```

## Notes
Credits and any external references are listed in [ATTRIBUTIONS.md](./ATTRIBUTIONS.md). Requirements are documented in [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md).
