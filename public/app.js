'use strict';

/**
 * Local Inventory Management System — Phase 1 Static Prototype
 *
 * Mirrors the current SQL schema in sql/01_schema.sql:
 *   - supplier(supplier_id, name, phone, address)
 *   - product(product_id, name, unit_price, stock_qty, supplier_id)
 *
 * Phase 2 note: Replace loadState() / saveState() and mutation helpers
 * with fetch() calls to your backend / database API endpoints.
 */

const STORAGE_KEY = 'lims_phase1_data_v1';

const SEED_DATA = {
  suppliers: [
    { supplier_id: 1, name: 'Himalayan Traders', phone: '9841000101', address: 'New Road, Kathmandu' },
    { supplier_id: 2, name: 'Everest Wholesale', phone: '9851000202', address: 'Lakeside, Pokhara' },
    { supplier_id: 3, name: 'Valley Supplies', phone: '9801000303', address: 'Patan Industrial Estate, Lalitpur' },
  ],
  products: [
    { product_id: 101, name: 'USB-C Mechanical Keyboard', unit_price: 45.00, stock_qty: 18, supplier_id: 1 },
    { product_id: 102, name: 'Wireless Optical Mouse', unit_price: 16.50, stock_qty: 42, supplier_id: 1 },
    { product_id: 103, name: 'A4 Copy Paper (500 Sheets)', unit_price: 5.25, stock_qty: 4, supplier_id: 3 },
    { product_id: 104, name: '27-inch IPS Monitor', unit_price: 210.00, stock_qty: 7, supplier_id: 2 },
    { product_id: 105, name: 'Thermal Receipt Roll Pack', unit_price: 12.00, stock_qty: 0, supplier_id: 3 },
  ],
};

// State
let state = loadState();
let pendingConfirmAction = null;

// DOM References
const liveStatus = document.getElementById('live-status');
const statProducts = document.getElementById('stat-products');
const statUnits = document.getElementById('stat-units');
const statValue = document.getElementById('stat-value');
const statSuppliers = document.getElementById('stat-suppliers');
const countProducts = document.getElementById('count-products');
const countSuppliers = document.getElementById('count-suppliers');

const productsTable = document.getElementById('products-table');
const productsTbody = document.getElementById('products-tbody');
const productsEmpty = document.getElementById('products-empty');
const productSearchInput = document.getElementById('product-search');
const productSupplierFilter = document.getElementById('product-supplier-filter');

const suppliersTable = document.getElementById('suppliers-table');
const suppliersTbody = document.getElementById('suppliers-tbody');
const suppliersEmpty = document.getElementById('suppliers-empty');
const supplierSearchInput = document.getElementById('supplier-search');

const productDialog = document.getElementById('product-dialog');
const productForm = document.getElementById('product-form');
const productDialogTitle = document.getElementById('product-dialog-title');
const productModeInput = document.getElementById('product-mode');
const prodIdInput = document.getElementById('prod-id');
const prodNameInput = document.getElementById('prod-name');
const prodPriceInput = document.getElementById('prod-price');
const prodStockInput = document.getElementById('prod-stock');
const prodSupplierSelect = document.getElementById('prod-supplier');
const productFormError = document.getElementById('product-form-error');

const supplierDialog = document.getElementById('supplier-dialog');
const supplierForm = document.getElementById('supplier-form');
const supplierDialogTitle = document.getElementById('supplier-dialog-title');
const supplierModeInput = document.getElementById('supplier-mode');
const suppIdInput = document.getElementById('supp-id');
const suppNameInput = document.getElementById('supp-name');
const suppPhoneInput = document.getElementById('supp-phone');
const suppAddressInput = document.getElementById('supp-address');
const supplierFormError = document.getElementById('supplier-form-error');

const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-dialog-title');
const confirmMessage = document.getElementById('confirm-dialog-message');
const confirmCancelBtn = document.getElementById('confirm-cancel-btn');
const confirmOkBtn = document.getElementById('confirm-ok-btn');

const currencyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

// Persistence
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.suppliers) && Array.isArray(parsed.products)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data if storage is unavailable or corrupted
  }
  return structuredClone(SEED_DATA);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in static mode
  }
}

