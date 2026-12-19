/* ==========================================================================
   AgroSathi - My Farm Profile Controller (farm.html)
   ========================================================================== */

(function () {
  "use strict";

  let currentFarmerId = null;

  function renderProfile(profile) {
    if (!profile) return;

    document.getElementById("farm-hero-name").textContent = profile.farmName || "My Farm";
    document.getElementById("farm-hero-subtitle").textContent =
      (profile.farmLocation || "Location not set") + " • " + (profile.farmSize || "Size not set") + " • " + (profile.farmType || "Farm");
    document.getElementById("farm-hero-id").textContent = profile.farmerId || currentFarmerId;
    document.getElementById("farm-updated-at").textContent = window.AgroApp.formatDateTime(profile.updatedAt);

    document.getElementById("view-farmer-name").textContent = profile.farmerName || "—";
    document.getElementById("view-farm-name").textContent = profile.farmName || "—";
    document.getElementById("view-farm-location").textContent = profile.farmLocation || "—";
    document.getElementById("view-farm-size").textContent = profile.farmSize || "—";
    document.getElementById("view-farm-type").textContent = profile.farmType || "—";
    document.getElementById("view-crop-info").textContent = profile.cropInfo || "Not specified";
    document.getElementById("view-farm-desc").textContent =
      profile.description || "No farm description added yet.";

    // Populate edit form
    document.getElementById("edit-farmer-name").value = profile.farmerName || "";
    document.getElementById("edit-farm-name").value = profile.farmName || "";
    document.getElementById("edit-farm-location").value = profile.farmLocation || "";
    document.getElementById("edit-farm-size").value = profile.farmSize || "";
    document.getElementById("edit-farm-type").value = profile.farmType || "Greenhouse";
    document.getElementById("edit-crop-info").value = profile.cropInfo || "";
    document.getElementById("edit-farm-desc").value = profile.description || "";

    // Sync topbar and sidebar pill
    const sbFarm = document.getElementById("sidebar-farm-name");
    const tbFarm = document.getElementById("topbar-farm-name");
    const tbLoc = document.getElementById("topbar-farm-location");
    const tbChip = document.getElementById("topbar-chip-name");
    if (sbFarm) sbFarm.textContent = profile.farmName || "My Farm";
    if (tbFarm) tbFarm.textContent = profile.farmName || "My Farm";
    if (tbLoc) tbLoc.textContent = profile.farmLocation || "—";
    if (tbChip) tbChip.textContent = profile.farmerName || "Farmer";
  }

  document.addEventListener("DOMContentLoaded", function () {
    const ctx = window.AgroApp.initDashboardShell("farm");
    if (!ctx) return;

    currentFarmerId = ctx.session.farmerId;
    renderProfile(window.AgroAuth.getFarmProfile(currentFarmerId));

    const form = document.getElementById("farm-edit-form");
    const resetBtn = document.getElementById("farm-reset-btn");

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        renderProfile(window.AgroAuth.getFarmProfile(currentFarmerId));
        window.AgroApp.showToast("Reverted", "Form reset to last saved farm profile.", "info");
      });
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const nextProfile = {
          farmerName: document.getElementById("edit-farmer-name").value.trim(),
          farmName: document.getElementById("edit-farm-name").value.trim(),
          farmLocation: document.getElementById("edit-farm-location").value.trim(),
          farmSize: document.getElementById("edit-farm-size").value.trim(),
          farmType: document.getElementById("edit-farm-type").value.trim(),
          cropInfo: document.getElementById("edit-crop-info").value.trim(),
          description: document.getElementById("edit-farm-desc").value.trim()
        };

        if (!nextProfile.farmerName || !nextProfile.farmName || !nextProfile.farmLocation || !nextProfile.farmSize) {
          window.AgroApp.showToast("Missing Fields", "Please fill in all required farm fields.", "error");
          return;
        }

        const saved = window.AgroAuth.saveFarmProfile(currentFarmerId, nextProfile);
        window.AgroApp.logActivity(currentFarmerId, "Updated Farm Profile", saved.farmName, saved.farmLocation);
        renderProfile(saved);
        window.AgroApp.showToast("Farm Profile Saved", "Your farm information has been updated in localStorage.", "success");
      });
    }
  });
})();
