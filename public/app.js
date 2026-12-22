// public/app.js
// Lynam Fine Foods - Grocery Inventory Frontend
// Uses fetch() against ../api/index.php with automatic local preview fallback when the API is not yet running.

(() => {
  'use strict';

  const API_BASE = '../api/index.php';
  const DEMO_STORAGE_KEY = 'lynam_inventory_demo_v1';
  const AUTH_STORAGE_KEY = 'lynam_admin_session_v1';
  const DEMO_ADMIN = {
    usernames: ['admin@lynamfinefoods.ie', 'admin'],
    password: 'admin123',
    displayName: 'Store Admin'
  };

  const SEED_DEMO_PRODUCTS = [
    {
      id: 1,
      sku: 'LFF-CHE-001',
      name: 'Cashel Blue Cheese',
      category: 'Dairy & Cheese',
      unit: '200g',
      unit_price: 5.45,
      stock_quantity: 14,
      reorder_level: 5,
      supplier_name: 'Tipperary Farmhouse Cheeses',
      expiry_date: offsetDaysISO(27),
      updated_at: new Date().toISOString()
    },
    {
      id: 2,
      sku: 'LFF-BAK-002',
      name: 'Sourdough Country Loaf',
      category: 'Bakery',
      unit: '800g',
      unit_price: 4.2,
      stock_quantity: 4,
      reorder_level: 6,
      supplier_name: 'Artisan Hearth Bakery',
      expiry_date: offsetDaysISO(2),
      updated_at: new Date().toISOString()
    },
    {
      id: 3,
      sku: 'LFF-PAN-003',
      name: 'Extra Virgin Olive Oil',
      category: 'Pantry',
      unit: '500ml',
      unit_price: 11.9,
      stock_quantity: 22,
      reorder_level: 5,
      supplier_name: 'Mediterranean Imports Ltd',
      expiry_date: offsetDaysISO(280),
      updated_at: new Date().toISOString()
    },
    {
      id: 4,
      sku: 'LFF-BEV-004',
      name: 'Single-Origin Roast Coffee Beans',
      category: 'Beverages',
      unit: '250g',
      unit_price: 8.75,
      stock_quantity: 3,
      reorder_level: 5,
      supplier_name: 'Dublin Roastery Co.',
      expiry_date: offsetDaysISO(160),
      updated_at: new Date().toISOString()
    },
    {
      id: 5,
      sku: 'LFF-DEL-005',
      name: 'Irish Smoked Salmon',
      category: 'Deli',
      unit: '150g',
      unit_price: 7.95,
      stock_quantity: 9,
      reorder_level: 4,
      supplier_name: 'Atlantic Smokehouse',
      expiry_date: offsetDaysISO(9),
      updated_at: new Date().toISOString()
    }
  ];

  function offsetDaysISO(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  const state = {
    allProducts: [],
    products: [],
    categories: [],
    editingId: null,
    activeView: 'all', // 'all' | 'low-stock' | 'expiring'
    mode: 'checking',  // 'checking' | 'live' | 'demo'
    user: null
  };

  // ---------- DOM Helpers ----------
  const $ = (id) => document.getElementById(id);
  const loginScreen = $('login-screen');
  const appShell = $('app-shell');
  const loginForm = $('login-form');
  const loginErrorEl = $('login-error');
  const tbody = $('products-tbody');
  const form = $('product-form');
  const messageEl = $('message');
  const drawer = $('product-drawer');
  const drawerBackdrop = $('drawer-backdrop');
  const sidebar = $('sidebar');
  const sidebarBackdrop = $('sidebar-backdrop');

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function money(value) {
    return '€' + Number(value || 0).toFixed(2);
  }

  function showMessage(text, type = 'info') {
    messageEl.textContent = text;
    messageEl.className = `message show ${type}`;
  }

  function clearMessage() {
    messageEl.textContent = '';
    messageEl.className = 'message';
  }

  function clearErrors() {
    document.querySelectorAll('[data-error-for]').forEach((el) => {
      el.textContent = '';
    });
  }

  function showErrors(errors) {
    clearErrors();
    if (!errors || typeof errors !== 'object') return;
    Object.entries(errors).forEach(([field, msg]) => {
      const el = document.querySelector(`[data-error-for="${field}"]`);
      if (el) el.textContent = msg;
    });
  }

  function setConnectionMode(mode) {
    state.mode = mode;
    const chip = $('connection-status');
    const label = $('connection-label');
    chip.setAttribute('data-mode', mode);
    if (mode === 'live') label.textContent = 'Live PHP/SQLite API';
    else if (mode === 'demo') label.textContent = 'Local Preview (API offline)';
    else label.textContent = 'Connecting to API...';
  }

  // ---------- Expiry & Stock Helpers ----------
  function daysUntilExpiry(isoDate) {
    if (!isoDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(isoDate + 'T00:00:00');
    if (Number.isNaN(target.getTime())) return null;
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function isLowStock(product) {
    return Number(product.stock_quantity) <= Number(product.reorder_level);
  }

  function isExpiringSoon(product, windowDays = 14) {
    const days = daysUntilExpiry(product.expiry_date);
    return days !== null && days <= windowDays;
  }

  // ---------- Local Preview Store (only used when backend API is unavailable) ----------
  function readDemoStore() {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {
      // ignore storage errors
    }
    writeDemoStore(SEED_DEMO_PRODUCTS);
    return SEED_DEMO_PRODUCTS.map((item) => ({ ...item }));
  }

  function writeDemoStore(items) {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
    } catch (_) {
      // ignore storage errors
    }
  }

  function queryDemoProducts(opts) {
    const q = (opts.q || '').toLowerCase();
    const category = opts.category || '';
    const sort = opts.sort || 'updated_at';
    const order = (opts.order || 'desc').toLowerCase() === 'asc' ? 1 : -1;

    let rows = readDemoStore().filter((p) => {
      if (category && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.supplier_name || ''} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    rows.sort((a, b) => {
      const av = a[sort] ?? '';
      const bv = b[sort] ?? '';
      if (sort === 'unit_price' || sort === 'stock_quantity' || sort === 'reorder_level' || sort === 'id') {
        return (Number(av) - Number(bv)) * order;
      }
      return String(av).localeCompare(String(bv)) * order;
    });

    return rows;
  }

  // ---------- API Layer ----------
  async function apiRequest(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      const err = new Error('API returned non-JSON response.');
      err.isOfflineOrUnbuilt = true;
      throw err;
    }

    if (data === null) {
      const err = new Error('API returned an empty response.');
      err.isOfflineOrUnbuilt = true;
      throw err;
    }

    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function saveProductData(payload, editId) {
    if (state.mode === 'demo') {
      const items = readDemoStore();
      const dup = items.find(
        (p) => p.sku.toLowerCase() === payload.sku.toLowerCase() && Number(p.id) !== Number(editId || 0)
      );
      if (dup) {
        const err = new Error('Validation failed.');
        err.data = { errors: { sku: 'SKU must be unique. This SKU already exists.' } };
        throw err;
      }

      const now = new Date().toISOString();
      if (editId) {
        const idx = items.findIndex((p) => Number(p.id) === Number(editId));
        if (idx === -1) throw new Error('Product not found.');
        items[idx] = { ...items[idx], ...payload, id: Number(editId), updated_at: now };
        writeDemoStore(items);
        return { message: 'Product updated (local preview).', data: items[idx] };
      }

      const nextId = items.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
      const created = { ...payload, id: nextId, updated_at: now };
      items.unshift(created);
      writeDemoStore(items);
      return { message: 'Product created (local preview).', data: created };
    }

    const url = editId ? `/products/${editId}` : '/products';
    const method = editId ? 'PUT' : 'POST';
    return apiRequest(url, { method, body: JSON.stringify(payload) });
  }

  async function deleteProductData(id) {
    if (state.mode === 'demo') {
      const items = readDemoStore().filter((p) => Number(p.id) !== Number(id));
      writeDemoStore(items);
      return { message: 'Product deleted (local preview).' };
    }
    return apiRequest(`/products/${id}`, { method: 'DELETE' });
  }

  // ---------- Load & Render ----------
  function getQueryOptions() {
    return {
      q: $('search').value.trim(),
      category: $('filter-category').value,
      sort: $('sort-by').value,
      order: $('sort-order').value
    };
  }

  async function refreshAll() {
    const opts = getQueryOptions();
    const params = new URLSearchParams();
    if (opts.q) params.set('q', opts.q);
    if (opts.category) params.set('category', opts.category);
    if (opts.sort) params.set('sort', opts.sort);
    if (opts.order) params.set('order', opts.order);
    const qs = params.toString();

    try {
      const [allRes, filteredRes, summaryRes, catRes] = await Promise.all([
        apiRequest('/products'),
        apiRequest('/products' + (qs ? `?${qs}` : '')),
        apiRequest('/summary'),
        apiRequest('/categories')
      ]);

      setConnectionMode('live');
      state.allProducts = Array.isArray(allRes.data) ? allRes.data : [];
      state.products = Array.isArray(filteredRes.data) ? filteredRes.data : [];
      state.categories = Array.isArray(catRes.data) ? catRes.data : [];
      renderSummary(summaryRes.data || computeSummary(state.allProducts), state.allProducts);
    } catch (err) {
      if (!err.isOfflineOrUnbuilt && err.status && err.status < 500) {
        throw err;
      }
      setConnectionMode('demo');
      state.allProducts = readDemoStore();
      state.products = queryDemoProducts(opts);
      state.categories = [...new Set(state.allProducts.map((p) => p.category).filter(Boolean))];
      renderSummary(computeSummary(state.allProducts), state.allProducts);
    }

    renderNavCounts();
    renderCategoryOptions();
    renderCategoryBreakdown();
    renderReorderQueue();
    renderTopSuppliers();
    renderProducts();
    renderTimestamps();
  }

  function renderTimestamps() {
    const today = $('today-label');
    if (today) {
      today.textContent = new Date().toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    }
    const updated = $('last-updated');
    if (updated) {
      updated.textContent = new Date().toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    }
  }

  function renderReorderQueue() {
    const host = $('reorder-list');
    if (!host) return;
    const low = state.allProducts
      .filter((p) => isLowStock(p))
      .sort((a, b) => {
        const gapA = Number(a.reorder_level) - Number(a.stock_quantity);
        const gapB = Number(b.reorder_level) - Number(b.stock_quantity);
        return gapB - gapA;
      });

    const count = $('reorder-count');
    if (count) count.textContent = low.length;

    if (!low.length) {
      host.innerHTML = '<p class="muted small">All products are above the reorder level.</p>';
      return;
    }

    host.innerHTML = low
      .slice(0, 5)
      .map((p) => {
        const gap = Math.max(0, Number(p.reorder_level) - Number(p.stock_quantity));
        const out = Number(p.stock_quantity) === 0;
        return `
          <button type="button" class="queue-item" data-edit-id="${p.id}">
            <span class="queue-top">
              <span class="queue-name">${escapeHtml(p.name)}</span>
              <span class="queue-figure ${out ? 'danger' : 'warn'}">${out ? 'Out' : `+${gap}`}</span>
            </span>
            <span class="queue-sub">${Number(p.stock_quantity)} in stock / reorder at ${Number(p.reorder_level)}</span>
          </button>
        `;
      })
      .join('');
  }

  function renderTopSuppliers() {
    const host = $('supplier-list');
    if (!host) return;
    const totals = new Map();
    state.allProducts.forEach((p) => {
      const name = p.supplier_name || 'No supplier';
      const units = Number(p.stock_quantity) || 0;
      totals.set(name, (totals.get(name) || 0) + units);
    });

    if (!totals.size) {
      host.innerHTML = '<p class="muted small">No supplier data yet.</p>';
      return;
    }

    const entries = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxUnits = entries[0][1] || 1;
    host.innerHTML = entries
      .map(([name, units]) => {
        const pct = Math.round((units / maxUnits) * 100);
        return `
          <div class="queue-item static">
            <span class="queue-top">
              <span class="queue-name">${escapeHtml(name)}</span>
              <span class="queue-figure">${units} u</span>
            </span>
            <span class="breakdown-bar"><span class="breakdown-fill" style="display:block; width: ${pct}%"></span></span>
          </div>
        `;
      })
      .join('');
  }

  function computeSummary(items) {
    return items.reduce(
      (acc, p) => {
        const qty = Number(p.stock_quantity) || 0;
        const price = Number(p.unit_price) || 0;
        acc.total_products += 1;
        acc.total_units += qty;
        acc.stock_value += qty * price;
        if (isLowStock(p)) acc.low_stock_count += 1;
        return acc;
      },
      { total_products: 0, total_units: 0, stock_value: 0, low_stock_count: 0 }
    );
  }

  function renderSummary(summary, allItems) {
    $('summary-products').textContent = summary.total_products ?? 0;
    $('summary-units').textContent = summary.total_units ?? 0;
    $('summary-value').textContent = money(summary.stock_value ?? 0);
    $('summary-low').textContent = summary.low_stock_count ?? 0;

    const expiringCount = allItems.filter((p) => isExpiringSoon(p)).length;
    $('summary-expiring-meta').textContent = `${expiringCount} expiring within 14 days`;
  }

  function renderNavCounts() {
    const lowCount = state.allProducts.filter((p) => isLowStock(p)).length;
    const expiringCount = state.allProducts.filter((p) => isExpiringSoon(p)).length;
    $('nav-count-all').textContent = state.allProducts.length;
    $('nav-count-low').textContent = lowCount;
    $('nav-count-expiring').textContent = expiringCount;

    const setPanelCount = (id, value) => {
      const el = $(id);
      if (el) el.textContent = value;
    };
    setPanelCount('panel-count-all', state.allProducts.length);
    setPanelCount('panel-count-low', lowCount);
    setPanelCount('panel-count-expiring', expiringCount);
  }

  function renderCategoryOptions() {
    const filter = $('filter-category');
    const datalist = $('category-options');
    const current = filter.value;
    const cats = [...new Set(state.categories)].sort((a, b) => a.localeCompare(b));

    filter.innerHTML =
      '<option value="">All categories</option>' +
      cats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    filter.value = cats.includes(current) ? current : '';

    datalist.innerHTML = cats.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');
  }

  function renderCategoryBreakdown() {
    const host = $('category-breakdown');
    if (!state.allProducts.length) {
      host.innerHTML = '<p class="muted small">No category data yet.</p>';
      return;
    }

    const totals = new Map();
    let maxUnits = 0;
    state.allProducts.forEach((p) => {
      const cat = p.category || 'Uncategorized';
      const units = Number(p.stock_quantity) || 0;
      const next = (totals.get(cat) || 0) + units;
      totals.set(cat, next);
      if (next > maxUnits) maxUnits = next;
    });

    const entries = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    host.innerHTML = entries
      .map(([cat, units]) => {
        const pct = maxUnits > 0 ? Math.round((units / maxUnits) * 100) : 0;
        return `
          <div class="breakdown-item">
            <div class="breakdown-row">
              <span class="breakdown-name">${escapeHtml(cat)}</span>
              <span class="muted">${units} u</span>
            </div>
            <div class="breakdown-bar">
              <div class="breakdown-fill" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function getVisibleProducts() {
    if (state.activeView === 'low-stock') {
      return state.products.filter((p) => isLowStock(p));
    }
    if (state.activeView === 'expiring') {
      return state.products.filter((p) => isExpiringSoon(p));
    }
    return state.products;
  }

  function renderExpiryCell(isoDate) {
    if (!isoDate) return '<span class="muted">-</span>';
    const days = daysUntilExpiry(isoDate);
    if (days !== null && days < 0) {
      return `<span class="expiry-expired">${escapeHtml(isoDate)} (Expired)</span>`;
    }
    if (days !== null && days <= 14) {
      return `<span class="expiry-soon">${escapeHtml(isoDate)} (${days}d)</span>`;
    }
    return escapeHtml(isoDate);
  }

  function renderStatusPill(product) {
    const qty = Number(product.stock_quantity);
    if (qty === 0) return '<span class="pill pill-danger">Out of stock</span>';
    if (isLowStock(product)) return '<span class="pill pill-low">Low stock</span>';
    return '<span class="pill pill-ok">In stock</span>';
  }

  function renderProducts() {
    const visible = getVisibleProducts();
    $('results-count').textContent = `Showing ${visible.length} of ${state.allProducts.length} products`;

    if (!visible.length) {
      tbody.innerHTML =
        '<tr><td colspan="10" class="empty">No matching products found. Adjust filters or add a new item.</td></tr>';
      return;
    }

    tbody.innerHTML = visible
      .map((p) => {
        const low = isLowStock(p);
        const supplier = p.supplier_name ? escapeHtml(p.supplier_name) : 'No supplier specified';
        return `
          <tr class="${low ? 'row-low' : ''}" data-id="${p.id}">
            <td><span class="sku-code">${escapeHtml(p.sku)}</span></td>
            <td>
              <div class="product-cell">
                <strong>${escapeHtml(p.name)}</strong>
                <span class="product-supplier">${supplier}</span>
              </div>
            </td>
            <td><span class="category-tag">${escapeHtml(p.category)}</span></td>
            <td>${escapeHtml(p.unit)}</td>
            <td class="num">${money(p.unit_price)}</td>
            <td class="num">${Number(p.stock_quantity)}</td>
            <td class="num">${Number(p.reorder_level)}</td>
            <td>${renderExpiryCell(p.expiry_date)}</td>
            <td>${renderStatusPill(p)}</td>
            <td class="actions-cell">
              <button type="button" class="btn btn-small" data-action="edit" data-id="${p.id}">Edit</button>
              <button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="${p.id}">Delete</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // ---------- Drawer & Form ----------
  function openDrawer() {
    drawer.hidden = false;
    drawerBackdrop.hidden = false;
    $('sku').focus();
  }

  function closeDrawer() {
    drawer.hidden = true;
    drawerBackdrop.hidden = true;
    resetForm();
  }

  function resetForm() {
    form.reset();
    $('product-id').value = '';
    $('reorder_level').value = 5;
    state.editingId = null;
    $('form-title').textContent = 'Add Product';
    $('form-hint').textContent = 'Create a new inventory item. Fields marked * are required.';
    $('save-btn').textContent = 'Add Product';
    $('cancel-edit-btn').hidden = true;
    clearErrors();
  }

  function setFormData(product) {
    $('product-id').value = product.id || '';
    $('sku').value = product.sku || '';
    $('name').value = product.name || '';
    $('category').value = product.category || '';
    $('unit').value = product.unit || '';
    $('unit_price').value = product.unit_price ?? '';
    $('stock_quantity').value = product.stock_quantity ?? '';
    $('reorder_level').value = product.reorder_level ?? 5;
    $('supplier_name').value = product.supplier_name || '';
    $('expiry_date').value = product.expiry_date || '';
  }

  function getFormData() {
    const val = (id) => $(id).value.trim();
    return {
      sku: val('sku'),
      name: val('name'),
      category: val('category'),
      unit: val('unit'),
      unit_price: val('unit_price'),
      stock_quantity: val('stock_quantity'),
      reorder_level: val('reorder_level'),
      supplier_name: val('supplier_name'),
      expiry_date: val('expiry_date')
    };
  }

  function startEdit(id) {
    const product = state.allProducts.find((p) => Number(p.id) === Number(id));
    if (!product) {
      showMessage('Product not found in current list. Please refresh.', 'error');
      return;
    }
    state.editingId = Number(id);
    setFormData(product);
    $('form-title').textContent = `Edit Product #${product.id}`;
    $('form-hint').textContent = 'Update product fields and save changes.';
    $('save-btn').textContent = 'Update Product';
    $('cancel-edit-btn').hidden = false;
    clearErrors();
    openDrawer();
  }

  function validateClient(data) {
    const errors = {};
    if (!data.sku) errors.sku = 'SKU is required.';
    if (!data.name) errors.name = 'Product name is required.';
    if (!data.category) errors.category = 'Category is required.';
    if (!data.unit) errors.unit = 'Unit is required.';

    if (data.unit_price === '' || data.unit_price === null) {
      errors.unit_price = 'Unit price is required.';
    } else if (Number.isNaN(Number(data.unit_price)) || Number(data.unit_price) < 0) {
      errors.unit_price = 'Must be a number >= 0.';
    }

    if (data.stock_quantity === '' || data.stock_quantity === null) {
      errors.stock_quantity = 'Stock quantity is required.';
    } else if (!/^\d+$/.test(String(data.stock_quantity))) {
      errors.stock_quantity = 'Must be a whole number >= 0.';
    }

    if (data.reorder_level === '' || data.reorder_level === null) {
      errors.reorder_level = 'Reorder level is required.';
    } else if (!/^\d+$/.test(String(data.reorder_level))) {
      errors.reorder_level = 'Must be a whole number >= 0.';
    }

    if (data.expiry_date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.expiry_date)) {
        errors.expiry_date = 'Must be a valid date (YYYY-MM-DD).';
      } else {
        const d = new Date(data.expiry_date + 'T00:00:00');
        if (Number.isNaN(d.getTime())) errors.expiry_date = 'Must be a valid date (YYYY-MM-DD).';
      }
    }

    return { ok: Object.keys(errors).length === 0, errors };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearMessage();
    clearErrors();

    const payload = getFormData();
    const check = validateClient(payload);
    if (!check.ok) {
      showErrors(check.errors);
      showMessage('Please fix the highlighted form fields.', 'error');
      return;
    }

    payload.unit_price = Number(payload.unit_price);
    payload.stock_quantity = Number(payload.stock_quantity);
    payload.reorder_level = Number(payload.reorder_level);
    if (!payload.expiry_date) payload.expiry_date = null;

    const isEdit = !!state.editingId;
    $('save-btn').disabled = true;
    try {
      const res = await saveProductData(payload, state.editingId);
      showMessage(res.message || (isEdit ? 'Product updated.' : 'Product created.'), 'success');
      closeDrawer();
      await refreshAll();
    } catch (err) {
      if (err.data && err.data.errors) showErrors(err.data.errors);
      showMessage(err.message || 'Save failed.', 'error');
    } finally {
      $('save-btn').disabled = false;
    }
  }

  async function handleDelete(id) {
    const product = state.allProducts.find((p) => Number(p.id) === Number(id));
    const label = product ? `"${product.name}" (${product.sku})` : `product #${id}`;
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

    clearMessage();
    try {
      const res = await deleteProductData(id);
      showMessage(res.message || 'Product deleted.', 'success');
      if (state.editingId === Number(id)) closeDrawer();
      await refreshAll();
    } catch (err) {
      showMessage(err.message || 'Delete failed.', 'error');
    }
  }

  // ---------- CSV Export ----------
  function exportCsv() {
    const rows = getVisibleProducts();
    const headers = [
      'SKU',
      'Name',
      'Category',
      'Unit',
      'Unit Price',
      'Stock Quantity',
      'Reorder Level',
      'Supplier',
      'Expiry Date'
    ];
    const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...rows.map((p) =>
        [
          p.sku,
          p.name,
          p.category,
          p.unit,
          Number(p.unit_price).toFixed(2),
          p.stock_quantity,
          p.reorder_level,
          p.supplier_name || '',
          p.expiry_date || ''
        ]
          .map(escapeCsv)
          .join(',')
      )
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lynam-inventory.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ---------- Events & Sidebar ----------
  function setActiveView(view) {
    state.activeView = view;
    const titles = {
      all: 'All Inventory',
      'low-stock': 'Low Stock Alerts',
      expiring: 'Expiring Soon (14 Days)',
      'expiring-short': 'Expiring Soon (14 Days)'
    };
    const title = titles[view] || 'All Inventory';
    $('view-title').textContent = title;
    const crumb = $('breadcrumb-view');
    if (crumb) crumb.textContent = title;

    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === view);
    });
    renderProducts();
    closeMobileSidebar();
  }

  function openMobileSidebar() {
    sidebar.classList.add('open');
    sidebarBackdrop.hidden = false;
  }

  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    sidebarBackdrop.hidden = true;
  }

  // ---------- Admin Auth (Client-Side Session) ----------
  function getStoredSession() {
    try {
      const raw = sessionStorage.getItem(AUTH_STORAGE_KEY) || localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.username ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(user, remember) {
    try {
      const payload = JSON.stringify(user);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
      if (remember) localStorage.setItem(AUTH_STORAGE_KEY, payload);
      else sessionStorage.setItem(AUTH_STORAGE_KEY, payload);
    } catch (_) {
      // ignore storage errors
    }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (_) {
      // ignore storage errors
    }
  }

  function clearLoginErrors() {
    if (loginErrorEl) {
      loginErrorEl.textContent = '';
      loginErrorEl.className = 'message error';
    }
    document.querySelectorAll('[data-login-error-for]').forEach((el) => {
      el.textContent = '';
    });
  }

  function showLoginAlert(text, type = 'error') {
    if (!loginErrorEl) return;
    loginErrorEl.textContent = text;
    loginErrorEl.className = `message show ${type}`;
  }

  function showLoginFieldErrors(errors) {
    Object.entries(errors).forEach(([field, msg]) => {
      const el = document.querySelector(`[data-login-error-for="${field}"]`);
      if (el) el.textContent = msg;
    });
  }

  function showLoginView() {
    state.user = null;
    closeDrawer();
    closeMobileSidebar();
    clearMessage();
    if (appShell) appShell.hidden = true;
    if (loginScreen) loginScreen.hidden = false;
    const usernameInput = $('login-username');
    if (usernameInput) usernameInput.focus();
  }

  async function openDashboard(user, justSignedIn = false) {
    state.user = user;
    if (loginScreen) loginScreen.hidden = true;
    if (appShell) appShell.hidden = false;
    clearLoginErrors();
    try {
      await refreshAll();
      if (justSignedIn) {
        showMessage(`Signed in as ${user.displayName || user.username}.`, 'success');
      }
    } catch (err) {
      showMessage(err.message || 'Failed to initialize inventory.', 'error');
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    clearLoginErrors();

    const username = ($('login-username').value || '').trim();
    const password = $('login-password').value || '';
    const remember = !!$('login-remember').checked;

    const errors = {};
    if (!username) errors.username = 'Please enter your admin email or username.';
    if (!password) errors.password = 'Please enter your password.';
    if (Object.keys(errors).length) {
      showLoginFieldErrors(errors);
      showLoginAlert('Please enter both your username and password.');
      return;
    }

    const btn = $('login-btn');
    if (btn) btn.disabled = true;
    try {
      let user = null;
      try {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password })
        });
        user = {
          ...(res.user || {}),
          username: (res.user && res.user.username) || username.toLowerCase(),
          displayName: (res.user && res.user.displayName) || DEMO_ADMIN.displayName,
          signedInAt: new Date().toISOString(),
          source: 'sqlite'
        };
      } catch (err) {
        if (err.status === 400 || err.status === 401) {
          showLoginAlert(err.message || 'Invalid admin credentials.');
          if (err.data && err.data.errors) showLoginFieldErrors(err.data.errors);
          $('login-password').focus();
          return;
        }
        // Fallback to local demo check only when PHP API is offline
        const validUser = DEMO_ADMIN.usernames.includes(username.toLowerCase());
        if (!validUser || password !== DEMO_ADMIN.password) {
          showLoginAlert('Invalid credentials. Demo login: admin@lynamfinefoods.ie / admin123.');
          $('login-password').focus();
          return;
        }
        user = {
          username: username.toLowerCase(),
          displayName: DEMO_ADMIN.displayName,
          signedInAt: new Date().toISOString(),
          source: 'demo'
        };
      }

      saveSession(user, remember);
      if (loginForm) loginForm.reset();
      await openDashboard(user, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function handleLogout() {
    clearSession();
    if (loginForm) loginForm.reset();
    clearLoginErrors();
    const pwdInput = $('login-password');
    const toggleBtn = $('toggle-password-btn');
    if (pwdInput) pwdInput.type = 'password';
    if (toggleBtn) {
      toggleBtn.textContent = 'Show';
      toggleBtn.setAttribute('aria-label', 'Show password');
    }
    showLoginView();
    showLoginAlert('You have been signed out.', 'info');
  }

  function bindEvents() {
    if (loginForm) loginForm.addEventListener('submit', handleLoginSubmit);

    const togglePwdBtn = $('toggle-password-btn');
    if (togglePwdBtn) {
      togglePwdBtn.addEventListener('click', () => {
        const pwd = $('login-password');
        if (!pwd) return;
        const show = pwd.type === 'password';
        pwd.type = show ? 'text' : 'password';
        togglePwdBtn.textContent = show ? 'Hide' : 'Show';
        togglePwdBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    }

    const helpBtn = $('forgot-password-btn');
    if (helpBtn) {
      helpBtn.addEventListener('click', () => {
        clearLoginErrors();
        showLoginAlert('Demo credentials: admin@lynamfinefoods.ie / admin123', 'info');
      });
    }

    const logoutBtn = $('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

    form.addEventListener('submit', handleSubmit);
    $('open-add-btn').addEventListener('click', () => {
      resetForm();
      openDrawer();
    });
    $('close-drawer-btn').addEventListener('click', closeDrawer);
    drawerBackdrop.addEventListener('click', closeDrawer);
    $('reset-btn').addEventListener('click', () => {
      resetForm();
      clearMessage();
    });
    $('cancel-edit-btn').addEventListener('click', closeDrawer);

    $('refresh-btn').addEventListener('click', async () => {
      clearMessage();
      try {
        await refreshAll();
        showMessage('Inventory refreshed.', 'success');
      } catch (err) {
        showMessage(err.message || 'Refresh failed.', 'error');
      }
    });

    $('export-csv-btn').addEventListener('click', exportCsv);
    $('menu-toggle-btn').addEventListener('click', openMobileSidebar);
    sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setActiveView(btn.getAttribute('data-view')));
    });

    const panelExport = $('panel-export-btn');
    if (panelExport) panelExport.addEventListener('click', exportCsv);

    const footerExport = $('footer-export-btn');
    if (footerExport) footerExport.addEventListener('click', exportCsv);

    const footerRefresh = $('footer-refresh-btn');
    if (footerRefresh) {
      footerRefresh.addEventListener('click', async () => {
        clearMessage();
        try {
          await refreshAll();
          showMessage('Inventory refreshed.', 'success');
        } catch (err) {
          showMessage(err.message || 'Refresh failed.', 'error');
        }
      });
    }

    const backToTop = $('back-to-top-btn');
    if (backToTop) {
      backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    }

    const reorderList = $('reorder-list');
    if (reorderList) {
      reorderList.addEventListener('click', (e) => {
        const item = e.target.closest('[data-edit-id]');
        if (item) startEdit(Number(item.getAttribute('data-edit-id')));
      });
    }

    $('clear-filters-btn').addEventListener('click', () => {
      $('search').value = '';
      $('filter-category').value = '';
      $('sort-by').value = 'updated_at';
      $('sort-order').value = 'desc';
      setActiveView('all');
      refreshAll().catch((err) => showMessage(err.message, 'error'));
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-id'));
      const action = btn.getAttribute('data-action');
      if (action === 'edit') startEdit(id);
      if (action === 'delete') handleDelete(id);
    });

    let timer = null;
    $('search').addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        refreshAll().catch((err) => showMessage(err.message, 'error'));
      }, 220);
    });

    ['filter-category', 'sort-by', 'sort-order'].forEach((id) => {
      $(id).addEventListener('change', () => {
        refreshAll().catch((err) => showMessage(err.message, 'error'));
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !drawer.hidden) closeDrawer();
    });
  }

  async function init() {
    bindEvents();
    const existing = getStoredSession();
    if (existing) {
      await openDashboard(existing, false);
    } else {
      showLoginView();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.LynamInventoryApp = { state, refreshAll, apiRequest };
})();
