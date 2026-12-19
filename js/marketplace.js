/* ============================================================
   AgroSathi Interactive Marketplace Module
   Search, Category Filter, Sort, Detail Modal, Add to Cart
   ============================================================ */

(function (global) {
  'use strict';

  const CATEGORIES = ['All', 'Fruits', 'Vegetables', 'Grains', 'Fresh Vegetables', 'Seasonal Fruits'];

  let state = {
    search: '',
    category: 'All',
    sort: 'default',
    onlyFarmerListings: false
  };

  function getProducts() {
    return global.AgroStorage.getAllMarketplaceProducts();
  }

  function renderCategoryPills() {
    const wrap = document.getElementById('market-category-pills');
    if (!wrap) return;
    wrap.innerHTML = CATEGORIES.map(
      (cat) => `<button type="button" class="filter-pill ${state.category === cat ? 'active' : ''}" data-market-cat="${cat}">${cat}</button>`
    ).join('');
  }

  function getFilteredProducts() {
    const q = state.search.trim().toLowerCase();
    let list = getProducts().filter((p) => {
      if (state.onlyFarmerListings && !p.isUserListing) return false;
      if (state.category !== 'All' && p.category !== state.category) return false;
      if (q) {
        const hay = `${p.name} ${p.nameNe || ''} ${p.farmer} ${p.location} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (state.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (state.sort === 'qty-desc') list.sort((a, b) => b.quantity - a.quantity);
    else if (state.sort === 'name-asc') list.sort((a, b) => a.name.localeCompare(b.name));

    return list;
  }

  function renderGrid() {
    const grid = document.getElementById('marketplace-grid');
    const countEl = document.getElementById('market-result-count');
    if (!grid) return;

    const b = global.AgroUI.base();
    const esc = global.AgroUI.escapeHtml;
    const fmt = global.AgroUI.formatNPR;
    const list = getFilteredProducts();

    if (countEl) {
      countEl.textContent = `Showing ${list.length} sample ${list.length === 1 ? 'product' : 'products'}`;
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <i data-lucide="search-x"></i>
          <h4>No matching products found</h4>
          <p style="margin-bottom:16px;">Try clearing your search or selecting another category.</p>
          <button type="button" class="btn btn-outline btn-sm" id="market-reset-filters">Reset Filters</button>
        </div>
      `;
      document.getElementById('market-reset-filters')?.addEventListener('click', () => {
        state = { search: '', category: 'All', sort: 'default', onlyFarmerListings: false };
        const s = document.getElementById('market-search');
        const so = document.getElementById('market-sort');
        if (s) s.value = '';
        if (so) so.value = 'default';
        renderCategoryPills();
        renderGrid();
      });
      global.AgroUI.refreshIcons();
      return;
    }

    grid.innerHTML = list
      .map((p) => `
        <article class="product-card">
          <div class="product-media">
            <img src="${esc(b + p.image)}" alt="${esc(p.name)}" loading="lazy" />
            <span class="product-cat-badge">${esc(p.category)}</span>
            <span class="product-stock-badge">${p.isUserListing ? 'Farmer Listing' : 'Sample Stock'}</span>
          </div>
          <div class="product-body">
            <h3 class="product-title">${esc(p.name)}</h3>
            <span class="product-title-ne">${esc(p.nameNe || '')}</span>
            <div class="product-meta">
              <span><i data-lucide="user-check"></i> ${esc(p.farmer)} (Sample)</span>
              <span><i data-lucide="map-pin"></i> ${esc(p.location)}</span>
            </div>
            <div class="product-price-row">
              <div class="product-price">${fmt(p.price)} <small>/ ${esc(p.unit || 'kg')}</small></div>
              <div class="product-qty">${Number(p.quantity)} ${esc(p.unit || 'kg')} avail.</div>
            </div>
            <div class="product-actions">
              <button type="button" class="btn btn-primary btn-sm" data-add-cart="${esc(p.id)}">
                <i data-lucide="shopping-cart"></i> Add to Cart
              </button>
              <button type="button" class="btn btn-outline btn-sm" data-view-product="${esc(p.id)}">
                Details
              </button>
            </div>
          </div>
        </article>
      `)
      .join('');

    global.AgroUI.refreshIcons();
  }

  function openProductModal(productId) {
    const product = getProducts().find((p) => p.id === productId);
    if (!product) return;

    const b = global.AgroUI.base();
    const esc = global.AgroUI.escapeHtml;
    const fmt = global.AgroUI.formatNPR;

    let overlay = document.getElementById('product-detail-modal');
    if (overlay) overlay.remove();

    let modalQty = 1;
    overlay = document.createElement('div');
    overlay.id = 'product-detail-modal';
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal modal-lg" role="dialog" aria-modal="true">
        <div class="modal-header">
          <div>
            <h3>${esc(product.name)} <span class="ne-text text-muted" style="font-size:0.95rem; font-weight:500;">(${esc(product.nameNe || '')})</span></h3>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close"><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">
          <div class="detail-grid">
            <div class="detail-img">
              <img src="${esc(b + product.image)}" alt="${esc(product.name)}" />
            </div>
            <div>
              <div class="flex flex-wrap gap-1 mb-2">
                <span class="badge badge-green">${esc(product.category)}</span>
                <span class="badge badge-lime">${product.isUserListing ? 'Farmer Demo Listing' : 'Sample Catalog'}</span>
                ${product.organic ? '<span class="badge badge-dark">Fresh Harvest</span>' : ''}
              </div>
              <div style="font-family:var(--font-display); font-size:2rem; font-weight:800; color:var(--primary); margin-bottom:10px;">
                ${fmt(product.price)} <small style="font-size:0.9rem; font-weight:600; color:var(--text-muted);">per ${esc(product.unit || 'kg')}</small>
              </div>
              <p style="font-size:0.94rem; color:var(--text-secondary); margin-bottom:18px; line-height:1.65;">
                ${esc(product.description)}
              </p>
              <div style="background:var(--bg); border:1px solid var(--border); border-radius:var(--radius-md); padding:14px; display:flex; flex-direction:column; gap:8px; font-size:0.88rem; margin-bottom:18px;">
                <div class="flex-between"><span class="text-muted">Sample Farmer:</span><strong>${esc(product.farmer)}</strong></div>
                <div class="flex-between"><span class="text-muted">Origin Location:</span><strong>${esc(product.location)}</strong></div>
                <div class="flex-between"><span class="text-muted">Available Stock:</span><strong>${Number(product.quantity)} ${esc(product.unit || 'kg')}</strong></div>
              </div>
              <div class="flex gap-2" style="align-items:center; flex-wrap:wrap;">
                <div class="qty-control" style="height:42px;">
                  <button type="button" id="modal-qty-dec" style="width:38px;height:42px;">−</button>
                  <span id="modal-qty-val" style="min-width:36px;">1</span>
                  <button type="button" id="modal-qty-inc" style="width:38px;height:42px;">+</button>
                </div>
                <button type="button" class="btn btn-primary" style="flex:1;" id="modal-add-to-cart">
                  <i data-lucide="shopping-cart"></i> Add to Demo Cart
                </button>
              </div>
              <p class="form-hint mt-2">Frontend demonstration only — no real transaction or delivery is scheduled.</p>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    global.AgroUI.refreshIcons();

    const qtyVal = overlay.querySelector('#modal-qty-val');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close-modal]')) {
        overlay.remove();
      }
      if (e.target.closest('#modal-qty-inc')) {
        if (modalQty < product.quantity) modalQty++;
        qtyVal.textContent = modalQty;
      }
      if (e.target.closest('#modal-qty-dec')) {
        if (modalQty > 1) modalQty--;
        qtyVal.textContent = modalQty;
      }
      if (e.target.closest('#modal-add-to-cart')) {
        global.AgroCart.addItem(product, modalQty);
        overlay.remove();
      }
    });
  }

  function init() {
    if (!document.getElementById('marketplace-grid')) return;

    // Support URL category param (?category=Fruits)
    const params = new URLSearchParams(window.location.search);
    const paramCat = params.get('category');
    if (paramCat && CATEGORIES.includes(paramCat)) {
      state.category = paramCat;
    }

    renderCategoryPills();
    renderGrid();

    document.getElementById('market-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderGrid();
    });

    document.getElementById('market-sort')?.addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderGrid();
    });

    document.getElementById('market-category-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-market-cat]');
      if (!btn) return;
      state.category = btn.dataset.marketCat;
      renderCategoryPills();
      renderGrid();
    });

    document.getElementById('marketplace-grid').addEventListener('click', (e) => {
      const addBtn = e.target.closest('[data-add-cart]');
      if (addBtn) {
        const product = getProducts().find((p) => p.id === addBtn.dataset.addCart);
        if (product) global.AgroCart.addItem(product, 1);
        return;
      }
      const viewBtn = e.target.closest('[data-view-product]');
      if (viewBtn) {
        openProductModal(viewBtn.dataset.viewProduct);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
