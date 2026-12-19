/* ============================================================
   AgroSathi Farmer Dashboard Module
   Overview, My Profile, My Inventory, My Listings, Settings
   ============================================================ */

(function (global) {
  'use strict';

  function base() {
    return global.AgroStorage.getBasePath();
  }

  function getSession() {
    return global.AgroStorage.getSession();
  }

  function ensureAuthOrBanner() {
    const session = getSession();
    const banner = document.getElementById('dash-guest-banner');
    if (!session) {
      // Allow judges to preview OR sign in seamlessly with default demo farmer
      const demo = global.AgroStorage.DEFAULT_DEMO_USER;
      if (banner) banner.classList.remove('hidden');
      return { ...demo, isGuestPreview: true };
    }
    if (banner) banner.classList.add('hidden');
    return session;
  }

  function syncUserUI(user) {
    const initials = global.AgroUI.getInitials(user.fullName);
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    set('dash-welcome-name', user.fullName);
    set('sidebar-user-name', user.fullName);
    set('sidebar-user-role', user.isGuestPreview ? 'Guest Preview (Sign In)' : (user.role || 'Demo Farmer'));
    set('sidebar-user-avatar', initials);

    // Profile form values
    const val = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v || '';
    };
    val('prof-name', user.fullName);
    val('prof-email', user.email);
    val('prof-phone', user.phone);
    val('prof-address', user.address);
    val('prof-farm-name', user.farmName);
    val('prof-farm-size', user.farmSize);
    val('prof-crop', user.primaryCrop);
  }

  function updateKPIs() {
    const inv = global.AgroStorage.getInventory();
    const listings = global.AgroStorage.getListings();
    const cartCount = global.AgroCart ? global.AgroCart.getTotalCount() : 0;
    const cartTotal = global.AgroCart ? global.AgroCart.getSubtotal() : 0;

    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    set('kpi-inventory-count', inv.length);
    set('kpi-listings-count', listings.length);
    set('kpi-cart-count', cartCount);
    set('kpi-cart-sub', cartCount > 0 ? global.AgroUI.formatNPR(cartTotal) : 'No items yet');
  }

  function renderActivities() {
    const wrap = document.getElementById('dash-activity-list');
    if (!wrap) return;
    const esc = global.AgroUI.escapeHtml;
    const acts = global.AgroStorage.getActivities().slice(0, 6);
    const iconMap = { sensor: 'activity', listing: 'store', inventory: 'package', cart: 'shopping-cart', profile: 'user-check' };

    wrap.innerHTML = acts
      .map((a) => `
        <div class="activity-item">
          <div class="activity-icon"><i data-lucide="${iconMap[a.type] || 'bell'}" style="width:16px;height:16px;"></i></div>
          <div>
            <div class="activity-title">${esc(a.text)}</div>
            <div class="activity-time">${esc(a.time)}</div>
          </div>
        </div>
      `)
      .join('');
    global.AgroUI.refreshIcons();
  }

  function renderListings() {
    const tbody = document.getElementById('listings-table-body');
    if (!tbody) return;
    const esc = global.AgroUI.escapeHtml;
    const fmt = global.AgroUI.formatNPR;
    const list = global.AgroStorage.getListings();

    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--text-muted);">No active demo listings yet. Click "Create Listing" to publish from your inventory.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((l) => `
        <tr>
          <td>
            <div class="flex" style="align-items:center; gap:10px;">
              <img src="${esc(base() + (l.image || 'assets/images/product-vegetables.jpg'))}" alt="${esc(l.name)}" style="width:44px;height:44px;border-radius:8px;object-fit:cover;" />
              <div>
                <strong style="color:var(--primary); display:block;">${esc(l.name)}</strong>
                <span class="badge badge-green" style="margin-top:2px;">${esc(l.category)}</span>
              </div>
            </div>
          </td>
          <td><strong>${fmt(l.price)}</strong> / ${esc(l.unit || 'kg')}</td>
          <td>${Number(l.quantity)} ${esc(l.unit || 'kg')}</td>
          <td class="text-muted">${esc(l.location || 'Nepal')}</td>
          <td>
            <div class="flex gap-1">
              <button type="button" class="icon-btn" style="width:30px;height:30px;" data-list-edit="${esc(l.id)}" title="Edit Listing">
                <i data-lucide="pencil" style="width:14px;height:14px;"></i>
              </button>
              <button type="button" class="icon-btn danger" style="width:30px;height:30px;" data-list-del="${esc(l.id)}" title="Remove Listing">
                <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
              </button>
            </div>
          </td>
        </tr>
      `)
      .join('');

    global.AgroUI.refreshIcons();
  }

  function openListingModal(editListing = null, preselectInvId = '') {
    const esc = global.AgroUI.escapeHtml;
    const inv = global.AgroStorage.getInventory();
    const user = ensureAuthOrBanner();

    let overlay = document.getElementById('listing-modal');
    if (overlay) overlay.remove();

    overlay = document.createElement('div');
    overlay.id = 'listing-modal';
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal modal-sm" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${editListing ? 'Edit Marketplace Listing' : 'Create Demo Listing'}</h3>
          <button type="button" class="icon-btn" data-close><i data-lucide="x"></i></button>
        </div>
        <form id="listing-form">
          <div class="modal-body">
            ${!editListing && inv.length ? `
              <div class="form-group">
                <label class="form-label" for="list-inv-select">Select from My Inventory</label>
                <select class="form-control" id="list-inv-select">
                  <option value="">-- Choose an inventory item --</option>
                  ${inv.map((i) => `<option value="${esc(i.id)}" ${i.id === preselectInvId ? 'selected' : ''}>${esc(i.name)} (${i.quantity} ${esc(i.unit)})</option>`).join('')}
                </select>
              </div>
            ` : ''}
            <div class="form-group">
              <label class="form-label" for="list-name">Listing Title</label>
              <input class="form-control" id="list-name" required value="${esc(editListing?.name || '')}" placeholder="e.g., Fresh Polyhouse Tomatoes" />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="list-price">Price (NPR)</label>
                <input class="form-control" id="list-price" type="number" min="1" required value="${esc(editListing?.price ?? '')}" placeholder="85" />
              </div>
              <div class="form-group">
                <label class="form-label" for="list-qty">Selling Quantity</label>
                <input class="form-control" id="list-qty" type="number" min="1" required value="${esc(editListing?.quantity ?? '')}" placeholder="50" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="list-cat">Category</label>
                <select class="form-control" id="list-cat">
                  ${['Vegetables', 'Fruits', 'Grains', 'Fresh Vegetables', 'Seasonal Fruits']
                    .map((c) => `<option value="${c}" ${editListing?.category === c ? 'selected' : ''}>${c}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="list-unit">Unit</label>
                <select class="form-control" id="list-unit">
                  ${['kg', 'quintal', 'crate', 'dozen']
                    .map((u) => `<option value="${u}" ${editListing?.unit === u ? 'selected' : ''}>${u}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="list-location">Farm Location</label>
              <input class="form-control" id="list-location" value="${esc(editListing?.location || user.address || 'Pokhara, Kaski')}" />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline btn-sm" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editListing ? 'Update Listing' : 'Publish Demo Listing'}</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    global.AgroUI.refreshIcons();

    const applyInventorySelection = (invId) => {
      const picked = inv.find((i) => i.id === invId);
      if (!picked) return;
      overlay.querySelector('#list-name').value = picked.name;
      overlay.querySelector('#list-cat').value = picked.category;
      overlay.querySelector('#list-qty').value = Math.min(picked.quantity, 50);
      overlay.querySelector('#list-unit').value = picked.unit;
    };

    const invSel = overlay.querySelector('#list-inv-select');
    if (invSel) {
      if (preselectInvId) applyInventorySelection(preselectInvId);
      invSel.addEventListener('change', () => applyInventorySelection(invSel.value));
    }

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close]')) overlay.remove();
    });

    overlay.querySelector('#listing-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = overlay.querySelector('#list-name').value.trim();
      const price = Number(overlay.querySelector('#list-price').value);
      const quantity = Number(overlay.querySelector('#list-qty').value);
      const category = overlay.querySelector('#list-cat').value;
      const unit = overlay.querySelector('#list-unit').value;
      const location = overlay.querySelector('#list-location').value.trim() || 'Nepal';
      const image = global.AgroStorage.getProductImageByCategory(category, name);

      const list = global.AgroStorage.getListings();
      if (editListing) {
        const idx = list.findIndex((x) => x.id === editListing.id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], name, price, quantity, category, unit, location, image };
        }
        global.AgroStorage.addActivity('listing', `Updated marketplace listing: ${name} (${global.AgroUI.formatNPR(price)}/${unit}).`);
        global.AgroUI.showToast('Listing updated! Visible on Marketplace.');
      } else {
        list.unshift({
          id: 'list-' + Date.now(),
          name,
          nameNe: 'किसान उत्पादन',
          price,
          quantity,
          category,
          unit,
          location,
          farmer: user.fullName,
          image,
          description: `Demo selling listing added by ${user.fullName} from AgroSathi Farmer Dashboard.`,
          createdAt: new Date().toISOString().slice(0, 10),
          isUserListing: true
        });
        global.AgroStorage.addActivity('listing', `Published demo listing: ${name} (${quantity} ${unit} @ ${global.AgroUI.formatNPR(price)}).`);
        global.AgroUI.showToast('Demo listing published to Marketplace!');
      }

      global.AgroStorage.saveListings(list);
      overlay.remove();
      renderListings();
      updateKPIs();
      renderActivities();
    });
  }

  function switchTab(tabName) {
    document.querySelectorAll('.dash-panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tabName));
    document.querySelectorAll('[data-dash-tab]').forEach((b) => b.classList.toggle('active', b.dataset.dashTab === tabName));
    document.getElementById('dashboard-sidebar')?.classList.remove('open');
  }

  function initMiniChart() {
    const ctx = document.getElementById('dash-mini-chart');
    if (!ctx || typeof global.Chart === 'undefined') return;
    new global.Chart(ctx, {
      type: 'line',
      data: {
        labels: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
        datasets: [
          {
            label: 'Soil Moisture (%)',
            data: [62, 58, 51, 49, 54, 57],
            borderColor: '#14532D',
            backgroundColor: 'rgba(34,197,94,0.16)',
            fill: true,
            tension: 0.35,
            borderWidth: 2.5
          },
          {
            label: 'Temperature (°C)',
            data: [19, 23, 27, 28, 25, 21],
            borderColor: '#D97706',
            backgroundColor: 'transparent',
            tension: 0.35,
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8 } } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(20,83,45,0.08)' } } }
      }
    });
  }

  function init() {
    if (!document.getElementById('dashboard-shell')) return;

    const user = ensureAuthOrBanner();
    syncUserUI(user);
    updateKPIs();
    renderActivities();
    renderListings();
    initMiniChart();
    if (global.AgroInventory) global.AgroInventory.init();

    // Sidebar toggle on mobile
    document.getElementById('dash-mobile-open')?.addEventListener('click', () => {
      document.getElementById('dashboard-sidebar')?.classList.toggle('open');
    });

    // Tab switching
    document.querySelectorAll('[data-dash-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.dashTab));
    });

    // Sign in as demo user right from guest banner
    document.getElementById('dash-quick-demo-login')?.addEventListener('click', () => {
      const demo = global.AgroStorage.DEFAULT_DEMO_USER;
      global.AgroStorage.setSession(demo);
      global.AgroUI.showToast('Signed in as Ram Bahadur Gurung (Demo).');
      window.location.reload();
    });

    // Logout button
    document.getElementById('dash-logout-btn')?.addEventListener('click', () => {
      global.AgroAuth?.logout();
    });

    // Create Listing button
    document.getElementById('btn-create-listing')?.addEventListener('click', () => openListingModal());

    // Listing table actions
    document.getElementById('listings-table-body')?.addEventListener('click', (e) => {
      const edit = e.target.closest('[data-list-edit]');
      if (edit) {
        const item = global.AgroStorage.getListings().find((x) => x.id === edit.dataset.listEdit);
        if (item) openListingModal(item);
        return;
      }
      const del = e.target.closest('[data-list-del]');
      if (del) {
        const item = global.AgroStorage.getListings().find((x) => x.id === del.dataset.listDel);
        if (!item) return;
        global.AgroUI.confirmDialog({
          title: 'Remove Marketplace Listing?',
          message: `Remove "${item.name}" from the demo marketplace?`,
          confirmText: 'Remove',
          danger: true
        }).then((ok) => {
          if (!ok) return;
          global.AgroStorage.saveListings(global.AgroStorage.getListings().filter((x) => x.id !== item.id));
          global.AgroStorage.addActivity('listing', `Removed listing: ${item.name}.`);
          renderListings();
          updateKPIs();
          renderActivities();
          global.AgroUI.showToast('Listing removed.', 'warning');
        });
      }
    });

    // Profile form save
    document.getElementById('profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const current = getSession() || global.AgroStorage.DEFAULT_DEMO_USER;
      const updated = {
        ...current,
        fullName: document.getElementById('prof-name').value.trim(),
        phone: document.getElementById('prof-phone').value.trim(),
        address: document.getElementById('prof-address').value.trim(),
        farmName: document.getElementById('prof-farm-name').value.trim(),
        farmSize: document.getElementById('prof-farm-size').value.trim(),
        primaryCrop: document.getElementById('prof-crop').value.trim()
      };

      const users = global.AgroStorage.getUsers();
      const idx = users.findIndex((u) => u.email.toLowerCase() === current.email.toLowerCase());
      if (idx !== -1) {
        users[idx] = { ...users[idx], ...updated };
        global.AgroStorage.saveUsers(users);
      }
      global.AgroStorage.setSession(updated);
      syncUserUI(updated);
      global.AgroStorage.addActivity('profile', `Updated farmer profile for ${updated.fullName}.`);
      renderActivities();
      global.AgroUI.renderHeader('');
      global.AgroUI.showToast('Demo profile saved to localStorage!');
    });

    // Settings form save
    const settings = global.AgroStorage.getSettings();
    const sMoist = document.getElementById('set-moisture');
    const sTemp = document.getElementById('set-temp');
    const sWater = document.getElementById('set-water');
    const sSms = document.getElementById('set-sms');
    if (sMoist) sMoist.value = settings.lowMoistureThreshold;
    if (sTemp) sTemp.value = settings.highTempThreshold;
    if (sWater) sWater.value = settings.lowWaterThreshold;
    if (sSms) sSms.checked = Boolean(settings.smsAlerts);

    document.getElementById('settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      global.AgroStorage.saveSettings({
        lowMoistureThreshold: Number(sMoist.value) || 35,
        highTempThreshold: Number(sTemp.value) || 32,
        lowWaterThreshold: Number(sWater.value) || 25,
        smsAlerts: sSms.checked
      });
      global.AgroStorage.addActivity('profile', 'Updated alert threshold preferences (Demo).');
      renderActivities();
      global.AgroUI.showToast('Settings saved locally!');
    });

    // Reset all demo data
    document.getElementById('btn-reset-demo')?.addEventListener('click', () => {
      global.AgroUI.confirmDialog({
        title: 'Reset All Demo Data?',
        message: 'This restores sample inventory, listings, cart, and activities back to default values.',
        confirmText: 'Reset Demo',
        danger: true
      }).then((ok) => {
        if (!ok) return;
        global.AgroStorage.resetDemoData();
        global.AgroCart?.updateBadge();
        global.AgroInventory?.renderTable();
        renderListings();
        updateKPIs();
        renderActivities();
        global.AgroUI.showToast('Demo data restored to defaults.');
      });
    });

    // Sync KPIs whenever cart or inventory changes
    document.addEventListener('agrosathi:data-updated', () => {
      updateKPIs();
      renderActivities();
    });
    document.addEventListener('agrosathi:cart-updated', updateKPIs);
  }

  document.addEventListener('DOMContentLoaded', init);

  global.AgroDashboard = { switchTab, openListingModal, updateKPIs };
})(window);