function announce(message) {
  liveStatus.textContent = '';
  requestAnimationFrame(() => {
    liveStatus.textContent = message;
  });
}

// Rendering
function getSupplierMap() {
  return new Map(state.suppliers.map((s) => [s.supplier_id, s]));
}

function renderStats() {
  const totalProducts = state.products.length;
  const totalUnits = state.products.reduce((sum, p) => sum + Number(p.stock_qty), 0);
  const totalValue = state.products.reduce((sum, p) => sum + Number(p.unit_price) * Number(p.stock_qty), 0);

  statProducts.textContent = String(totalProducts);
  statUnits.textContent = String(totalUnits);
  statValue.textContent = currencyFmt.format(totalValue);
  statSuppliers.textContent = String(state.suppliers.length);

  countProducts.textContent = String(totalProducts);
  countSuppliers.textContent = String(state.suppliers.length);
}

function renderSupplierOptions() {
  const currentFilter = productSupplierFilter.value;
  const currentFormVal = prodSupplierSelect.value;

  const sortedSuppliers = [...state.suppliers].sort((a, b) => a.supplier_id - b.supplier_id);

  productSupplierFilter.replaceChildren(new Option('All suppliers', ''));
  prodSupplierSelect.replaceChildren(new Option('Select a supplier…', ''));

  for (const s of sortedSuppliers) {
    const label = `${s.name} (#${s.supplier_id})`;
    productSupplierFilter.append(new Option(label, String(s.supplier_id)));
    prodSupplierSelect.append(new Option(label, String(s.supplier_id)));
  }

  if ([...productSupplierFilter.options].some((o) => o.value === currentFilter)) {
    productSupplierFilter.value = currentFilter;
  }
  if ([...prodSupplierSelect.options].some((o) => o.value === currentFormVal)) {
    prodSupplierSelect.value = currentFormVal;
  }
}

function renderProducts() {
  const query = productSearchInput.value.trim().toLowerCase();
  const supplierFilter = productSupplierFilter.value;
  const supplierMap = getSupplierMap();

  const filtered = state.products.filter((p) => {
    const matchesSupplier = !supplierFilter || String(p.supplier_id) === supplierFilter;
    if (!matchesSupplier) return false;
    if (!query) return true;
    const suppName = supplierMap.get(p.supplier_id)?.name.toLowerCase() ?? '';
    return (
      String(p.product_id).includes(query) ||
      p.name.toLowerCase().includes(query) ||
      suppName.includes(query)
    );
  });

  const rows = filtered.map((product) => {
    const tr = document.createElement('tr');
    tr.dataset.id = String(product.product_id);

    const thId = document.createElement('th');
    thId.scope = 'row';
    thId.dataset.value = String(product.product_id);
    thId.textContent = `#${product.product_id}`;

    const tdName = document.createElement('td');
    tdName.dataset.label = 'Product Name';
    tdName.textContent = product.name;

    const tdPrice = document.createElement('td');
    tdPrice.className = 'num-cell';
    tdPrice.dataset.label = 'Unit Price';
    tdPrice.dataset.value = String(product.unit_price);
    tdPrice.textContent = currencyFmt.format(product.unit_price);

    const tdStock = document.createElement('td');
    tdStock.className = 'num-cell';
    tdStock.dataset.label = 'Stock Qty';
    tdStock.dataset.value = String(product.stock_qty);
    const stockBadge = document.createElement('span');
    stockBadge.className = 'stock-badge';
    if (product.stock_qty === 0) stockBadge.classList.add('stock-badge--zero');
    else if (product.stock_qty <= 5) stockBadge.classList.add('stock-badge--low');
    stockBadge.textContent = String(product.stock_qty);
    tdStock.append(stockBadge);

    const tdSupplier = document.createElement('td');
    tdSupplier.dataset.label = 'Supplier (FK)';
    const supp = supplierMap.get(product.supplier_id);
    const suppLabel = supp ? `${supp.name} (#${supp.supplier_id})` : `Supplier #${product.supplier_id}`;
    tdSupplier.dataset.value = suppLabel;
    const fkBadge = document.createElement('span');
    fkBadge.className = 'fk-badge';
    fkBadge.textContent = suppLabel;
    tdSupplier.append(fkBadge);

    const tdActions = document.createElement('td');
    tdActions.dataset.label = 'Actions';
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-ghost btn-sm';
    editBtn.textContent = 'Edit';
    editBtn.dataset.action = 'edit-product';
    editBtn.dataset.id = String(product.product_id);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-sm';
    delBtn.textContent = 'Delete';
    delBtn.dataset.action = 'delete-product';
    delBtn.dataset.id = String(product.product_id);

    actionsWrap.append(editBtn, delBtn);
    tdActions.append(actionsWrap);

    tr.append(thId, tdName, tdPrice, tdStock, tdSupplier, tdActions);
    return tr;
  });

  productsTbody.replaceChildren(...rows);
  productsEmpty.hidden = rows.length > 0;
  applyCurrentSort(productsTable);
}

