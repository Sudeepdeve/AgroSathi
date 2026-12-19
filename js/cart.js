/* ============================================================
   AgroSathi Shopping Cart Drawer Module (Demo Only)
   No real payment or live order placement is performed.
   ============================================================ */

(function (global) {
  'use strict';

  const DELIVERY_FEE = 120; // Sample flat delivery estimate in NPR

  function getCart() {
    return global.AgroStorage.getCart();
  }

  function saveCart(cart) {
    global.AgroStorage.saveCart(cart);
    updateBadge();
    renderDrawer();
    document.dispatchEvent(new CustomEvent('agrosathi:cart-updated', { detail: { cart } }));
  }

  function getTotalCount(cart = getCart()) {
    return cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  }

  function getSubtotal(cart = getCart()) {
    return cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
  }

  function updateBadge() {
    const count = getTotalCount();
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = count;
      badge.classList.toggle('empty', count === 0);
    });
  }

  function addItem(product, qty = 1) {
    if (!product || !product.id) return;
    const cart = getCart();
    const existing = cart.find((i) => i.id === product.id);
    const maxQty = Number(product.quantity) || 999;

    if (existing) {
      if (existing.qty + qty > maxQty) {
        global.AgroUI.showToast(`Only ${maxQty} ${product.unit || 'kg'} available in sample stock.`, 'warning');
        return;
      }
      existing.qty += qty;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        nameNe: product.nameNe || '',
        farmer: product.farmer || 'Demo Farmer',
        location: product.location || 'Nepal',
        price: Number(product.price) || 0,
        unit: product.unit || 'kg',
        maxQty,
        image: product.image || 'assets/images/product-vegetables.jpg',
        qty: Math.min(qty, maxQty)
      });
    }
    saveCart(cart);
    global.AgroStorage.addActivity('cart', `Added ${qty} ${product.unit || 'kg'} ${product.name} to demo cart.`);
    global.AgroUI.showToast(`${product.name} added to demo cart!`);
  }

  function updateQty(productId, delta) {
    const cart = getCart();
    const item = cart.find((i) => i.id === productId);
    if (!item) return;
    const next = item.qty + delta;
    if (next <= 0) {
      removeItem(productId);
      return;
    }
    if (next > (item.maxQty || 999)) {
      global.AgroUI.showToast(`Maximum sample stock is ${item.maxQty} ${item.unit}.`, 'warning');
      return;
    }
    item.qty = next;
    saveCart(cart);
  }

  function removeItem(productId) {
    const cart = getCart().filter((i) => i.id !== productId);
    saveCart(cart);
    global.AgroUI.showToast('Item removed from cart.', 'warning');
  }

  function clearCart() {
    saveCart([]);
  }

  function ensureDrawer() {
    let overlay = document.getElementById('cart-drawer-overlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'cart-drawer-overlay';
    overlay.className = 'drawer-overlay';
    overlay.innerHTML = `
      <aside class="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart">
        <div class="drawer-header">
          <h3><i data-lucide="shopping-cart"></i> Demo Cart <span class="badge badge-green" id="drawer-cart-items-count">0 items</span></h3>
          <button type="button" class="icon-btn" data-close-cart aria-label="Close cart"><i data-lucide="x"></i></button>
        </div>
        <div class="drawer-body" id="cart-drawer-body"></div>
        <div class="drawer-footer" id="cart-drawer-footer"></div>
      </aside>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close-cart]')) {
        close();
      }
      const inc = e.target.closest('[data-cart-inc]');
      if (inc) updateQty(inc.dataset.cartInc, 1);
      const dec = e.target.closest('[data-cart-dec]');
      if (dec) updateQty(dec.dataset.cartDec, -1);
      const rem = e.target.closest('[data-cart-remove]');
      if (rem) removeItem(rem.dataset.cartRemove);
      if (e.target.closest('[data-cart-checkout]')) openDemoCheckout();
      if (e.target.closest('[data-cart-clear]')) {
        global.AgroUI.confirmDialog({
          title: 'Clear Demo Cart?',
          message: 'Remove all sample products currently in your shopping cart?',
          confirmText: 'Clear Cart',
          danger: true
        }).then((ok) => { if (ok) clearCart(); });
      }
    });

    return overlay;
  }

  function renderDrawer() {
    const body = document.getElementById('cart-drawer-body');
    const footer = document.getElementById('cart-drawer-footer');
    const countBadge = document.getElementById('drawer-cart-items-count');
    if (!body || !footer) return;

    const b = global.AgroUI.base();
    const esc = global.AgroUI.escapeHtml;
    const fmt = global.AgroUI.formatNPR;
    const cart = getCart();
    const totalCount = getTotalCount(cart);

    if (countBadge) countBadge.textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;

    if (cart.length === 0) {
      body.innerHTML = `
        <div class="empty-state" style="margin:auto 0;">
          <i data-lucide="shopping-basket"></i>
          <h4>Your cart is empty</h4>
          <p style="font-size:0.88rem; margin-bottom:18px;">Explore fresh Nepali sample produce from local farmers.</p>
          <a href="${b}pages/marketplace.html" class="btn btn-primary btn-sm">Browse Marketplace</a>
        </div>
      `;
      footer.innerHTML = `
        <div class="callout callout-info" style="font-size:0.78rem;">
          <i data-lucide="info"></i>
          <span>Demo cart only. No real payments or orders are processed.</span>
        </div>
      `;
      global.AgroUI.refreshIcons();
      return;
    }

    body.innerHTML = cart
      .map((item) => `
        <div class="cart-item">
          <img src="${esc(b + item.image)}" alt="${esc(item.name)}" />
          <div class="cart-item-info">
            <div class="flex-between">
              <h4>${esc(item.name)} <span class="ne-text text-muted" style="font-weight:500; font-size:0.8rem;">${esc(item.nameNe)}</span></h4>
              <button type="button" class="icon-btn danger" style="width:28px;height:28px;" data-cart-remove="${esc(item.id)}" aria-label="Remove item">
                <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
              </button>
            </div>
            <div class="cart-item-meta">${esc(item.farmer)} • ${esc(item.location)}</div>
            <div class="cart-item-bottom">
              <div class="qty-control">
                <button type="button" data-cart-dec="${esc(item.id)}" aria-label="Decrease quantity">−</button>
                <span>${item.qty}</span>
                <button type="button" data-cart-inc="${esc(item.id)}" aria-label="Increase quantity">+</button>
              </div>
              <strong style="color:var(--primary); font-size:0.95rem;">${fmt(item.price * item.qty)}</strong>
            </div>
          </div>
        </div>
      `)
      .join('');

    const subtotal = getSubtotal(cart);
    const total = subtotal + DELIVERY_FEE;

    footer.innerHTML = `
      <div class="cart-summary-row"><span>Subtotal (${totalCount} ${totalCount === 1 ? 'unit' : 'units'})</span><strong>${fmt(subtotal)}</strong></div>
      <div class="cart-summary-row"><span>Estimated Logistics (Demo)</span><span>${fmt(DELIVERY_FEE)}</span></div>
      <div class="cart-summary-row total"><span>Estimated Total</span><span>${fmt(total)}</span></div>
      <button type="button" class="btn btn-primary btn-block mb-1" data-cart-checkout>
        <i data-lucide="check-circle-2"></i> Preview Demo Summary
      </button>
      <button type="button" class="btn btn-ghost btn-sm btn-block" data-cart-clear>
        <i data-lucide="trash-2"></i> Clear Cart
      </button>
      <p style="font-size:0.74rem; color:var(--text-muted); text-align:center; margin-top:10px;">
        Frontend demonstration only — no real payment or order placement.
      </p>
    `;
    global.AgroUI.refreshIcons();
  }

  function openDemoCheckout() {
    const cart = getCart();
    if (!cart.length) return;
    const subtotal = getSubtotal(cart);
    const total = subtotal + DELIVERY_FEE;
    const fmt = global.AgroUI.formatNPR;
    const esc = global.AgroUI.escapeHtml;

    let modal = document.getElementById('demo-checkout-modal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'demo-checkout-modal';
    modal.className = 'modal-overlay open';
    modal.innerHTML = `
      <div class="modal modal-sm" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3><i data-lucide="clipboard-check" style="vertical-align:middle;margin-right:6px;"></i>Demo Order Preview</h3>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close"><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">
          <div class="callout callout-warning mb-2">
            <i data-lucide="info"></i>
            <span><strong>Important:</strong> This is a frontend-only demonstration. No actual order has been placed and no payment has been collected.</span>
          </div>
          <div style="font-size:0.88rem; display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
            ${cart.map((i) => `<div class="flex-between"><span>${esc(i.name)} × ${i.qty} ${esc(i.unit)}</span><strong>${fmt(i.price * i.qty)}</strong></div>`).join('')}
            <hr style="border:none; border-top:1px dashed var(--border-strong); margin:4px 0;">
            <div class="flex-between"><span>Est. Logistics</span><span>${fmt(DELIVERY_FEE)}</span></div>
            <div class="flex-between" style="font-size:1.08rem; color:var(--primary);"><strong>Demo Total</strong><strong>${fmt(total)}</strong></div>
          </div>
          <p class="form-hint">In a production version, this step would connect to a secure backend order API and verified Nepali payment gateways.</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline btn-sm" data-close-modal>Keep Browsing</button>
          <button type="button" class="btn btn-primary btn-sm" data-finish-demo>Done (Reset Demo Cart)</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    global.AgroUI.refreshIcons();

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal]')) {
        modal.remove();
      }
      if (e.target.closest('[data-finish-demo]')) {
        global.AgroStorage.addActivity('cart', `Previewed demo checkout summary (${fmt(total)}).`);
        clearCart();
        modal.remove();
        close();
        global.AgroUI.showToast('Demo summary complete! No real order was placed.');
      }
    });
  }

  function open() {
    const overlay = ensureDrawer();
    renderDrawer();
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    const overlay = document.getElementById('cart-drawer-overlay');
    if (overlay) overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  function init() {
    ensureDrawer();
    updateBadge();
    renderDrawer();
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-cart]')) {
        open();
      }
    });
  }

  global.AgroCart = {
    init,
    open,
    close,
    addItem,
    updateQty,
    removeItem,
    clearCart,
    getCart,
    getTotalCount,
    getSubtotal,
    updateBadge
  };
})(window);
