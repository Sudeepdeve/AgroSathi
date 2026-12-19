(function () {
  'use strict';

  AgroUI.renderHeader();
  AgroUI.renderFooter();

  const statusEl = document.getElementById('mon-pub-status');
  const ctaEl = document.getElementById('mon-pub-cta');

  (async function init() {
    const sess = await AgroAuth.hydrateNavAuth();
    if (!sess?.user) return;

    try {
      const [blynk, devices] = await Promise.all([
        AgroAPI.get('/monitoring/blynk_status.php'),
        AgroAPI.get('/monitoring/devices.php'),
      ]);

      const info = blynk.data;
      const devList = devices.data || [];

      if (info?.demo_mode) {
        statusEl.innerHTML = `<div class="alert alert-warning mb-4"><strong>DEMO MODE ACTIVE:</strong> ${AgroUI.esc(info.note)} Simulated syncs are always tagged <code>source = "demo"</code> and never presented as live hardware readings.</div>`;
      } else {
        statusEl.innerHTML = `<div class="alert alert-success mb-4"><strong>LIVE BLYNK MODE:</strong> Server-side Blynk Cloud integration is configured (tokens remain hidden on server).</div>`;
      }

      ctaEl.style.textAlign = 'left';
      if (devList.length === 0) {
        ctaEl.innerHTML = `
          <h3>Welcome, ${AgroUI.esc(sess.user.full_name)}!</h3>
          <p class="text-muted mb-3">You haven't registered any IoT devices yet. Open your Dashboard Monitoring console to register your first sensor node.</p>
          <a href="dashboard.html#monitoring" class="btn btn-primary">Register IoT Device →</a>
        `;
      } else {
        ctaEl.innerHTML = `
          <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
            <h3 style="margin:0;">Your Registered Devices (${devList.length})</h3>
            <a href="dashboard.html#monitoring" class="btn btn-primary btn-sm">Open Charts &amp; Controls →</a>
          </div>
          <div class="grid-3">
            ${devList.map((d) => `
              <div class="card" style="padding:14px;">
                <div class="flex justify-between items-center gap-2 mb-2">
                  <strong>${AgroUI.esc(d.device_name)}</strong>
                  ${AgroUI.statusBadge(d.status)}
                </div>
                <div class="text-sm text-muted">UID: ${AgroUI.esc(d.device_uid)}</div>
                <div class="text-sm text-muted">Source: ${AgroUI.esc(d.data_source)} · Readings: ${AgroUI.esc(d.reading_count)}</div>
                <div class="text-sm text-muted">Last seen: ${AgroUI.formatDate(d.last_seen_at)}</div>
              </div>
            `).join('')}
          </div>
        `;
      }
    } catch (err) {
      statusEl.innerHTML = `<div class="alert alert-error mb-4">${AgroUI.esc(err.message)}</div>`;
    }
  })();
})();