function renderSuppliers() {
  const query = supplierSearchInput.value.trim().toLowerCase();
  const productCounts = new Map();
  for (const p of state.products) {
    productCounts.set(p.supplier_id, (productCounts.get(p.supplier_id) ?? 0) + 1);
  }

  const filtered = state.suppliers.filter((s) => {
    if (!query) return true;
    return (
      String(s.supplier_id).includes(query) ||
      s.name.toLowerCase().includes(query) ||
      s.phone.toLowerCase().includes(query) ||
      (s.address ?? '').toLowerCase().includes(query)
    );
  });

  const rows = filtered.map((supplier) => {
    const tr = document.createElement('tr');
    tr.dataset.id = String(supplier.supplier_id);

    const thId = document.createElement('th');
    thId.scope = 'row';
    thId.dataset.value = String(supplier.supplier_id);
    thId.textContent = `#${supplier.supplier_id}`;

    const tdName = document.createElement('td');
    tdName.dataset.label = 'Supplier Name';
    tdName.textContent = supplier.name;

    const tdPhone = document.createElement('td');
    tdPhone.dataset.label = 'Phone';
    tdPhone.textContent = supplier.phone;

    const tdAddress = document.createElement('td');
    tdAddress.dataset.label = 'Address';
    tdAddress.textContent = supplier.address || '—';

    const count = productCounts.get(supplier.supplier_id) ?? 0;
    const tdCount = document.createElement('td');
    tdCount.className = 'num-cell';
    tdCount.dataset.label = 'Products';
    tdCount.dataset.value = String(count);
    tdCount.textContent = String(count);

    const tdActions = document.createElement('td');
    tdActions.dataset.label = 'Actions';
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-ghost btn-sm';
    editBtn.textContent = 'Edit';
    editBtn.dataset.action = 'edit-supplier';
    editBtn.dataset.id = String(supplier.supplier_id);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-sm';
    delBtn.textContent = 'Delete';
    delBtn.dataset.action = 'delete-supplier';
    delBtn.dataset.id = String(supplier.supplier_id);

    actionsWrap.append(editBtn, delBtn);
    tdActions.append(actionsWrap);

    tr.append(thId, tdName, tdPhone, tdAddress, tdCount, tdActions);
    return tr;
  });

  suppliersTbody.replaceChildren(...rows);
  suppliersEmpty.hidden = rows.length > 0;
  applyCurrentSort(suppliersTable);
}

function renderAll() {
  renderStats();
  renderSupplierOptions();
  renderProducts();
  renderSuppliers();
}

// Sortable Tables (Invoker commands + fallback for older browsers)
function sortRows(rows, index, type, direction) {
  const factor = direction === 'ascending' ? 1 : -1;
  const value = (row) => row.cells[index].dataset.value ?? row.cells[index].textContent.trim();
  return rows.sort((a, b) =>
    factor * (type === 'number' ? Number(value(a)) - Number(value(b)) : collator.compare(value(a), value(b)))
  );
}

function reorderRows(tbody, orderedRows) {
  const move = typeof tbody.moveBefore === 'function'
    ? (row) => tbody.moveBefore(row, null)
    : (row) => tbody.append(row);
  for (const row of orderedRows) move(row);
}

