/* ============================================================
   AgroSathi Inventory CRUD Module (localStorage Demo)
   ============================================================ */

(function (global) {
  'use strict';

  let filterState = { search: '', category: 'All' };

  function getInventory() {
    return global.AgroStorage.getInventory();
  }

  function saveInventory(list) {
    global.AgroStorage.saveInventory(list);
    renderTable();
    document.dispatchEvent(new CustomEvent('agrosathi:data-updated'));
  }

  function renderTable() {
    const tbody = document.getElementById('inventory-table-body');
    if (!tbody) return;
    const esc = global.AgroUI.escapeHtml;
    const q = filterState.search.trim().toLowerCase();

    const rows = getInventory().filter((item) => {
      if (filterState.category !== 'All' && item.category !== filterState.category) return false;
      if (q && !`${item.name} ${item.category} ${item.quality || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);">No inventory items match your filter. Add a product above!</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((item) => `
        <tr>
          <td><strong style="color:var(--primary);">${esc(item.name)}</strong></td>
          <td><span class="badge badge-green">${esc(item.category)}</span></td>
          <td><strong>${Number(item.quantity)}</strong> ${esc(item.unit)}</td>
          <td><span class="badge badge-muted">${esc(item.quality || 'Standard')}</span></td>
          <td class="text-muted">${esc(item.updatedAt || 'Today')}</td>
          <td>
            <div class="flex gap-1">
              <button type="button" class="btn btn-outline btn-xs" data-inv-list="${esc(item.id)}" title="Create Marketplace Listing">
                <i data-lucide="store" style="width:13px;height:13px;"></i> List
              </button>
              <button type="button" class="icon-btn" style="width:30px;height:30px;" data-inv-edit="${esc(item.id)}" title="Edit">
                <i data-lucide="pencil" style="width:14px;height:14px;"></i>
              </button>
              <button type="button" class="icon-btn danger" style="width:30px;height:30px;" data-inv-delete="${esc(item.id)}" title="Delete">
                <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
              </button>
            </div>
          </td>
        </tr>
      `)
      .join('');

    global.AgroUI.refreshIcons();
  }

  function openFormModal(editItem = null) {
    const esc = global.AgroUI.escapeHtml;
    let overlay = document.getElementById('inventory-modal');
    if (overlay) overlay.remove();

    overlay = document.createElement('div');
    overlay.id = 'inventory-modal';
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal modal-sm" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${editItem ? 'Edit Inventory Item' : 'Add Inventory Item'}</h3>
          <button type="button" class="icon-btn" data-close><i data-lucide="x"></i></button>
        </div>
        <form id="inventory-form">
          <div class="modal-body">
            <div class="form-group">
              <label class="form-label" for="inv-name">Product Name</label>
              <input class="form-control" id="inv-name" required value="${esc(editItem?.name || '')}" placeholder="e.g., Fresh Tomatoes (गोलभेँडा)" />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="inv-cat">Category</label>
                <select class="form-control" id="inv-cat">
                  ${['Vegetables', 'Fruits', 'Grains', 'Fresh Vegetables', 'Seasonal Fruits']
                    .map((c) => `<option value="${c}" ${editItem?.category === c ? 'selected' : ''}>${c}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="inv-quality">Quality Grade</label>
                <select class="form-control" id="inv-quality">
                  ${['Grade A', 'Organic', 'Standard', 'Export Quality']
                    .map((q) => `<option value="${q}" ${editItem?.quality === q ? 'selected' : ''}>${q}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="inv-qty">Quantity</label>
                <input class="form-control" id="inv-qty" type="number" min="1" step="1" required value="${esc(editItem?.quantity ?? '')}" placeholder="100" />
              </div>
              <div class="form-group">
                <label class="form-label" for="inv-unit">Unit</label>
                <select class="form-control" id="inv-unit">
                  ${['kg', 'quintal', 'crate', 'sack', 'dozen']
                    .map((u) => `<option value="${u}" ${editItem?.unit === u ? 'selected' : ''}>${u}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline btn-sm" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">${editItem ? 'Save Changes' : 'Add to Inventory'}</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    global.AgroUI.refreshIcons();

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close]')) overlay.remove();
    });

    overlay.querySelector('#inventory-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = overlay.querySelector('#inv-name').value.trim();
      const category = overlay.querySelector('#inv-cat').value;
      const quality = overlay.querySelector('#inv-quality').value;
      const quantity = Number(overlay.querySelector('#inv-qty').value);
      const unit = overlay.querySelector('#inv-unit').value;
      if (!name || quantity <= 0) return;

      const list = getInventory();
      const today = new Date().toISOString().slice(0, 10);

      if (editItem) {
        const idx = list.findIndex((i) => i.id === editItem.id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], name, category, quality, quantity, unit, updatedAt: today };
        }
        global.AgroStorage.addActivity('inventory', `Updated inventory item: ${name} (${quantity} ${unit}).`);
        global.AgroUI.showToast(`Updated ${name}.`);
      } else {
        list.unshift({
          id: 'inv-' + Date.now(),
          name,
          category,
          quality,
          quantity,
          unit,
          updatedAt: today
        });
        global.AgroStorage.addActivity('inventory', `Added ${quantity} ${unit} of ${name} to inventory.`);
        global.AgroUI.showToast(`Added ${name} to inventory.`);
      }

      saveInventory(list);
      overlay.remove();
    });
  }

  function init() {
    if (!document.getElementById('inventory-table-body')) return;

    renderTable();

    document.getElementById('btn-add-inventory')?.addEventListener('click', () => openFormModal());

    document.getElementById('inv-search')?.addEventListener('input', (e) => {
      filterState.search = e.target.value;
      renderTable();
    });

    document.getElementById('inv-category-filter')?.addEventListener('change', (e) => {
      filterState.category = e.target.value;
      renderTable();
    });

    document.getElementById('inventory-table-body').addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-inv-edit]');
      if (editBtn) {
        const item = getInventory().find((i) => i.id === editBtn.dataset.invEdit);
        if (item) openFormModal(item);
        return;
      }

      const delBtn = e.target.closest('[data-inv-delete]');
      if (delBtn) {
        const item = getInventory().find((i) => i.id === delBtn.dataset.invDelete);
        if (!item) return;
        global.AgroUI.confirmDialog({
          title: 'Delete Inventory Item?',
          message: `Remove "${item.name}" from your demo inventory?`,
          confirmText: 'Delete',
          danger: true
        }).then((ok) => {
          if (!ok) return;
          saveInventory(getInventory().filter((i) => i.id !== item.id));
          global.AgroStorage.addActivity('inventory', `Deleted inventory item: ${item.name}.`);
          global.AgroUI.showToast('Inventory item deleted.', 'warning');
        });
        return;
      }

      const listBtn = e.target.closest('[data-inv-list]');
      if (listBtn && global.AgroDashboard?.openListingModal) {
        const item = getInventory().find((i) => i.id === listBtn.dataset.invList);
        if (item) global.AgroDashboard.openListingModal(null, item.id);
      }
    });
  }

  global.AgroInventory = { init, renderTable, openFormModal };
})(window);
