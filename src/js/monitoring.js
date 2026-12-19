/* ==========================================================================
   AgroSathi - Live Monitoring Controller (monitoring.html)
   Subscribes to HiveMQ Cloud WSS and renders real-time ESP32 readings + chart.
   Never fabricates sensor readings or historical chart points.
   ========================================================================== */

(function () {
  "use strict";

  let currentFarmerId = null;

  function setCard(valId, unitId, badgeId, timeId, valueText, unitText, badgeText, badgeClass, timeText, isWaiting) {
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
    const listEl = document.getElementById("mon-condition-list");
    if (!listEl) return;

    const th = window.AgroApp.getThresholds(currentFarmerId);
    const items = window.AgroMQTT.evaluateConditions(reading, th);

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

  /* ------------------------------------------------------------------------
     Lightweight Canvas Line Chart (ONLY plots actual received session readings)
     ------------------------------------------------------------------------ */
  function renderLiveChart(history) {
    const emptyEl = document.getElementById("mon-chart-empty");
    const canvas = document.getElementById("mon-live-chart");
    const countBadge = document.getElementById("mon-chart-badge");

    if (countBadge) {
      countBadge.textContent = history.length + (history.length === 1 ? " reading" : " readings");
    }

    if (!canvas || !emptyEl) return;
    if (history.length < 2) {
      emptyEl.style.display = "block";
      canvas.style.display = "none";
      return;
    }

    emptyEl.style.display = "none";
    canvas.style.display = "block";

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth || 560;
    const height = 240;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 28, right: 18, bottom: 30, left: 42 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    // Grid lines (0 to 100 scale covers °C, %, Soil Moisture %)
    ctx.strokeStyle = "#e6f0ea";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#657c70";
    ctx.font = "11px Inter, sans-serif";

    [0, 25, 50, 75, 100].forEach(function (tick) {
      const y = pad.top + plotH - (tick / 100) * plotH;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillText(String(tick), 8, y + 4);
    });

    function drawSeries(key, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      let started = false;
      history.forEach(function (pt, idx) {
        const val = pt[key];
        if (val === null || val === undefined) return;
        const clamped = Math.max(0, Math.min(100, val));
        const x = pad.left + (idx / (history.length - 1)) * plotW;
        const y = pad.top + plotH - (clamped / 100) * plotH;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    drawSeries("temperature", "#d97706");
    drawSeries("humidity", "#0284c7");
    drawSeries("soil_moisture", "#15803d");

    // Legend
    const legend = [
      { label: "Temp (°C)", color: "#d97706" },
      { label: "Humidity (%)", color: "#0284c7" },
      { label: "Soil (%)", color: "#15803d" }
    ];
    let lx = pad.left;
    legend.forEach(function (item) {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, 8, 10, 10);
      ctx.fillStyle = "#41594d";
      ctx.fillText(item.label, lx + 15, 17);
      lx += 98;
    });
  }

  function renderTelemetry(detail) {
    const reading = detail.reading;
    const raw = detail.raw;
    const receivedAt = detail.receivedAt;
    const timeFormatted = receivedAt ? window.AgroApp.formatDateTime(receivedAt) : "No message yet";

    const msgCountEl = document.getElementById("mon-msg-count");
    if (msgCountEl) {
      msgCountEl.textContent = detail.messageCount + " received (Last: " + timeFormatted + ")";
    }

    const th = window.AgroApp.getThresholds(currentFarmerId);

    if (reading.temperature !== null) {
      const high = reading.temperature > th.tempHigh;
      setCard(
        "mon-temp-val", "mon-temp-unit", "mon-temp-badge", "mon-temp-time",
        reading.temperature.toFixed(1), "°C",
        high ? "Warning" : "Normal",
        high ? "badge-danger" : "badge-success",
        "Updated " + timeFormatted, false
      );
    } else {
      setCard("mon-temp-val", "mon-temp-unit", "mon-temp-badge", "mon-temp-time", "N/A", "", "Missing", "badge-neutral", "Updated " + timeFormatted, true);
    }

    if (reading.humidity !== null) {
      const high = reading.humidity > th.humidityHigh;
      setCard(
        "mon-hum-val", "mon-hum-unit", "mon-hum-badge", "mon-hum-time",
        reading.humidity.toFixed(0), "%",
        high ? "High" : "Normal",
        high ? "badge-warning" : "badge-success",
        "Updated " + timeFormatted, false
      );
    } else {
      setCard("mon-hum-val", "mon-hum-unit", "mon-hum-badge", "mon-hum-time", "N/A", "", "Missing", "badge-neutral", "Updated " + timeFormatted, true);
    }

    const soilRawEl = document.getElementById("mon-soil-raw");
    if (soilRawEl) {
      soilRawEl.textContent =
        "Raw: " + (reading.soil_raw !== null ? reading.soil_raw : "N/A") +
        " | Valid: " + (reading.soil_valid !== null ? String(reading.soil_valid) : "N/A");
    }

    if (reading.soil_valid === false) {
      setCard(
        "mon-soil-val", "mon-soil-unit", "mon-soil-badge", "mon-soil-time",
        "N/A", "", "Invalid", "badge-warning", "Updated " + timeFormatted, true
      );
    } else if (reading.soil_moisture !== null) {
      const dry = reading.soil_moisture < th.soilMoistureLow;
      setCard(
        "mon-soil-val", "mon-soil-unit", "mon-soil-badge", "mon-soil-time",
        reading.soil_moisture.toFixed(2), "%",
        dry ? "Low" : "Normal",
        dry ? "badge-warning" : "badge-success",
        "Updated " + timeFormatted, false
      );
    } else {
      setCard("mon-soil-val", "mon-soil-unit", "mon-soil-badge", "mon-soil-time", "N/A", "", "Missing", "badge-neutral", "Updated " + timeFormatted, true);
    }

    if (reading.tds_raw !== null) {
      const highTds = reading.tds_raw > th.tdsHigh;
      setCard(
        "mon-tds-val", "mon-tds-unit", "mon-tds-badge", "mon-tds-time",
        String(reading.tds_raw), "raw",
        highTds ? "Elevated" : "Normal",
        highTds ? "badge-warning" : "badge-info",
        "Updated " + timeFormatted, false
      );
    } else {
      setCard("mon-tds-val", "mon-tds-unit", "mon-tds-badge", "mon-tds-time", "N/A", "", "Missing", "badge-neutral", "Updated " + timeFormatted, true);
    }

    if (reading.pump !== null) {
      const on = reading.pump === "ON";
      setCard(
        "mon-pump-val", null, "mon-pump-badge", "mon-pump-time",
        reading.pump, "",
        on ? "Active" : "OFF",
        on ? "badge-success" : "badge-neutral",
        "Updated " + timeFormatted, false
      );
    } else {
      setCard("mon-pump-val", null, "mon-pump-badge", "mon-pump-time", "N/A", "", "Missing", "badge-neutral", "Updated " + timeFormatted, true);
    }

    if (reading.fan !== null) {
      const on = reading.fan === "ON";
      setCard(
        "mon-fan-val", null, "mon-fan-badge", "mon-fan-time",
        reading.fan, "",
        on ? "Active" : "OFF",
        on ? "badge-success" : "badge-neutral",
        "Updated " + timeFormatted, false
      );
    } else {
      setCard("mon-fan-val", null, "mon-fan-badge", "mon-fan-time", "N/A", "", "Missing", "badge-neutral", "Updated " + timeFormatted, true);
    }

    const rawJsonEl = document.getElementById("mon-raw-json");
    const rawTsEl = document.getElementById("mon-raw-timestamp");
    if (rawJsonEl) rawJsonEl.textContent = JSON.stringify(raw, null, 2);
    if (rawTsEl) {
      rawTsEl.textContent = timeFormatted;
      rawTsEl.className = "badge badge-success";
    }

    renderConditions(reading);
    renderLiveChart(detail.history || []);
  }

  document.addEventListener("DOMContentLoaded", function () {
    const ctx = window.AgroApp.initDashboardShell("monitoring");
    if (!ctx) return;
    currentFarmerId = ctx.session.farmerId;

    const th = window.AgroApp.getThresholds(currentFarmerId);
    const tempLim = document.getElementById("mon-temp-limit");
    const humLim = document.getElementById("mon-hum-limit");
    if (tempLim) tempLim.textContent = "Limit: ≤ " + th.tempHigh + " °C";
    if (humLim) humLim.textContent = "Limit: ≤ " + th.humidityHigh + "%";

    renderConditions(null);

    const statusDetailEl = document.getElementById("mon-status-detail");
    window.addEventListener("agrosathi:mqtt-status", function (e) {
      if (statusDetailEl && e.detail && e.detail.detail) {
        statusDetailEl.textContent = e.detail.detail;
      }
    });

    window.addEventListener("agrosathi:mqtt-data", function (e) {
      if (e.detail) {
        renderTelemetry(e.detail);
      }
    });

    window.addEventListener("agrosathi:mqtt-error", function (e) {
      if (e.detail && e.detail.message) {
        window.AgroApp.showToast("MQTT Notice", e.detail.message, "warning");
      }
    });

    const reconnectBtn = document.getElementById("mon-reconnect-btn");
    if (reconnectBtn) {
      reconnectBtn.addEventListener("click", function () {
        window.AgroMQTT.connect();
      });
    }

    window.AgroMQTT.connect();
  });
})();