function applyCurrentSort(table) {
  const activeTh = table.tHead.querySelector('th[aria-sort]');
  if (!activeTh) return;
  const tbody = table.tBodies[0];
  const direction = activeTh.getAttribute('aria-sort');
  const rows = sortRows([...tbody.rows], activeTh.cellIndex, activeTh.dataset.type, direction);
  reorderRows(tbody, rows);
}

function sortTableByButton(table, button) {
  const th = button.closest('th');
  const tbody = table.tBodies[0];
  const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';

  for (const header of table.tHead.rows[0].cells) header.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', direction);

  const rows = sortRows([...tbody.rows], th.cellIndex, th.dataset.type, direction);
  if (typeof table.startViewTransition === 'function') {
    table.startViewTransition(() => reorderRows(tbody, rows));
  } else {
    reorderRows(tbody, rows);
  }
  announce(`Sorted by ${button.textContent.trim()}, ${direction}, ${rows.length} rows`);
}

for (const table of [productsTable, suppliersTable]) {
  table.addEventListener('command', (event) => {
    if (event.command === '--sort') sortTableByButton(table, event.source);
  });

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    for (const btn of table.tHead.querySelectorAll('button[command="--sort"]')) {
      btn.addEventListener('click', () => sortTableByButton(table, btn));
    }
  }
}

// Tabs
const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = [...document.querySelectorAll('[role="tabpanel"]')];

function activateTab(selectedTab, focusTab = false) {
  for (const tab of tabs) {
    const isSelected = tab === selectedTab;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
  }
  for (const panel of panels) {
    panel.hidden = panel.id !== selectedTab.dataset.panel;
  }
  if (focusTab) selectedTab.focus();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', (event) => {
    const idx = tabs.indexOf(tab);
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = tabs.length - 1;

    if (nextIdx >= 0) {
      event.preventDefault();
      activateTab(tabs[nextIdx], true);
    }
  });
}

// Dialog Fallbacks (for browsers without Invoker Commands or dialog closedby)
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('button[command]');
    if (!btn) return;
    const target = document.getElementById(btn.getAttribute('commandfor'));
    if (!target) return;
    if (btn.getAttribute('command') === 'show-modal') target.showModal();
    else if (btn.getAttribute('command') === 'close') target.close();
  });
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// Form Accessibility Sync (:user-invalid <-> aria-invalid + aria-describedby)
const linkError = (el, shown) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
};

const syncFieldAria = (el) => {
  if (!el.matches?.('input, select, textarea')) return;
  const invalid = el.matches(':user-invalid') || el.classList.contains('user-invalid-fallback');
  el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
  linkError(el, invalid);
};

function resetFormValidation(form) {
  for (const el of form.elements) {
    if (!el.matches?.('input, select, textarea')) continue;
    el.classList.remove('user-invalid-fallback');
    el.setAttribute('aria-invalid', 'false');
    linkError(el, false);
  }
}

document.addEventListener('blur', (e) => syncFieldAria(e.target), true);
document.addEventListener('input', (e) => {
  if (e.target.hasAttribute('aria-invalid')) {
    if (e.target.validity.valid) e.target.classList.remove('user-invalid-fallback');
    syncFieldAria(e.target);
  }
});
document.addEventListener('change', (e) => syncFieldAria(e.target), true);

// Product Modal Openers
function openCreateProductModal() {
  productForm.reset();
  resetFormValidation(productForm);
  productFormError.hidden = true;
  productModeInput.value = 'create';
  productDialogTitle.textContent = 'Add Product';
  const nextId = state.products.reduce((max, p) => Math.max(max, p.product_id), 100) + 1;
  prodIdInput.value = String(nextId);
  prodIdInput.readOnly = false;
  prodStockInput.value = '0';
}

