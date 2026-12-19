/* ==========================================================================
   AgroSathi - Settings & MQTT Credentials Controller (settings.html)
   ========================================================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    const ctx = window.AgroApp.initDashboardShell("settings");
    if (!ctx) return;

    const farmerId = ctx.session.farmerId;
    const user = ctx.user;

    document.getElementById("settings-farmer-id").textContent = farmerId;
    document.getElementById("settings-email").textContent = (user && user.email) || "—";

    // Populate MQTT credentials form
    const creds = window.AgroMQTT.getStoredCredentials();
    const userInput = document.getElementById("mqtt-username");
    const passInput = document.getElementById("mqtt-password");
    const localChk = document.getElementById("mqtt-remember-local");

    if (creds) {
      userInput.value = creds.username || "";
      passInput.value = creds.password || "";
      localChk.checked = creds.source === "local";
    }

    document.getElementById("mqtt-creds-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const u = userInput.value.trim();
      const p = passInput.value;
      if (!u) {
        window.AgroApp.showToast("Username Required", "Enter a read-only HiveMQ username.", "error");
        return;
      }
      window.AgroMQTT.saveCredentials(u, p, localChk.checked);
      window.AgroApp.showToast("Credentials Saved", "Testing connection to HiveMQ Cloud…", "info");
      window.AgroMQTT.connect();
    });

    document.getElementById("mqtt-clear-btn").addEventListener("click", function () {
      userInput.value = "";
      passInput.value = "";
      localChk.checked = false;
      window.AgroMQTT.clearCredentials();
      window.AgroApp.showToast("Cleared", "Browser MQTT credentials removed.", "success");
    });

    // Populate Thresholds form
    function loadThresholds() {
      const th = window.AgroApp.getThresholds(farmerId);
      document.getElementById("th-soil-low").value = th.soilMoistureLow;
      document.getElementById("th-temp-high").value = th.tempHigh;
      document.getElementById("th-hum-high").value = th.humidityHigh;
      document.getElementById("th-tds-high").value = th.tdsHigh;
    }

    loadThresholds();

    document.getElementById("thresholds-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const next = {
        soilMoistureLow: Number(document.getElementById("th-soil-low").value),
        tempHigh: Number(document.getElementById("th-temp-high").value),
        humidityHigh: Number(document.getElementById("th-hum-high").value),
        tdsHigh: Number(document.getElementById("th-tds-high").value)
      };
      window.AgroApp.saveThresholds(farmerId, next);
      window.AgroApp.showToast("Thresholds Saved", "Updated farm condition limits.", "success");
    });

    document.getElementById("th-reset-btn").addEventListener("click", function () {
      window.AgroApp.saveThresholds(farmerId, window.AgroApp.DEFAULT_THRESHOLDS);
      loadThresholds();
      window.AgroApp.showToast("Defaults Restored", "Preliminary thresholds reset to defaults.", "info");
    });

    // Reflect current MQTT status on page load
    window.AgroMQTT.connect();
  });
})();
