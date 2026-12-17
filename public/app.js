// public/app.js
// Lynam Fine Foods - Grocery Inventory frontend
// Uses fetch() to call the PHP/SQLite API and updates the DOM (no page reloads).

(() => {
  'use strict';

  // When served from project root (php -S localhost:8000 -t .), index.html is at /public/
  // and API is at /api/index.php/...
  const API_BASE = '../api/index.php';

  const state = {
    products: [],
    editingId: null,
    categories: []
  };

  // ---------- DOM helpers ----------
  const $ = (id) => document.getElementById(id);
  const tbody = $('products-tbody');
  const form = $('product-form');
  const messageEl = $('message');

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
    document.querySelectorAll('[data-error-for]').forEach((el) => { el.textContent = ''; });
  }

  function showErrors(errors) {
    clearErrors();
    if (!errors || typeof errors !== 'object') return;
    Object.entries(errors).forEach(([field, msg]) => {
      const el = document.querySelector(`[data-error-for="${field}"]`);
      if (el) el.textContent = msg;
    });
  }

  function money(value) {
    const n = Number(value || 0);
    return '€' + n.toFixed(2);
  }

  // ---------- API ----------
  async function apiRequest(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });

    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = { error: 'Invalid JSON response from server.', raw: text }; }

    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // ---------- Load / Render ----------
  async function loadSummary() {
    try {
      const res = await apiRequest('/summary');
      const s = res.data || {};
      $('summary-products').textContent = s.total_products ?? 0;
      $('summary-units').textContent = s.total_units ?? 0;
      $('summary-value').textContent = money(s.stock_value ?? 0);
      $('summary-low').textContent = s.low_stock_count ?? 0;
    } catch (err) {
      // Non-fatal for the main table
      console.error('Summary load failed:', err);
    }
  }

  async function loadCategories() {
    try {
      const res = await apiRequest('/categories');
      state.categories = Array.isArray(res.data) ? res.data : [];
      renderCategoryOptions();
    } catch (err) {
      console.error('Categories load failed:', err);
    }
  }

  function renderCategoryOptions() {
    const filter = $('filter-category');
    const datalist = $('category-options');
    const currentFilter = filter.value;

    // Filter dropdown
    const cats = [...new Set(state.categories)].sort((a,b) => a.localeCompare(b));
    filter.innerHTML = '<option value="">All categories</option>' +
      cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    filter.value = cats.includes(currentFilter) ? currentFilter : '';

    // Datalist for form
    datalist.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
  }

  async function loadProducts() {
    const q = $('search').value.trim();
    const category = $('filter-category').value;
    const sort = $('sort-by').value;
    const order = $('sort-order').value;

    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    if (order) params.set('order', order);

    const qs = params.toString();
    const res = await apiRequest('/products' + (qs ? `?${qs}` : ''));
    state.products = Array.isArray(res.data) ? res.data : [];
    renderProducts();
  }

  function renderProducts() {
    if (!state.products.length) {
      tbody.innerHTML = '<tr><td colspan="11" class="empty">No products found. Add one using the form.</td></tr>';
      return;
    }

    tbody.innerHTML = state.products.map((p) => {
      const low = Number(p.stock_quantity) <= Number(p.reorder_level);
      const rowClass = low ? 'row-low' : '';
      const status = low
        ? '<span class="pill pill-low">Low stock</span>'
        : '<span class="pill pill-ok">OK</span>';
      const expiry = p.expiry_date ? escapeHtml(p.expiry_date) : '<span class="muted">-</span>';
      const supplier = p.supplier_name ? escapeHtml(p.supplier_name) : '<span class="muted">-</span>';

      return `
        <tr class="${rowClass}" data-id="${p.id}">
          <td>${escapeHtml(p.sku)}</td>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${escapeHtml(p.category)}</td>
          <td>${escapeHtml(p.unit)}</td>
          <td>${money(p.unit_price)}</td>
          <td>${Number(p.stock_quantity)}</td>
          <td>${Number(p.reorder_level)}</td>
          <td>${supplier}</td>
          <td>${expiry}</td>
          <td>${status}</td>
          <td class="actions-cell">
            <button type="button" class="btn btn-small" data-action="edit" data-id="${p.id}">Edit</button>
            <button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="${p.id}">Delete</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  async function refreshAll() {
    await Promise.all([loadProducts(), loadSummary(), loadCategories()]);
  }

  // ---------- Form ----------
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

  function resetForm() {
    form.reset();
    $('product-id').value = '';
    $('reorder_level').value = 5;
    state.editingId = null;
    $('form-title').textContent = 'Add Product';
    $('form-hint').textContent = 'Create a new inventory item. All fields marked * are required.';
    $('save-btn').textContent = 'Add Product';
    $('cancel-edit-btn').style.display = 'none';
    clearErrors();
  }

  function startEdit(id) {
    const product = state.products.find((p) => Number(p.id) === Number(id));
    if (!product) {
      showMessage('Product not found in current list. Please refresh.', 'error');
      return;
    }
    state.editingId = Number(id);
    setFormData(product);
    $('form-title').textContent = `Edit Product #${product.id}`;
    $('form-hint').textContent = 'Update the selected product. Changes are saved via the API (no page reload).';
    $('save-btn').textContent = 'Update Product';
    $('cancel-edit-btn').style.display = 'inline-block';
    clearErrors();
    showMessage(`Editing "${product.name}" (${product.sku}).`, 'info');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function validateClient(data) {
    const errors = {};
    if (!data.sku) errors.sku = 'SKU is required.';
    if (!data.name) errors.name = 'Product name is required.';
    if (!data.category) errors.category = 'Category is required.';
    if (!data.unit) errors.unit = 'Unit is required.';

    if (data.unit_price === '' || data.unit_price === null) errors.unit_price = 'Unit price is required.';
    else if (isNaN(Number(data.unit_price)) || Number(data.unit_price) < 0) errors.unit_price = 'Must be a number >= 0.';

    if (data.stock_quantity === '' || data.stock_quantity === null) errors.stock_quantity = 'Stock quantity is required.';
    else if (!/^\d+$/.test(String(data.stock_quantity)) || Number(data.stock_quantity) < 0) errors.stock_quantity = 'Must be a whole number >= 0.';

    if (data.reorder_level === '' || data.reorder_level === null) errors.reorder_level = 'Reorder level is required.';
    else if (!/^\d+$/.test(String(data.reorder_level)) || Number(data.reorder_level) < 0) errors.reorder_level = 'Must be a whole number >= 0.';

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
    const clientCheck = validateClient(payload);
    if (!clientCheck.ok) {
      showErrors(clientCheck.errors);
      showMessage('Please fix the highlighted fields.', 'error');
      return;
    }

    // Convert numeric strings for JSON payload
    payload.unit_price = Number(payload.unit_price);
    payload.stock_quantity = Number(payload.stock_quantity);
    payload.reorder_level = Number(payload.reorder_level);
    if (!payload.expiry_date) payload.expiry_date = null;

    const isEdit = !!state.editingId;
    const url = isEdit ? `/products/${state.editingId}` : '/products';
    const method = isEdit ? 'PUT' : 'POST';

    $('save-btn').disabled = true;
    try {
      const res = await apiRequest(url, { method, body: JSON.stringify(payload) });
      showMessage(res.message || (isEdit ? 'Product updated.' : 'Product created.'), 'success');
      resetForm();
      await refreshAll();
    } catch (err) {
      if (err.data && err.data.errors) showErrors(err.data.errors);
      showMessage(err.message || 'Save failed.', 'error');
    } finally {
      $('save-btn').disabled = false;
    }
  }

  async function handleDelete(id) {
    const product = state.products.find((p) => Number(p.id) === Number(id));
    const label = product ? `"${product.name}" (${product.sku})` : `product #${id}`;
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

    clearMessage();
    try {
      const res = await apiRequest(`/products/${id}`, { method: 'DELETE' });
      showMessage(res.message || 'Product deleted.', 'success');
      if (state.editingId === Number(id)) resetForm();
      await refreshAll();
    } catch (err) {
      showMessage(err.message || 'Delete failed.', 'error');
    }
  }

  // ---------- Events ----------
  function bindEvents() {
    form.addEventListener('submit', handleSubmit);

    $('reset-btn').addEventListener('click', () => { resetForm(); clearMessage(); });
    $('cancel-edit-btn').addEventListener('click', () => { resetForm(); showMessage('Edit cancelled.', 'info'); });
    $('refresh-btn').addEventListener('click', async () => {
      clearMessage();
      try { await refreshAll(); showMessage('Inventory refreshed.', 'success'); }
      catch (err) { showMessage(err.message || 'Refresh failed.', 'error'); }
    });

    // Table actions (event delegation)
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-id'));
      const action = btn.getAttribute('data-action');
      if (action === 'edit') startEdit(id);
      if (action === 'delete') handleDelete(id);
    });

    // Filters - debounce search
    let timer = null;
    $('search').addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { loadProducts().catch(err => showMessage(err.message, 'error')); }, 250);
    });
    $('filter-category').addEventListener('change', () => loadProducts().catch(err => showMessage(err.message, 'error')));
    $('sort-by').addEventListener('change', () => loadProducts().catch(err => showMessage(err.message, 'error')));
    $('sort-order').addEventListener('change', () => loadProducts().catch(err => showMessage(err.message, 'error')));
  }

  // ---------- Init ----------
  async function init() {
    bindEvents();
    try {
      await refreshAll();
      clearMessage();
    } catch (err) {
      console.error(err);
      showMessage(
        'Could not load data from the API. Make sure the PHP server is running from the project root: php -S localhost:8000 -t .',
        'error'
      );
      tbody.innerHTML = '<tr><td colspan="11" class="empty">API unavailable. Start the PHP server and refresh.</td></tr>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // Expose for integration/manual debugging
  window.LynamInventoryApp = { state, refreshAll, apiRequest };
})();
