/* ==========================================================================
   AgroSathi - Agricultural Inventory Management Controller (inventory.html)
   Isolated per farmer ID using localStorage.
   ========================================================================== */

(function () {
  "use strict";

  let currentFarmerId = null;
  let pendingDeleteId = null;

  function getItems() {
    return window.AgroApp.readJSON(window.AgroApp.getInventoryKey(currentFarmerId), []);
  }

  function saveItems(items) {
    return window.AgroApp.writeJSON(window.AgroApp.getInventoryKey(currentFarmerId), items);
  }

  function updateKPIs(items) {
    const total = items.length;
    const products = items.filter(function (i) { return i.category === "Agricultural Products"; }).length;
    const tools = items.filter(function (i) { return i.category === "Agricultural Tools"; }).length;
    const seedsFert = items.filter(function (i) { return i.category === "Seeds" || i.category === "Fertilizers"; }).length;

    document.getElementById("kpi-total").textContent = String(total);
    document.getElementById("kpi-products").textContent = String(products);
    document.getElementById("kpi-tools").textContent = String(tools);
    document.getElementById("kpi-seeds-fert").textContent = String(seedsFert);
  }

  function categoryBadgeClass(category) {
    switch (category) {
      case "Agricultural Products":
        return "badge-success";
      case "Seeds":
        return "badge-green";
      case "Fertilizers":
        return "badge-info";
      case "Agricultural Tools":
        return "badge-warning";
      case "Equipment":
        return "badge-neutral";
      default:
        return "badge-neutral";
    }
  }

  function renderTable() {
    const items = getItems();
    updateKPIs(items);

    const search = (document.getElementById("inv-search").value || "").trim().toLowerCase();
    const catFilter = document.getElementById("inv-category-filter").value;

    const filtered = items.filter(function (item) {
      const matchesCategory = catFilter === "all" || item.category === catFilter;
      const matchesSearch =
        !search ||
        item.name.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search) ||
        (item.description || "").toLowerCase().includes(search);
      return matchesCategory && matchesSearch;
    });

    const showingEl = document.getElementById("inv-showing-count");
    if (showingEl) {
      showingEl.textContent = filtered.length + (filtered.length === 1 ? " item shown" : " items shown");
    }

    const tbody = document.getElementById("inv-table-body");
    const tableWrap = document.getElementById("inv-table-wrap");
    const emptyState = document.getElementById("inv-empty-state");
    const emptyTitle = document.getElementById("inv-empty-title");
    const emptyDesc = document.getElementById("inv-empty-desc");

    if (!filtered.length) {
      tableWrap.style.display = "none";
      emptyState.style.display = "block";
      if (items.length > 0) {
        emptyTitle.textContent = "No matching items found";
        emptyDesc.textContent = "Try clearing your search term or switching the category filter.";
      } else {
        emptyTitle.textContent = "No inventory items yet";
        emptyDesc.textContent = "Add seeds, fertilizers, harvested crops, agricultural tools (Hala, Kuto, Kodalo), or equipment to track your farm stock.";
      }
      tbody.innerHTML = "";
      return;
    }

    tableWrap.style.display = "block";
    emptyState.style.display = "none";

    tbody.innerHTML = filtered
      .map(function (item) {
        return (
          '<tr data-id="' + window.AgroApp.escapeHtml(item.id) + '">' +
          '<td><strong>' + window.AgroApp.escapeHtml(item.name) + "</strong></td>" +
          '<td><span class="badge ' + categoryBadgeClass(item.category) + '">' + window.AgroApp.escapeHtml(item.category) + "</span></td>" +
          '<td><div class="qty-control">' +
          '<button type="button" class="qty-btn" data-action="dec" data-id="' + window.AgroApp.escapeHtml(item.id) + '" aria-label="Decrease quantity">−</button>' +
          '<span class="qty-val">' + window.AgroApp.escapeHtml(item.quantity) + "</span>" +
          '<button type="button" class="qty-btn" data-action="inc" data-id="' + window.AgroApp.escapeHtml(item.id) + '" aria-label="Increase quantity">+</button>' +
          "</div></td>" +
          "<td>" + window.AgroApp.escapeHtml(item.unit) + "</td>" +
          '<td style="max-width:240px; color:var(--text-secondary);">' + window.AgroApp.escapeHtml(item.description || "—") + "</td>" +
          '<td style="white-space:nowrap;">' + window.AgroApp.escapeHtml(item.dateAdded || "—") + "</td>" +
          '<td style="text-align:right;"><div class="row-actions">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="' + window.AgroApp.escapeHtml(item.id) + '">Edit</button>' +
          '<button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="' + window.AgroApp.escapeHtml(item.id) + '">Delete</button>' +
          "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function updateNameSuggestions(category) {
    const datalist = document.getElementById("item-suggestions");
    if (!datalist) return;
    const suggestions = window.AgroApp.CATEGORY_SUGGESTIONS[category] || [];
    datalist.innerHTML = suggestions
      .map(function (name) {
        return '<option value="' + window.AgroApp.escapeHtml(name) + '"></option>';
      })
      .join("");
  }

  function openItemModal(item) {
    const backdrop = document.getElementById("item-modal-backdrop");
    const titleEl = document.getElementById("item-modal-title");
    const idInput = document.getElementById("item-id");
    const catInput = document.getElementById("item-category");
    const nameInput = document.getElementById("item-name");
    const qtyInput = document.getElementById("item-qty");
    const unitInput = document.getElementById("item-unit");
    const dateInput = document.getElementById("item-date");
    const descInput = document.getElementById("item-desc");

    if (item) {
      titleEl.textContent = "Edit Inventory Item";
      idInput.value = item.id;
      catInput.value = item.category;
      updateNameSuggestions(item.category);
      nameInput.value = item.name;
      qtyInput.value = item.quantity;
      unitInput.value = item.unit;
      dateInput.value = item.dateAdded || new Date().toISOString().slice(0, 10);
      descInput.value = item.description || "";
    } else {
      titleEl.textContent = "Add Inventory Item";
      idInput.value = "";
      catInput.value = "Agricultural Products";
      updateNameSuggestions("Agricultural Products");
      nameInput.value = "";
      qtyInput.value = "";
      unitInput.value = "kg";
      dateInput.value = new Date().toISOString().slice(0, 10);
      descInput.value = "";
    }

    backdrop.classList.add("open");
    nameInput.focus();
  }

  function closeItemModal() {
    document.getElementById("item-modal-backdrop").classList.remove("open");
  }

  function openDeleteModal(item) {
    pendingDeleteId = item.id;
    document.getElementById("delete-item-name").textContent = item.name;
    document.getElementById("delete-modal-backdrop").classList.add("open");
  }

  function closeDeleteModal() {
    pendingDeleteId = null;
    document.getElementById("delete-modal-backdrop").classList.remove("open");
  }

  function adjustQuantity(id, delta) {
    const items = getItems();
    const idx = items.findIndex(function (i) { return i.id === id; });
    if (idx === -1) return;

    const nextQty = Math.max(0, Number((Number(items[idx].quantity) + delta).toFixed(2)));
    items[idx].quantity = nextQty;
    saveItems(items);
    window.AgroApp.logActivity(currentFarmerId, "Updated Quantity", items[idx].name, nextQty + " " + items[idx].unit);
    renderTable();
    window.AgroApp.showToast("Quantity Updated", items[idx].name + ": " + nextQty + " " + items[idx].unit, "success");
  }

  document.addEventListener("DOMContentLoaded", function () {
    const ctx = window.AgroApp.initDashboardShell("inventory");
    if (!ctx) return;

    currentFarmerId = ctx.session.farmerId;
    renderTable();

    document.getElementById("inv-search").addEventListener("input", renderTable);
    document.getElementById("inv-category-filter").addEventListener("change", renderTable);

    document.getElementById("add-item-btn").addEventListener("click", function () { openItemModal(null); });
    document.getElementById("empty-add-btn").addEventListener("click", function () { openItemModal(null); });

    document.getElementById("item-category").addEventListener("change", function (e) {
      updateNameSuggestions(e.target.value);
    });

    document.getElementById("item-modal-close").addEventListener("click", closeItemModal);
    document.getElementById("item-modal-cancel").addEventListener("click", closeItemModal);
    document.getElementById("delete-modal-close").addEventListener("click", closeDeleteModal);
    document.getElementById("delete-cancel-btn").addEventListener("click", closeDeleteModal);

    // Table action delegation
    document.getElementById("inv-table-body").addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");
      const items = getItems();
      const item = items.find(function (i) { return i.id === id; });
      if (!item) return;

      if (action === "inc") {
        adjustQuantity(id, 1);
      } else if (action === "dec") {
        adjustQuantity(id, -1);
      } else if (action === "edit") {
        openItemModal(item);
      } else if (action === "delete") {
        openDeleteModal(item);
      }
    });

    // Save item (Add / Edit)
    document.getElementById("item-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const id = document.getElementById("item-id").value;
      const name = document.getElementById("item-name").value.trim();
      const category = document.getElementById("item-category").value;
      const qtyRaw = document.getElementById("item-qty").value;
      const unit = document.getElementById("item-unit").value;
      const dateAdded = document.getElementById("item-date").value;
      const description = document.getElementById("item-desc").value.trim();

      const quantity = Number(qtyRaw);
      if (!name || Number.isNaN(quantity) || quantity < 0) {
        window.AgroApp.showToast("Invalid Input", "Please provide an item name and valid quantity.", "error");
        return;
      }

      const items = getItems();
      if (id) {
        const idx = items.findIndex(function (i) { return i.id === id; });
        if (idx !== -1) {
          items[idx] = {
            id: id,
            name: name,
            category: category,
            quantity: quantity,
            unit: unit,
            description: description,
            dateAdded: dateAdded
          };
          saveItems(items);
          window.AgroApp.logActivity(currentFarmerId, "Edited Item", name, quantity + " " + unit + " (" + category + ")");
          window.AgroApp.showToast("Item Updated", name + " was updated successfully.", "success");
        }
      } else {
        const newItem = {
          id: "inv_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          name: name,
          category: category,
          quantity: quantity,
          unit: unit,
          description: description,
          dateAdded: dateAdded
        };
        items.unshift(newItem);
        saveItems(items);
        window.AgroApp.logActivity(currentFarmerId, "Added Item", name, quantity + " " + unit + " (" + category + ")");
        window.AgroApp.showToast("Item Added", name + " added to your inventory.", "success");
      }

      closeItemModal();
      renderTable();
    });

    // Confirm Delete
    document.getElementById("delete-confirm-btn").addEventListener("click", function () {
      if (!pendingDeleteId) return;
      const items = getItems();
      const target = items.find(function (i) { return i.id === pendingDeleteId; });
      const next = items.filter(function (i) { return i.id !== pendingDeleteId; });
      saveItems(next);
      if (target) {
        window.AgroApp.logActivity(currentFarmerId, "Deleted Item", target.name, target.category);
        window.AgroApp.showToast("Item Deleted", target.name + " was removed from your inventory.", "success");
      }
      closeDeleteModal();
      renderTable();
    });
  });
})();
