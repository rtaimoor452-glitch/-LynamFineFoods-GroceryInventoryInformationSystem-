# Lynam Fine Foods – Grocery Inventory Information System

An API-driven proof-of-concept (PoC) Grocery Inventory Information System built for **Lynam Fine Foods**, a small specialty food and grocery business.

## Organisation Choice & Justification
**Lynam Fine Foods** is an independent fine food and grocery retailer handling a wide variety of perishable and specialty stock (artisan cheeses, bakery items, pantry goods, deli products, and beverages). Managing stock manually or via static spreadsheets creates risks of stock-outs, over-ordering, pricing errors, and expired goods. A lightweight digital Inventory Information System directly addresses these operational pain points while providing a clear, realistic scope for CRUD operations and data integrity features.

## Scope: Full System vs. Proof-of-Concept
- **Full Information System (Documented in `docs/REQUIREMENTS.md` & Google Docs):**
  - Product & Category Management
  - Supplier Directory & Purchase/Restock Orders
  - Point-of-Sale / Stock-Out Adjustments
  - Low-Stock & Expiry Monitoring Alerts
  - Staff User Roles & Audit Logging
  - Inventory Valuation & Sales Reporting
- **Proof-of-Concept Implementation (Built in this Repository):**
  - Full **CRUD** operations (`Create`, `Read`, `Update`, `Delete`) on grocery products via a RESTful JSON API
  - Dynamic single-page frontend (HTML5, CSS3, Vanilla JavaScript `fetch()` updating the DOM without page reloads)
  - Additional features: live search & category filtering, column sorting, client & server validation, SQLite integrity constraints, low-stock flagging, and summary reporting
  - Automated **unit tests** and **integration tests**

## Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch` API + DOM manipulation)
- **Backend:** Node.js, Express
- **Database:** SQLite
- **Testing:** Node.js built-in test runner (`node --test`) + HTTP/DOM integration tests

## Planned Project Structure
```text
├── docs/
│   └── REQUIREMENTS.md      # Full IS & PoC requirements specification
├── src/
│   ├── db/
│   │   ├── schema.sql       # SQLite schema & integrity constraints
│   │   └── database.js      # Database connection, setup & seed helpers
│   ├── routes/              # REST API routes (Day 2)
│   ├── validators/          # Shared validation helpers (Day 2–3)
│   └── app.js               # Express app configuration (Day 2)
├── public/                  # HTML5, CSS3 & frontend JS (Day 3–4)
├── tests/                   # Unit & integration tests (Day 5)
├── ATTRIBUTIONS.md          # Third-party libraries, licences & references
└── README.md
```

## Development & Attribution Policy
This repository is developed incrementally with clear, small commits on public GitHub. All third-party packages, references, and external assistance are documented in [ATTRIBUTIONS.md](./ATTRIBUTIONS.md).