function openEditProductModal(productId) {
  const product = state.products.find((p) => p.product_id === productId);
  if (!product) return;
  productForm.reset();
  resetFormValidation(productForm);
  productFormError.hidden = true;
  productModeInput.value = 'edit';
  productDialogTitle.textContent = `Edit Product #${product.product_id}`;
  prodIdInput.value = String(product.product_id);
  prodIdInput.readOnly = true;
  prodNameInput.value = product.name;
  prodPriceInput.value = String(product.unit_price);
  prodStockInput.value = String(product.stock_qty);
  prodSupplierSelect.value = String(product.supplier_id);
  productDialog.showModal();
}

document.getElementById('add-product-btn').addEventListener('click', openCreateProductModal);

productForm.addEventListener('submit', (event) => {
  event.preventDefault();
  productFormError.hidden = true;

  if (!productForm.checkValidity()) {
    for (const el of productForm.elements) {
      if (el.matches?.('input, select, textarea') && !el.validity.valid) {
        el.classList.add('user-invalid-fallback');
        syncFieldAria(el);
      }
    }
    productForm.querySelector(':invalid')?.focus();
    return;
  }

  const mode = productModeInput.value;
  const productId = Number(prodIdInput.value);
  const name = prodNameInput.value.trim();
  const unitPrice = Number(Number(prodPriceInput.value).toFixed(2));
  const stockQty = Number.parseInt(prodStockInput.value, 10);
  const supplierId = Number(prodSupplierSelect.value);

  if (mode === 'create' && state.products.some((p) => p.product_id === productId)) {
    productFormError.textContent = `Constraint error: Product ID #${productId} already exists (PRIMARY KEY).`;
    productFormError.hidden = false;
    prodIdInput.focus();
    return;
  }

  if (mode === 'create') {
    state.products.push({ product_id: productId, name, unit_price: unitPrice, stock_qty: stockQty, supplier_id: supplierId });
    announce(`Added product ${name}.`);
  } else {
    const idx = state.products.findIndex((p) => p.product_id === productId);
    if (idx !== -1) {
      state.products[idx] = { product_id: productId, name, unit_price: unitPrice, stock_qty: stockQty, supplier_id: supplierId };
      announce(`Updated product ${name}.`);
    }
  }

  saveState();
  renderAll();
  productDialog.close();
});

// Supplier Modal Openers
function openCreateSupplierModal() {
  supplierForm.reset();
  resetFormValidation(supplierForm);
  supplierFormError.hidden = true;
  supplierModeInput.value = 'create';
  supplierDialogTitle.textContent = 'Add Supplier';
  const nextId = state.suppliers.reduce((max, s) => Math.max(max, s.supplier_id), 0) + 1;
  suppIdInput.value = String(nextId);
  suppIdInput.readOnly = false;
}

function openEditSupplierModal(supplierId) {
  const supplier = state.suppliers.find((s) => s.supplier_id === supplierId);
  if (!supplier) return;
  supplierForm.reset();
  resetFormValidation(supplierForm);
  supplierFormError.hidden = true;
  supplierModeInput.value = 'edit';
  supplierDialogTitle.textContent = `Edit Supplier #${supplier.supplier_id}`;
  suppIdInput.value = String(supplier.supplier_id);
  suppIdInput.readOnly = true;
  suppNameInput.value = supplier.name;
  suppPhoneInput.value = supplier.phone;
  suppAddressInput.value = supplier.address ?? '';
  supplierDialog.showModal();
}

document.getElementById('add-supplier-btn').addEventListener('click', openCreateSupplierModal);

