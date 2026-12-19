/* ============================================================
   AgroSathi Shared UI, Navigation, Notifications & Utilities
   ============================================================ */

(function (global) {
  'use strict';

  function base() {
    return global.AgroStorage ? global.AgroStorage.getBasePath() : './';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNPR(amount) {
    const n = Number(amount) || 0;
    return 'NPR ' + n.toLocaleString('en-NP', { maximumFractionDigits: 0 });
  }

  function getInitials(name) {
    if (!name) return 'AS';
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');
  }

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  /* ---------- Toast Notifications ---------- */
  function ensureToastContainer() {
    let el = document.getElementById('toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast-container';
      el.className = 'toast-container';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function showToast(message, type = 'success', duration = 3400) {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type === 'error' ? 'error' : type === 'warning' ? 'warning' : '');
    const iconName = type === 'error' ? 'alert-circle' : type === 'warning' ? 'alert-triangle' : 'check-circle-2';
    toast.innerHTML = `<i data-lucide="${iconName}"></i><div>${escapeHtml(message)}</div>`;
    container.appendChild(toast);
    refreshIcons();
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(30px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, duration);
  }

  /* ---------- Reusable Confirmation Modal ---------- */
  function confirmDialog({ title = 'Are you sure?', message = 'Please confirm this action.', confirmText = 'Confirm', danger = false } = {}) {
    return new Promise((resolve) => {
      let overlay = document.getElementById('global-confirm-modal');
      if (overlay) overlay.remove();

      overlay = document.createElement('div');
      overlay.id = 'global-confirm-modal';
      overlay.className = 'modal-overlay open';
      overlay.innerHTML = `
        <div class="modal modal-sm" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3>${escapeHtml(title)}</h3>
            <button type="button" class="icon-btn" data-action="cancel" aria-label="Close"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <p style="color: var(--text-secondary); font-size: 0.94rem;">${escapeHtml(message)}</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline btn-sm" data-action="cancel">Cancel</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" data-action="confirm">${escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      refreshIcons();

      const cleanup = (result) => {
        overlay.remove();
        resolve(result);
      };
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target.closest('[data-action="cancel"]')) cleanup(false);
        if (e.target.closest('[data-action="confirm"]')) cleanup(true);
      });
    });
  }

  /* ---------- Shared Header & Footer Hydration ---------- */
  function getNavItems() {
    const b = base();
    return [
      { key: 'home', label: 'Home', href: `${b}index.html`, icon: 'home' },
      { key: 'about', label: 'About AgroSathi', href: `${b}pages/about.html`, icon: 'info' },
      { key: 'features', label: 'Features', href: `${b}pages/features.html`, icon: 'layers' },
      { key: 'marketplace', label: 'Marketplace', href: `${b}pages/marketplace.html`, icon: 'shopping-bag' },
      { key: 'info', label: 'Agriculture Info', href: `${b}pages/agriculture-info.html`, icon: 'newspaper' },
      { key: 'monitoring', label: 'Live Monitoring', href: `${b}pages/live-monitoring.html`, icon: 'activity' }
    ];
  }

  function renderHeader(activeKey) {
    const target = document.getElementById('site-header-mount');
    if (!target) return;
    const b = base();
    const session = global.AgroStorage ? global.AgroStorage.getSession() : null;
    const items = getNavItems();

    const navLinksHtml = items
      .map((item) => `<a class="nav-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}">${escapeHtml(item.label)}</a>`)
      .join('');

    const mobileLinksHtml = items
      .map((item) => `<a class="nav-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}"><i data-lucide="${item.icon}"></i><span>${escapeHtml(item.label)}</span></a>`)
      .join('');

    const authActionHtml = session
      ? `<a href="${b}pages/dashboard.html" class="nav-user-pill" title="Open Farmer Dashboard">
           <span class="nav-avatar">${escapeHtml(getInitials(session.fullName))}</span>
           <span class="btn-auth-label">${escapeHtml(session.fullName.split(' ')[0])}</span>
         </a>`
      : `<a href="${b}pages/login.html" class="btn btn-primary btn-sm">
           <i data-lucide="log-in"></i>
           <span class="btn-auth-label">Login / Register</span>
         </a>`;

    const mobileAuthHtml = session
      ? `<a href="${b}pages/dashboard.html" class="btn btn-primary btn-block"><i data-lucide="layout-dashboard"></i> Farmer Dashboard</a>
         <button type="button" class="btn btn-outline btn-block" data-logout-btn><i data-lucide="log-out"></i> Logout</button>`
      : `<a href="${b}pages/login.html" class="btn btn-primary btn-block"><i data-lucide="log-in"></i> Login</a>
         <a href="${b}pages/register.html" class="btn btn-outline btn-block"><i data-lucide="user-plus"></i> Register</a>`;

    target.innerHTML = `
      <div class="campaign-bar">
        <div class="container">
          <div class="campaign-bar-left">
            <span class="campaign-pill ne-text">जय देश! जय किसान!</span>
            <span class="ne-text">किसानको साथी, प्रविधिको साथ। — Smart Agriculture Demo Platform for Nepal</span>
          </div>
          <div class="campaign-bar-right">
            <a href="${b}pages/live-monitoring.html">IoT Sensor Demo</a>
            <span>•</span>
            <a href="${b}pages/marketplace.html">Sample Marketplace</a>
          </div>
        </div>
      </div>
      <header class="site-header" id="site-header">
        <div class="container">
          <nav class="navbar" aria-label="Main navigation">
            <a href="${b}index.html" class="brand">
              <span class="brand-mark"><i data-lucide="sprout"></i></span>
              <span class="brand-text">
                <span class="brand-name">AgroSathi</span>
                <span class="brand-tagline">एग्रोसाथी • Nepal</span>
              </span>
            </a>
            <div class="nav-links">${navLinksHtml}</div>
            <div class="nav-actions">
              <button type="button" class="nav-cart-btn" data-open-cart aria-label="Open shopping cart">
                <i data-lucide="shopping-cart"></i>
                <span class="cart-badge empty" data-cart-count>0</span>
              </button>
              ${authActionHtml}
              <button type="button" class="mobile-menu-btn" id="mobile-menu-open" aria-label="Open menu">
                <i data-lucide="menu"></i>
              </button>
            </div>
          </nav>
        </div>
      </header>
      <div class="mobile-nav" id="mobile-nav" aria-hidden="true">
        <div class="mobile-nav-panel">
          <div class="mobile-nav-header">
            <div class="brand">
              <span class="brand-mark"><i data-lucide="sprout"></i></span>
              <span class="brand-text">
                <span class="brand-name">AgroSathi</span>
                <span class="brand-tagline">एग्रोसाथी</span>
              </span>
            </div>
            <button type="button" class="icon-btn" id="mobile-menu-close" aria-label="Close menu"><i data-lucide="x"></i></button>
          </div>
          <div class="mobile-nav-links">${mobileLinksHtml}</div>
          <div class="mobile-nav-footer">${mobileAuthHtml}</div>
        </div>
      </div>
    `;

    // Wire mobile drawer
    const mobileNav = document.getElementById('mobile-nav');
    const openBtn = document.getElementById('mobile-menu-open');
    const closeBtn = document.getElementById('mobile-menu-close');
    const toggleMobile = (open) => {
      if (!mobileNav) return;
      mobileNav.classList.toggle('open', open);
      mobileNav.setAttribute('aria-hidden', String(!open));
      document.body.style.overflow = open ? 'hidden' : '';
    };
    openBtn?.addEventListener('click', () => toggleMobile(true));
    closeBtn?.addEventListener('click', () => toggleMobile(false));
    mobileNav?.addEventListener('click', (e) => {
      if (e.target === mobileNav) toggleMobile(false);
    });

    // Wire logout buttons inside header/mobile nav
    target.querySelectorAll('[data-logout-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (global.AgroAuth) {
          global.AgroAuth.logout();
        } else {
          global.AgroStorage?.setSession(null);
          window.location.href = `${b}index.html`;
        }
      });
    });

    // Sticky scroll shadow
    const header = document.getElementById('site-header');
    window.addEventListener('scroll', () => {
      header?.classList.toggle('scrolled', window.scrollY > 12);
    }, { passive: true });
  }

  function renderFooter() {
    const target = document.getElementById('site-footer-mount');
    if (!target) return;
    const b = base();
    target.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand">
              <a href="${b}index.html" class="brand">
                <span class="brand-mark"><i data-lucide="sprout"></i></span>
                <span class="brand-text">
                  <span class="brand-name">AgroSathi</span>
                  <span class="brand-tagline">किसानको साथी, प्रविधिको साथ।</span>
                </span>
              </a>
              <p class="footer-desc">
                A modern smart agriculture frontend prototype empowering Nepali farmers with digital tools, market access, agricultural knowledge, and IoT monitoring readiness.
              </p>
              <span class="footer-campaign">जय देश! जय किसान! 🇳🇵</span>
            </div>
            <div class="footer-col">
              <h4>Platform</h4>
              <div class="footer-links">
                <a href="${b}index.html">Home</a>
                <a href="${b}pages/about.html">About AgroSathi</a>
                <a href="${b}pages/features.html">Features</a>
                <a href="${b}pages/live-monitoring.html">Live Monitoring</a>
              </div>
            </div>
            <div class="footer-col">
              <h4>Ecosystem</h4>
              <div class="footer-links">
                <a href="${b}pages/marketplace.html">Marketplace</a>
                <a href="${b}pages/agriculture-info.html">Agriculture Information</a>
                <a href="${b}pages/dashboard.html">Farmer Dashboard</a>
                <a href="${b}pages/register.html">Farmer Registration</a>
              </div>
            </div>
            <div class="footer-col">
              <h4>Demo Access</h4>
              <div class="footer-links">
                <span style="font-size:0.86rem; color:rgba(255,255,255,0.75);">Email: farmer@agrosathi.demo</span>
                <span style="font-size:0.86rem; color:rgba(255,255,255,0.75);">Pass: Demo@2026</span>
                <a href="${b}pages/login.html" style="color:var(--accent); font-weight:600; margin-top:4px;">Launch Demo Login →</a>
              </div>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© ${new Date().getFullYear()} AgroSathi (एग्रोसाथी). Smart Agriculture Web Platform for Nepal.</span>
            <span class="footer-disclaimer">Frontend Demonstration Only • Sample data & simulated IoT readings stored locally in browser.</span>
          </div>
        </div>
      </footer>
    `;
  }

  /* ---------- Scroll Reveal & Animated Counters ---------- */
  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('visible'));
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => obs.observe(el));
  }

  function initCounters() {
    const counters = document.querySelectorAll('[data-counter]');
    if (!counters.length) return;
    const animate = (el) => {
      const target = Number(el.dataset.counter) || 0;
      const suffix = el.dataset.suffix || '';
      const duration = 1200;
      const start = performance.now();
      const step = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const val = Math.round(target * eased);
        el.textContent = val.toLocaleString() + suffix;
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) {
      counters.forEach(animate);
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.35 });
    counters.forEach((c) => obs.observe(c));
  }

  /* ---------- Auto Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const activePage = document.body.dataset.page || '';
    renderHeader(activePage);
    renderFooter();
    if (global.AgroCart && typeof global.AgroCart.init === 'function') {
      global.AgroCart.init();
    }
    initReveal();
    initCounters();
    refreshIcons();
  });

  global.AgroUI = {
    base,
    escapeHtml,
    formatNPR,
    getInitials,
    refreshIcons,
    showToast,
    confirmDialog,
    renderHeader,
    renderFooter
  };
})(window);
