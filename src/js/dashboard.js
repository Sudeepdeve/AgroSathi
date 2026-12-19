/* ==========================================================================
   AgroSathi - Overview Dashboard Controller (dashboard.html)
   ========================================================================== */

(function () {
  "use strict";

  let currentFarmerId = null;

  function setSensorDisplay(valId, unitId, badgeId, timeId, valueText, unitText, badgeText, badgeClass, timeText, isWaiting) {
    const valEl = document.getElementById(valId);
    const unitEl = document.getElementById(unitId);
    const badgeEl = document.getElementById(badgeId);
    const timeEl = document.getElementById(timeId);

    if (valEl) {
      valEl.textContent = valueText;
      valEl.classList.toggle("waiting", Boolean(isWaiting));
    }
    if (unitEl) unitEl.textContent = unitText || "";
    if (badgeEl) {
      badgeEl.textContent = badgeText;
      badgeEl.className = "badge " + (badgeClass || "badge-neutral");
    }
    if (timeEl && timeText !== undefined) {
      timeEl.textContent = timeText;
    }
  }

  function renderConditions(reading) {
    const listEl = document.getElementById("overview-condition-list");
    if (!listEl) return;

    const thresholds = window.AgroApp.getThresholds(currentFarmerId);
    const items = window.AgroMQTT.evaluateConditions(reading, thresholds);

    listEl.innerHTML = items
      .map(function (item) {
        const cls = item.level === "ok" ? "ok" : item.level === "warn" ? "warn" : item.level === "danger" ? "danger" : "";
        const icon =
          item.level === "ok"
            ? window.AgroApp.ICONS.ok
            : item.level === "warn" || item.level === "danger"
            ? window.AgroApp.ICONS.alert
            : window.AgroApp.ICONS.info;

        return (
          '<div class="condition-item ' + cls + '">' +
          icon +
          "<div><strong>" +
          window.AgroApp.escapeHtml(item.title) +
          "</strong><span>" +
          window.AgroApp.escapeHtml(item.message) +
          "</span></div></div>"
        );
      })
      .join("");
  }

  function renderInventorySummary() {
    const items = window.AgroApp.readJSON(window.AgroApp.getInventoryKey(currentFarmerId), []);
    const totalEl = document.getElementById("overview-total-items");
    const countTextEl = document.getElementById("overview-inv-count-text");
    if (totalEl) totalEl.textContent = String(items.length);
    if (countTextEl) countTextEl.textContent = String(items.length);

    const activityEl = document.getElementById("overview-activity-list");
    if (!activityEl) return;

    const recent = window.AgroApp.getRecentActivity(currentFarmerId, 5);
    if (!recent.length) {
      activityEl.innerHTML =
        '<div class="empty-state" style="padding: 20px 10px;">' +
        "<p style='margin-bottom:0;'>No recent inventory activity yet. Add items in My Inventory to see updates here.</p>" +
        "</div>";
      return;
    }

    activityEl.innerHTML = recent
      .map(function (act) {
        return (
          '<div class="activity-item">' +
          '<div class="activity-left">' +
          '<span class="activity-dot"></span>' +
          "<div><strong>" +
          window.AgroApp.escapeHtml(act.action) +
          (act.itemName ? " — " + window.AgroApp.escapeHtml(act.itemName) : "") +
          "</strong><small>" +
          window.AgroApp.escapeHtml(act.detail) +
          "</small></div>" +
          "</div>" +
          "<small>" +
          window.AgroApp.escapeHtml(window.AgroApp.formatDateTime(act.timestamp)) +
          "</small>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderTelemetry(reading, receivedAt) {
    const lastUpdateEl = document.getElementById("overview-last-update");
    const timeFormatted = receivedAt ? window.AgroApp.formatDateTime(receivedAt) : "—";
    if (lastUpdateEl) {
      lastUpdateEl.textContent = receivedAt ? timeFormatted : "Waiting…";
    }

    if (!reading) {
      renderConditions(null);
      return;
    }

    const th = window.AgroApp.getThresholds(currentFarmerId);

    // Temperature
    if (reading.temperature !== null) {
      const high = reading.temperature > th.tempHigh;
      setSensorDisplay(
        "ov-temp-val", "ov-temp-unit", "ov-temp-badge", "ov-temp-time",
        reading.temperature.toFixed(1), "°C",
        high ? "High" : "Normal",
        high ? "badge-danger" : "badge-success",
        timeFormatted, false
      );
    } else {
      setSensorDisplay("ov-temp-val", "ov-temp-unit", "ov-temp-badge", "ov-temp-time", "N/A", "", "Missing", "badge-neutral", timeFormatted, true);
    }

    // Humidity
    if (reading.humidity !== null) {
      const highHum = reading.humidity > th.humidityHigh;
      setSensorDisplay(
        "ov-hum-val", "ov-hum-unit", "ov-hum-badge", "ov-hum-time",
        reading.humidity.toFixed(0), "%",
        highHum ? "High" : "Normal",
        highHum ? "badge-warning" : "badge-success",
        timeFormatted, false
      );
    } else {
      setSensorDisplay("ov-hum-val", "ov-hum-unit", "ov-hum-badge", "ov-hum-time", "N/A", "", "Missing", "badge-neutral", timeFormatted, true);
    }

    // Soil Moisture
    const soilMetaEl = document.getElementById("ov-soil-meta");
    if (soilMetaEl) {
      soilMetaEl.textContent = "Raw value: " + (reading.soil_raw !== null ? reading.soil_raw : "N/A");
    }
    if (reading.soil_valid === false) {
      setSensorDisplay(
        "ov-soil-val", "ov-soil-unit", "ov-soil-badge", "ov-soil-time",
        "N/A", "", "Invalid", "badge-warning", timeFormatted, true
      );
    } else if (reading.soil_moisture !== null) {
      const dry = reading.soil_moisture < th.soilMoistureLow;
      setSensorDisplay(
        "ov-soil-val", "ov-soil-unit", "ov-soil-badge", "ov-soil-time",
        reading.soil_moisture.toFixed(2), "%",
        dry ? "Low" : "Optimal",
        dry ? "badge-warning" : "badge-success",
        timeFormatted, false
      );
    } else {
      setSensorDisplay("ov-soil-val", "ov-soil-unit", "ov-soil-badge", "ov-soil-time", "N/A", "", "Missing", "badge-neutral", timeFormatted, true);
    }

    // TDS (Raw uncalibrated value)
    if (reading.tds_raw !== null) {
      const highTds = reading.tds_raw > th.tdsHigh;
      setSensorDisplay(
        "ov-tds-val", "ov-tds-unit", "ov-tds-badge", "ov-tds-time",
        String(reading.tds_raw), "raw",
        highTds ? "Elevated" : "Normal",
        highTds ? "badge-warning" : "badge-info",
        timeFormatted, false
      );
    } else {
      setSensorDisplay("ov-tds-val", "ov-tds-unit", "ov-tds-badge", "ov-tds-time", "N/A", "", "Missing", "badge-neutral", timeFormatted, true);
    }

    // Pump
    if (reading.pump !== null) {
      const isOn = reading.pump === "ON";
      setSensorDisplay(
        "ov-pump-val", null, "ov-pump-badge", "ov-pump-time",
        reading.pump, "",
        isOn ? "Running" : "Idle",
        isOn ? "badge-success" : "badge-neutral",
        timeFormatted, false
      );
    } else {
      setSensorDisplay("ov-pump-val", null, "ov-pump-badge", "ov-pump-time", "N/A", "", "Missing", "badge-neutral", timeFormatted, true);
    }

    // Fan
    if (reading.fan !== null) {
      const isOn = reading.fan === "ON";
      setSensorDisplay(
        "ov-fan-val", null, "ov-fan-badge", "ov-fan-time",
        reading.fan, "",
        isOn ? "Running" : "Idle",
        isOn ? "badge-success" : "badge-neutral",
        timeFormatted, false
      );
    } else {
      setSensorDisplay("ov-fan-val", null, "ov-fan-badge", "ov-fan-time", "N/A", "", "Missing", "badge-neutral", timeFormatted, true);
    }

    renderConditions(reading);
  }

  document.addEventListener("DOMContentLoaded", function () {
    const ctx = window.AgroApp.initDashboardShell("overview");
    if (!ctx) return;

    currentFarmerId = ctx.session.farmerId;
    renderInventorySummary();
    renderConditions(null);

    const noteEl = document.getElementById("overview-mqtt-note");
    window.addEventListener("agrosathi:mqtt-status", function (e) {
      if (noteEl && e.detail && e.detail.detail) {
        noteEl.textContent = e.detail.detail;
      }
    });

    window.addEventListener("agrosathi:mqtt-data", function (e) {
      if (e.detail) {
        renderTelemetry(e.detail.reading, e.detail.receivedAt);
      }
    });

    window.AgroMQTT.connect();
  });
})();
