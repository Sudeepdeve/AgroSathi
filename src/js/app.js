/* ==========================================================================
   AgroSathi - Shared Utilities, Icons, Toast & Dashboard Shell
   Prototype Notice: Frontend-only browser demonstration using localStorage.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    USERS: "agrosathi_demo_users",
    SESSION: "agrosathi_demo_session",
    MQTT_CREDS_SESSION: "agrosathi_mqtt_creds_session",
    MQTT_CREDS_LOCAL: "agrosathi_mqtt_creds_local",
    THRESHOLDS_PREFIX: "agrosathi_thresholds_",
    FARM_PREFIX: "agrosathi_farm_",
    INVENTORY_PREFIX: "agrosathi_inventory_",
    ACTIVITY_PREFIX: "agrosathi_activity_"
  };

  const DEFAULT_THRESHOLDS = {
    soilMoistureLow: 35,
    tempHigh: 35,
    humidityHigh: 85,
    tdsHigh: 800
  };

  const INVENTORY_CATEGORIES = [
    "Agricultural Products",
    "Seeds",
    "Fertilizers",
    "Agricultural Tools",
    "Equipment"
  ];

  const INVENTORY_UNITS = ["kg", "g", "litre", "pieces", "bags", "units"];

  const CATEGORY_SUGGESTIONS = {
    "Agricultural Products": ["Paddy", "Rice", "Wheat", "Maize"],
    "Seeds": ["Rice Seeds", "Wheat Seeds", "Vegetable Seeds"],
    "Fertilizers": ["Organic Fertilizer", "Chemical Fertilizer", "Compost"],
    "Agricultural Tools": ["Hala (Plough)", "Kuto", "Kodalo", "Sickle", "Spade"],
    "Equipment": ["Water Pump", "Sprayer", "Irrigation Equipment"]
  };

  /* ------------------------------------------------------------------------
     Safe HTML escaping to prevent injection from user inputs / MQTT strings
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     LocalStorage JSON helpers
     ------------------------------------------------------------------------ */
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.warn("AgroSathi storage read error:", key, err);
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn("AgroSathi storage write error:", key, err);
      return false;
    }
  }

  /* ------------------------------------------------------------------------
     Per-farmer isolated storage helpers
     ------------------------------------------------------------------------ */
  function getFarmKey(farmerId) {
    return STORAGE_KEYS.FARM_PREFIX + farmerId;
  }

  function getInventoryKey(farmerId) {
    return STORAGE_KEYS.INVENTORY_PREFIX + farmerId;
  }

  function getActivityKey(farmerId) {
    return STORAGE_KEYS.ACTIVITY_PREFIX + farmerId;
  }

  function getThresholdsKey(farmerId) {
    return STORAGE_KEYS.THRESHOLDS_PREFIX + farmerId;
  }

  function getThresholds(farmerId) {
    const saved = readJSON(getThresholdsKey(farmerId), null);
    return Object.assign({}, DEFAULT_THRESHOLDS, saved || {});
  }

  function saveThresholds(farmerId, next) {
    return writeJSON(getThresholdsKey(farmerId), next);
  }

  function logActivity(farmerId, action, itemName, detail) {
    if (!farmerId) return;
    const list = readJSON(getActivityKey(farmerId), []);
    list.unshift({
      id: "act_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      action: action,
      itemName: itemName || "",
      detail: detail || "",
      timestamp: new Date().toISOString()
    });
    writeJSON(getActivityKey(farmerId), list.slice(0, 25));
  }

  function getRecentActivity(farmerId, limit) {
    const list = readJSON(getActivityKey(farmerId), []);
    return typeof limit === "number" ? list.slice(0, limit) : list;
  }

  /* ------------------------------------------------------------------------
     Date & Time Formatters
     ------------------------------------------------------------------------ */
  function formatCurrentDate() {
    return new Date().toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function formatDateTime(isoString) {
    if (!isoString) return "—";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  function formatShortDate(isoString) {
    if (!isoString) return "—";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  /* ------------------------------------------------------------------------
     Minimal inline SVG icons (offline-safe)
     ------------------------------------------------------------------------ */
  const ICONS = {
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>'
  };

  /* ------------------------------------------------------------------------
     Toast Notifications
     ------------------------------------------------------------------------ */
  function ensureToastContainer() {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(title, message, type) {
    const kind = type || "success";
    const container = ensureToastContainer();
    const toast = document.createElement("div");
    toast.className = "toast toast-" + kind;

    const iconKey = kind === "error" ? "error" : kind === "warning" ? "alert" : kind === "info" ? "info" : "ok";
    toast.innerHTML =
      ICONS[iconKey] +
      '<div><span class="toast-title">' + escapeHtml(title) + '</span>' +
      (message ? '<span class="toast-msg">' + escapeHtml(message) + "</span>" : "") +
      "</div>";

    container.appendChild(toast);

    window.setTimeout(function () {
      toast.classList.add("fade-out");
      window.setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, 3600);
  }

  /* ------------------------------------------------------------------------
     Public Landing Navbar Helpers
     ------------------------------------------------------------------------ */
  function initPublicHeader() {
    const header = document.querySelector(".site-header");
    if (header) {
      const onScroll = function () {
        header.classList.toggle("scrolled", window.scrollY > 12);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    const toggle = document.getElementById("mobile-nav-toggle");
    const menu = document.getElementById("mobile-menu");
    if (toggle && menu) {
      toggle.addEventListener("click", function () {
        const isOpen = menu.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(isOpen));
      });
      menu.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          menu.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     Dashboard Shell Initialization
     ------------------------------------------------------------------------ */
  function updateTopbarSensorStatus(state, label) {
    const pill = document.getElementById("topbar-sensor-status");
    if (!pill) return;
    pill.className = "sensor-status-pill " + (state || "unconfigured");
    const pulse = state === "connected" || state === "connecting" ? " dot-pulse" : "";
    pill.innerHTML = '<span class="dot' + pulse + '"></span><span>' + escapeHtml(label || "Not Connected") + "</span>";
  }

  function initDashboardShell(activePage) {
    if (!window.AgroAuth) return null;
    const session = window.AgroAuth.requireAuth();
    if (!session) return null;

    const user = window.AgroAuth.getCurrentUser();
    const farm = window.AgroAuth.getFarmProfile(session.farmerId);

    // Highlight active sidebar nav link
    document.querySelectorAll(".sidebar-link[data-page]").forEach(function (link) {
      link.classList.toggle("active", link.getAttribute("data-page") === activePage);
    });

    // Populate farmer & farm header info
    const farmerNameEl = document.getElementById("topbar-farmer-name");
    const farmNameEl = document.getElementById("topbar-farm-name");
    const farmLocationEl = document.getElementById("topbar-farm-location");
    const dateEl = document.getElementById("topbar-date");
    const avatarEl = document.getElementById("topbar-avatar");
    const chipNameEl = document.getElementById("topbar-chip-name");
    const sidebarFarmEl = document.getElementById("sidebar-farm-name");

    const displayName = (farm && farm.farmerName) || (user && user.farmerName) || "Farmer";
    const displayFarm = (farm && farm.farmName) || (user && user.farmName) || "My Farm";
    const displayLoc = (farm && farm.farmLocation) || (user && user.farmLocation) || "Location not set";

    if (farmerNameEl) farmerNameEl.textContent = displayName;
    if (farmNameEl) farmNameEl.textContent = displayFarm;
    if (farmLocationEl) farmLocationEl.textContent = displayLoc;
    if (dateEl) dateEl.textContent = formatCurrentDate();
    if (chipNameEl) chipNameEl.textContent = displayName;
    if (sidebarFarmEl) sidebarFarmEl.textContent = displayFarm;
    if (avatarEl) {
      const parts = displayName.trim().split(/\s+/);
      avatarEl.textContent = parts.slice(0, 2).map(function (p) { return p[0] ? p[0].toUpperCase() : ""; }).join("") || "F";
    }

    // Mobile sidebar drawer
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const openBtn = document.getElementById("menu-toggle-btn");
    const closeBtn = document.getElementById("sidebar-close-btn");

    const closeSidebar = function () {
      if (sidebar) sidebar.classList.remove("open");
      if (backdrop) backdrop.classList.remove("open");
    };

    if (openBtn && sidebar && backdrop) {
      openBtn.addEventListener("click", function () {
        sidebar.classList.add("open");
        backdrop.classList.add("open");
      });
    }
    if (closeBtn) closeBtn.addEventListener("click", closeSidebar);
    if (backdrop) backdrop.addEventListener("click", closeSidebar);

    // Logout button
    document.querySelectorAll("[data-action='logout']").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        if (window.AgroMQTT && typeof window.AgroMQTT.disconnect === "function") {
          window.AgroMQTT.disconnect();
        }
        window.AgroAuth.logout();
      });
    });

    // Sync MQTT status badge
    window.addEventListener("agrosathi:mqtt-status", function (e) {
      if (e.detail) {
        updateTopbarSensorStatus(e.detail.state, e.detail.label);
      }
    });

    return { session: session, user: user, farm: farm };
  }

  /* ------------------------------------------------------------------------
     Auto-init public header on landing page
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    if (document.querySelector(".site-header")) {
      initPublicHeader();
    }
  });

  window.AgroApp = {
    STORAGE_KEYS: STORAGE_KEYS,
    DEFAULT_THRESHOLDS: DEFAULT_THRESHOLDS,
    INVENTORY_CATEGORIES: INVENTORY_CATEGORIES,
    INVENTORY_UNITS: INVENTORY_UNITS,
    CATEGORY_SUGGESTIONS: CATEGORY_SUGGESTIONS,
    escapeHtml: escapeHtml,
    readJSON: readJSON,
    writeJSON: writeJSON,
    getFarmKey: getFarmKey,
    getInventoryKey: getInventoryKey,
    getActivityKey: getActivityKey,
    getThresholds: getThresholds,
    saveThresholds: saveThresholds,
    logActivity: logActivity,
    getRecentActivity: getRecentActivity,
    formatCurrentDate: formatCurrentDate,
    formatDateTime: formatDateTime,
    formatShortDate: formatShortDate,
    showToast: showToast,
    initDashboardShell: initDashboardShell,
    updateTopbarSensorStatus: updateTopbarSensorStatus,
    ICONS: ICONS
  };
})();