supplierForm.addEventListener('submit', (event) => {
  event.preventDefault();
  supplierFormError.hidden = true;

  if (!supplierForm.checkValidity()) {
    for (const el of supplierForm.elements) {
      if (el.matches?.('input, select, textarea') && !el.validity.valid) {
        el.classList.add('user-invalid-fallback');
        syncFieldAria(el);
      }
    }
    supplierForm.querySelector(':invalid')?.focus();
    return;
  }

  const mode = supplierModeInput.value;
  const supplierId = Number(suppIdInput.value);
  const name = suppNameInput.value.trim();
  const phone = suppPhoneInput.value.trim();
  const address = suppAddressInput.value.trim();

  if (mode === 'create' && state.suppliers.some((s) => s.supplier_id === supplierId)) {
    supplierFormError.textContent = `Constraint error: Supplier ID #${supplierId} already exists (PRIMARY KEY).`;
    supplierFormError.hidden = false;
    suppIdInput.focus();
    return;
  }

  if (state.suppliers.some((s) => s.phone === phone && s.supplier_id !== supplierId)) {
    supplierFormError.textContent = `Constraint error: Phone "${phone}" is already assigned to another supplier (UNIQUE).`;
    supplierFormError.hidden = false;
    suppPhoneInput.focus();
    return;
  }

  if (mode === 'create') {
    state.suppliers.push({ supplier_id: supplierId, name, phone, address });
    announce(`Added supplier ${name}.`);
  } else {
    const idx = state.suppliers.findIndex((s) => s.supplier_id === supplierId);
    if (idx !== -1) {
      state.suppliers[idx] = { supplier_id: supplierId, name, phone, address };
      announce(`Updated supplier ${name}.`);
    }
  }

  saveState();
  renderAll();
  supplierDialog.close();
});

// Table Row Actions (Edit / Delete)
function openConfirmDialog({ title, message, okLabel = 'Delete', cancelLabel = 'Cancel', showOk = true, onConfirm }) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmCancelBtn.textContent = cancelLabel;
  confirmOkBtn.textContent = okLabel;
  confirmOkBtn.hidden = !showOk;
  pendingConfirmAction = onConfirm ?? null;
  confirmDialog.showModal();
}

confirmDialog.addEventListener('close', () => {
  const result = confirmDialog.returnValue;
  confirmDialog.returnValue = '';
  if (result === 'confirm' && typeof pendingConfirmAction === 'function') {
    pendingConfirmAction();
  }
  pendingConfirmAction = null;
});

productsTbody.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-action]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  if (btn.dataset.action === 'edit-product') {
    openEditProductModal(id);
  } else if (btn.dataset.action === 'delete-product') {
    const product = state.products.find((p) => p.product_id === id);
    if (!product) return;
    openConfirmDialog({
      title: 'Delete Product',
      message: `Delete "${product.name}" (#${product.product_id}) from the product table?`,
      onConfirm: () => {
        state.products = state.products.filter((p) => p.product_id !== id);
        saveState();
        renderAll();
        announce(`Deleted product ${product.name}.`);
      },
    });
  }
});

suppliersTbody.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-action]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  if (btn.dataset.action === 'edit-supplier') {
    openEditSupplierModal(id);
  } else if (btn.dataset.action === 'delete-supplier') {
    const supplier = state.suppliers.find((s) => s.supplier_id === id);
    if (!supplier) return;
    const linkedCount = state.products.filter((p) => p.supplier_id === id).length;
    if (linkedCount > 0) {
      openConfirmDialog({
        title: 'Foreign Key Constraint',
        message: `Cannot delete "${supplier.name}" (#${id}) because ${linkedCount} product(s) still reference this supplier_id.`,
        cancelLabel: 'Close',
        showOk: false,
      });
      return;
    }
    openConfirmDialog({
      title: 'Delete Supplier',
      message: `Delete "${supplier.name}" (#${supplier.supplier_id}) from the supplier table?`,
      onConfirm: () => {
        state.suppliers = state.suppliers.filter((s) => s.supplier_id !== id);
        saveState();
        renderAll();
        announce(`Deleted supplier ${supplier.name}.`);
      },
    });
  }
});

// Filters & Reset
document.getElementById('product-filter-form').addEventListener('submit', (e) => e.preventDefault());
document.getElementById('supplier-filter-form').addEventListener('submit', (e) => e.preventDefault());
productSearchInput.addEventListener('input', renderProducts);
productSupplierFilter.addEventListener('change', renderProducts);
supplierSearchInput.addEventListener('input', renderSuppliers);

document.getElementById('reset-data-btn').addEventListener('click', () => {
  openConfirmDialog({
    title: 'Reset Sample Data',
    message: 'Restore the initial sample supplier and product records in localStorage?',
    okLabel: 'Reset Data',
    onConfirm: () => {
      state = structuredClone(SEED_DATA);
      saveState();
      renderAll();
      announce('Sample data restored.');
    },
  });
});

// Initial render
renderAll();
