/**
 * AgroSathi Shared UI Helpers
 * Safe HTML escaping, toast notifications, confirm modal, loading/empty/error states,
 * responsive nav toggle, and consistent header/footer hydration.
 */

(function (global) {
  'use strict';

  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNPR(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return 'NPR 0.00';
    return `NPR ${num.toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(String(dateStr).replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return esc(dateStr);
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatShortDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(String(dateStr).replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return esc(dateStr);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function ensureToastContainer() {
    let el = document.getElementById('toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast-container';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(message, type = 'info', durationMs = 4200) {
    const container = ensureToastContainer();
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const text = document.createElement('span');
    text.textContent = message;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-ghost btn-sm';
    closeBtn.style.cssText = 'color:#fff;padding:2px 6px;font-size:1rem;';
    closeBtn.setAttribute('aria-label', 'Dismiss message');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => el.remove());
    el.append(text, closeBtn);
    container.appendChild(el);

    if (durationMs > 0) {
      setTimeout(() => el.remove(), durationMs);
    }
  }

  function setButtonLoading(btn, loading, loadingText = 'Processing...') {
    if (!btn) return;
    if (loading) {
      if (!btn.dataset.originalText) {
        btn.dataset.originalText = btn.textContent;
      }
      btn.disabled = true;
      btn.textContent = loadingText;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalText) {
        btn.textContent = btn.dataset.originalText;
        delete btn.dataset.originalText;
      }
    }
  }

  function renderLoading(container, message = 'Loading data...') {
    if (!container) return;
    container.innerHTML = `<div class="state-box"><div class="spinner" aria-hidden="true"></div><h3>${esc(message)}</h3></div>`;
  }

  function renderEmpty(container, title, subtitle = '') {
    if (!container) return;
    container.innerHTML = `<div class="state-box"><h3>${esc(title)}</h3>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>`;
  }

  function renderError(container, message, retryFn = null) {
    if (!container) return;
    container.innerHTML = `<div class="state-box"><h3 style="color:var(--danger);">Could not load data</h3><p>${esc(message)}</p>${retryFn ? '<button type="button" class="btn btn-secondary btn-sm mt-2" data-retry>Try Again</button>' : ''}</div>`;
    if (retryFn) {
      container.querySelector('[data-retry]')?.addEventListener('click', retryFn);
    }
  }

  function statusBadge(status) {
    const s = String(status || '').toLowerCase();
    const map = {
      in_stock: 'badge-green',
      available: 'badge-green',
      active: 'badge-green',
      delivered: 'badge-green',
      completed: 'badge-green',
      published: 'badge-green',
      low_stock: 'badge-gold',
      pending: 'badge-gold',
      maintenance: 'badge-gold',
      draft: 'badge-gold',
      confirmed: 'badge-blue',
      processing: 'badge-blue',
      shipped: 'badge-blue',
      out_of_stock: 'badge-red',
      cancelled: 'badge-red',
      suspended: 'badge-red',
      offline: 'badge-red',
      failed: 'badge-red',
      sold: 'badge-gray',
      inactive: 'badge-gray',
      archived: 'badge-gray',
    };
    const cls = map[s] || 'badge-gray';
    return `<span class="badge ${cls}">${esc(s.replace(/_/g, ' ').toUpperCase())}</span>`;
  }

  function confirmDialog({ title = 'Confirm Action', message = 'Are you sure?', confirmText = 'Confirm', danger = false } = {}) {
    return new Promise((resolve) => {
      const dlg = document.createElement('dialog');
      dlg.className = 'modal';
      dlg.innerHTML = `
        <div class="modal-head">
          <h2>${esc(title)}</h2>
          <button type="button" class="btn btn-ghost btn-sm" data-cancel aria-label="Close">×</button>
        </div>
        <div class="modal-body"><p style="margin:0;">${esc(message)}</p></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" data-cancel>Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${esc(confirmText)}</button>
        </div>
      `;
      document.body.appendChild(dlg);
      const finish = (val) => {
        dlg.close();
        dlg.remove();
        resolve(val);
      };
      dlg.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => finish(false)));
      dlg.querySelector('[data-confirm]').addEventListener('click', () => finish(true));
      dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        finish(false);
      });
      dlg.showModal();
    });
  }

  function bindNavToggle() {
    const toggle = document.querySelector('.nav-toggle');
    const menu = document.querySelector('.nav-menu');
    if (!toggle || !menu) return;
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  function markActiveNav() {
    const current = (global.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    document.querySelectorAll('.nav-links a').forEach((a) => {
      const href = (a.getAttribute('href') || '').toLowerCase();
      if (href === current || (current === '' && href === 'index.html')) {
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
      }
    });
  }

  function renderHeader(activeOptions = {}) {
    const mount = document.getElementById('site-header');
    if (!mount) return;
    mount.className = 'site-header';
    mount.innerHTML = `
      <div class="container nav-wrap">
        <a class="brand" href="index.html">
          <img src="assets/logo.svg" alt="AgroSathi Logo" width="38" height="38">
          <span class="brand-text">
            <span>AgroSathi</span>
            <span class="brand-sub">जय देश! जय किसान!</span>
          </span>
        </a>
        <button class="nav-toggle" type="button" aria-label="Toggle navigation" aria-expanded="false">☰</button>
        <div class="nav-menu flex items-center gap-3" style="flex:1;justify-content:flex-end;">
          <ul class="nav-links">
            <li><a href="index.html">Home</a></li>
            <li><a href="about.html">About</a></li>
            <li><a href="marketplace.html">Marketplace</a></li>
            <li><a href="agriculture.html">Agriculture Info</a></li>
            <li><a href="monitoring.html">Live Monitoring</a></li>
          </ul>
          <div class="nav-actions" id="nav-auth-slot">
            <a href="login.html" class="btn btn-secondary btn-sm">Login</a>
            <a href="register.html" class="btn btn-primary btn-sm">Register</a>
          </div>
        </div>
      </div>
    `;
    bindNavToggle();
    markActiveNav();
    if (activeOptions.extraNavAction) {
      const slot = document.getElementById('nav-auth-slot');
      if (slot) slot.prepend(activeOptions.extraNavAction);
    }
  }

  function renderFooter() {
    const mount = document.getElementById('site-footer');
    if (!mount) return;
    mount.className = 'site-footer';
    mount.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="flex items-center gap-2 mb-2">
              <img src="assets/logo.svg" alt="AgroSathi" width="34" height="34">
              <strong style="color:#fff;font-size:1.15rem;">AgroSathi</strong>
            </div>
            <p style="margin:6px 0;color:#fde68a;font-weight:700;">जय देश! जय किसान!</p>
            <p style="margin:0;font-size:0.9rem;color:#a7d4b3;">किसानको साथी, प्रविधिको साथ। Smart digital farming, transparent marketplace, and IoT monitoring for Nepal.</p>
          </div>
          <div>
            <h4>Platform</h4>
            <ul>
              <li><a href="index.html">Home</a></li>
              <li><a href="about.html">About AgroSathi</a></li>
              <li><a href="marketplace.html">Marketplace</a></li>
              <li><a href="agriculture.html">Agriculture Info</a></li>
            </ul>
          </div>
          <div>
            <h4>Smart Tools</h4>
            <ul>
              <li><a href="monitoring.html">Live Monitoring</a></li>
              <li><a href="dashboard.html">Farmer Dashboard</a></li>
              <li><a href="dashboard.html#inventory">Inventory Manager</a></li>
              <li><a href="dashboard.html#orders">Order Tracking</a></li>
            </ul>
          </div>
          <div>
            <h4>Account</h4>
            <ul>
              <li><a href="login.html">Login</a></li>
              <li><a href="register.html">Register</a></li>
              <li><a href="admin.html">Admin Console</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} AgroSathi. Built with Core PHP, MySQL (PDO) &amp; Vanilla JS.</span>
          <span>Offline Payment Tracking Only · Blynk IoT Ready</span>
        </div>
      </div>
    `;
  }

  function showInlineAlert(el, message, type = 'error') {
    if (!el) return;
    if (!message) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = `<div class="alert alert-${esc(type)} mb-3" role="${type === 'error' ? 'alert' : 'status'}">${esc(message)}</div>`;
  }

  global.AgroUI = {
    esc,
    formatNPR,
    formatDate,
    formatShortDate,
    toast,
    setButtonLoading,
    renderLoading,
    renderEmpty,
    renderError,
    statusBadge,
    confirmDialog,
    renderHeader,
    renderFooter,
    showInlineAlert,
  };
})(window);
