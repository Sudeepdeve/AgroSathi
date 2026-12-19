/* ============================================================
   AgroSathi Live Monitoring & Blynk IoT Integration Module
   Reads config from js/blynk-config.js (AGRO_BLYNK_CONFIG).
   Clearly separates SIMULATED DEMO MODE from REAL API MODE.
   ============================================================ */

(function (global) {
  'use strict';

  const cfg = global.AGRO_BLYNK_CONFIG;

  const SENSORS = [
    { key: 'soilMoisture', name: 'Soil Moisture', unit: '%', min: 0, max: 100, icon: 'droplets', cls: '', pinKey: 'soilMoisture' },
    { key: 'temperature', name: 'Temperature', unit: '°C', min: 0, max: 50, icon: 'thermometer', cls: 'temp', pinKey: 'temperature' },
    { key: 'humidity', name: 'Humidity', unit: '%', min: 0, max: 100, icon: 'cloud-rain', cls: 'hum', pinKey: 'humidity' },
    { key: 'soilPh', name: 'Soil pH', unit: 'pH', min: 0, max: 14, icon: 'flask-conical', cls: 'ph', pinKey: 'soilPh' },
    { key: 'waterLevel', name: 'Water Level', unit: '%', min: 0, max: 100, icon: 'waves', cls: 'water', pinKey: 'waterLevel' },
    { key: 'lightIntensity', name: 'Light Intensity', unit: 'lux', min: 0, max: 1000, icon: 'sun', cls: 'light', pinKey: 'lightIntensity' }
  ];

  let state = {
    mode: 'demo', // 'demo' | 'api'
    running: true,
    timerId: null,
    lastUpdated: null,
    connectionStatus: 'Simulated Demo Stream Active',
    current: {
      soilMoisture: 56,
      temperature: 25.4,
      humidity: 62,
      soilPh: 6.5,
      waterLevel: 74,
      lightIntensity: 680
    },
    previous: {
      soilMoisture: 55,
      temperature: 25.1,
      humidity: 63,
      soilPh: 6.5,
      waterLevel: 75,
      lightIntensity: 670
    },
    history: {
      labels: [],
      soilMoisture: [],
      temperature: [],
      humidity: [],
      waterLevel: []
    },
    events: []
  };

  let charts = {};

  function timeLabel() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function seedHistory() {
    const now = Date.now();
    state.history = { labels: [], soilMoisture: [], temperature: [], humidity: [], waterLevel: [] };
    for (let i = 7; i >= 0; i--) {
      const t = new Date(now - i * 4000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      state.history.labels.push(t);
      state.history.soilMoisture.push(Number((52 + Math.sin(i * 0.7) * 6 + Math.random() * 4).toFixed(1)));
      state.history.temperature.push(Number((24.2 + Math.cos(i * 0.5) * 2.2 + Math.random() * 0.9).toFixed(1)));
      state.history.humidity.push(Number((60 + Math.sin(i * 0.4) * 5 + Math.random() * 3).toFixed(1)));
      state.history.waterLevel.push(Number((76 - i * 0.4 + Math.random() * 2).toFixed(1)));
    }
    state.current.soilMoisture = state.history.soilMoisture[state.history.soilMoisture.length - 1];
    state.current.temperature = state.history.temperature[state.history.temperature.length - 1];
    state.current.humidity = state.history.humidity[state.history.humidity.length - 1];
    state.current.waterLevel = state.history.waterLevel[state.history.waterLevel.length - 1];
    state.lastUpdated = new Date();
  }

  function addEvent(severity, title, message) {
    state.events.unshift({
      time: timeLabel(),
      severity, // 'ok' | 'warning' | 'danger'
      title,
      message
    });
    state.events = state.events.slice(0, 12);
  }

  /* ---------- Status Evaluation ---------- */
  function evaluateSensor(key, val) {
    const th = cfg.thresholds;
    if (key === 'soilMoisture') {
      if (val < 25) return { level: 'danger', label: 'Very Dry' };
      if (val < th.soilMoistureLow) return { level: 'warning', label: 'Low Moisture' };
      if (val > th.soilMoistureHigh) return { level: 'warning', label: 'Too Wet' };
      return { level: 'ok', label: 'Optimal' };
    }
    if (key === 'temperature') {
      if (val >= 36) return { level: 'danger', label: 'High Heat' };
      if (val > th.temperatureHigh) return { level: 'warning', label: 'Warm Alert' };
      if (val < th.temperatureLow) return { level: 'warning', label: 'Cold Alert' };
      return { level: 'ok', label: 'Normal' };
    }
    if (key === 'humidity') {
      if (val > th.humidityHigh) return { level: 'warning', label: 'High Humidity' };
      if (val < th.humidityLow) return { level: 'warning', label: 'Dry Air' };
      return { level: 'ok', label: 'Balanced' };
    }
    if (key === 'soilPh') {
      if (val < th.soilPhLow) return { level: 'warning', label: 'Acidic' };
      if (val > th.soilPhHigh) return { level: 'warning', label: 'Alkaline' };
      return { level: 'ok', label: 'Healthy pH' };
    }
    if (key === 'waterLevel') {
      if (val < 15) return { level: 'danger', label: 'Critical Low' };
      if (val < th.waterLevelLow) return { level: 'warning', label: 'Low Tank' };
      return { level: 'ok', label: 'Sufficient' };
    }
    if (key === 'lightIntensity') {
      if (val < th.lightIntensityLow) return { level: 'warning', label: 'Low Light' };
      return { level: 'ok', label: 'Good Light' };
    }
    return { level: 'ok', label: 'Normal' };
  }

  /* ---------- Generate Simulated Demo Reading ---------- */
  function generateDemoReading() {
    state.previous = { ...state.current };
    const drift = (val, step, min, max, decimals = 1) =>
      Number(clamp(val + (Math.random() - 0.48) * step, min, max).toFixed(decimals));

    state.current = {
      soilMoisture: drift(state.current.soilMoisture, 9, 18, 88, 1),
      temperature: drift(state.current.temperature, 2.4, 15, 37, 1),
      humidity: drift(state.current.humidity, 7, 30, 92, 1),
      soilPh: drift(state.current.soilPh, 0.3, 5.1, 7.9, 2),
      waterLevel: drift(state.current.waterLevel, 8, 12, 98, 1),
      lightIntensity: drift(state.current.lightIntensity, 120, 120, 960, 0)
    };
    state.lastUpdated = new Date();
    pushHistory(state.current);
    state.connectionStatus = 'DEMO MODE — Simulated Sensor Readings (No physical hardware connected)';

    // Log notable threshold events
    const sm = evaluateSensor('soilMoisture', state.current.soilMoisture);
    const tp = evaluateSensor('temperature', state.current.temperature);
    const wl = evaluateSensor('waterLevel', state.current.waterLevel);
    if (sm.level !== 'ok') addEvent(sm.level, 'Low Soil Moisture', `Simulated moisture dropped to ${state.current.soilMoisture}%.`);
    else if (tp.level !== 'ok') addEvent(tp.level, 'Temperature Alert', `Simulated temperature reached ${state.current.temperature}°C.`);
    else if (wl.level !== 'ok') addEvent(wl.level, 'Water Tank Alert', `Simulated tank level at ${state.current.waterLevel}%.`);
    else addEvent('ok', 'Demo Reading Updated', `Moisture ${state.current.soilMoisture}% • Temp ${state.current.temperature}°C • pH ${state.current.soilPh}`);
  }

  /* ---------- Fetch Real Sensor Values from Blynk Cloud API ---------- */
  async function fetchBlynkReadings() {
    if (!cfg || !cfg.isConfigured()) {
      const msg = 'API configuration missing: Placeholder token detected in js/blynk-config.js. Real tokens must be kept behind a secure backend proxy in production.';
      state.connectionStatus = msg;
      addEvent('warning', 'Blynk Token Missing', 'Switched idle in API Mode — configure a secure proxy or return to Demo Mode.');
      updateStatusBanner('error', 'API CONFIG MISSING', msg);
      return false;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), cfg.requestTimeoutMs || 6000);

    try {
      const entries = await Promise.all(
        Object.entries(cfg.virtualPins).map(async ([sensorKey, pin]) => {
          const url = cfg.buildPinUrl(pin);
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status} on ${pin}`);
          const text = await res.text();
          const num = parseFloat(text);
          if (Number.isNaN(num)) throw new Error(`Invalid number from ${pin}: "${text}"`);
          return [sensorKey, num];
        })
      );
      clearTimeout(timeout);

      state.previous = { ...state.current };
      entries.forEach(([k, v]) => {
        state.current[k] = v;
      });
      state.lastUpdated = new Date();
      pushHistory(state.current);
      state.connectionStatus = 'Connected to Blynk IoT Cloud API (Live Readings)';
      addEvent('ok', 'Blynk API Sync', 'Successfully fetched live sensor telemetry from configured virtual pins.');
      updateStatusBanner('api', 'API CONNECTED', state.connectionStatus);
      return true;
    } catch (err) {
      clearTimeout(timeout);
      const errMsg = `Blynk API connection error (${err.message}). Verify network, CORS/backend proxy, and virtual pin settings.`;
      state.connectionStatus = errMsg;
      addEvent('danger', 'API Connection Error', errMsg);
      updateStatusBanner('error', 'API ERROR', errMsg);
      return false;
    }
  }

  function pushHistory(reading) {
    state.history.labels.push(timeLabel());
    state.history.soilMoisture.push(reading.soilMoisture);
    state.history.temperature.push(reading.temperature);
    state.history.humidity.push(reading.humidity);
    state.history.waterLevel.push(reading.waterLevel);

    const maxPts = 12;
    if (state.history.labels.length > maxPts) {
      state.history.labels.shift();
      state.history.soilMoisture.shift();
      state.history.temperature.shift();
      state.history.humidity.shift();
      state.history.waterLevel.shift();
    }
  }

  /* ---------- UI Rendering ---------- */
  function updateStatusBanner(kind, badgeText, message) {
    const badge = document.getElementById('monitor-mode-badge');
    const banner = document.getElementById('monitor-api-banner');
    const bannerText = document.getElementById('monitor-api-banner-text');

    if (badge) {
      badge.className = 'live-mode-badge ' + kind;
      badge.innerHTML = `<span class="pulse-dot" style="background:${kind === 'error' ? '#FCA5A5' : kind === 'api' ? '#4ADE80' : '#A3E635'}"></span> ${badgeText}`;
    }
    if (banner && bannerText) {
      banner.className = 'callout mb-3 ' + (kind === 'error' ? 'callout-danger' : kind === 'api' ? 'callout-success' : 'callout-warning');
      bannerText.innerHTML = message;
    }
  }

  function renderSensorCards() {
    const grid = document.getElementById('sensor-cards-grid');
    if (!grid) return;
    const esc = global.AgroUI.escapeHtml;

    grid.innerHTML = SENSORS.map((s) => {
      const val = state.current[s.key];
      const prev = state.previous[s.key];
      const diff = Number((val - prev).toFixed(s.key === 'soilPh' ? 2 : 1));
      const ev = evaluateSensor(s.key, val);
      const pct = clamp(((val - s.min) / (s.max - s.min)) * 100, 4, 100);
      const badgeCls = ev.level === 'danger' ? 'badge-red' : ev.level === 'warning' ? 'badge-amber' : 'badge-green';
      const trendCls = diff > 0 ? 'up' : diff < 0 ? 'down' : '';
      const trendIcon = diff > 0 ? 'trending-up' : diff < 0 ? 'trending-down' : 'minus';
      const pin = cfg?.virtualPins?.[s.pinKey] || '--';

      return `
        <article class="sensor-card status-${ev.level}">
          <div class="sensor-top">
            <div class="sensor-title-wrap">
              <div class="sensor-icon ${s.cls}"><i data-lucide="${s.icon}"></i></div>
              <div>
                <div class="sensor-name">${esc(s.name)}</div>
                <div class="sensor-pin">Blynk Pin: ${esc(pin)} • ${state.mode === 'demo' ? 'SIMULATED' : 'API'}</div>
              </div>
            </div>
            <span class="badge ${badgeCls}">${esc(ev.label)}</span>
          </div>
          <div class="sensor-value-row">
            <div class="sensor-value">${val}<span class="sensor-unit">${esc(s.unit)}</span></div>
            <div class="sensor-trend ${trendCls}">
              <i data-lucide="${trendIcon}" style="width:13px;height:13px;"></i>
              ${diff > 0 ? '+' : ''}${diff}
            </div>
          </div>
          <div class="sensor-range-bar">
            <div class="sensor-range-fill ${ev.level === 'ok' ? '' : ev.level}" style="width:${pct.toFixed(0)}%"></div>
          </div>
          <div class="sensor-foot">
            <span>Min: ${s.min}${esc(s.unit)}</span>
            <span>Max: ${s.max}${esc(s.unit)}</span>
          </div>
        </article>
      `;
    }).join('');

    global.AgroUI.refreshIcons();
  }

  function renderLiveDetection() {
    const cardsWrap = document.getElementById('live-detection-cards');
    const logWrap = document.getElementById('live-event-list');
    const updatedEl = document.getElementById('live-last-updated');
    const esc = global.AgroUI.escapeHtml;

    if (updatedEl && state.lastUpdated) {
      updatedEl.textContent = state.lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    if (cardsWrap) {
      const sm = evaluateSensor('soilMoisture', state.current.soilMoisture);
      const tp = evaluateSensor('temperature', state.current.temperature);
      const wl = evaluateSensor('waterLevel', state.current.waterLevel);
      const ph = evaluateSensor('soilPh', state.current.soilPh);
      const allNormal = sm.level === 'ok' && tp.level === 'ok' && wl.level === 'ok' && ph.level === 'ok';

      const items = [
        {
          level: sm.level,
          icon: 'droplets',
          title: sm.level === 'ok' ? 'Soil Condition Normal' : 'Low Moisture Warning',
          desc: sm.level === 'ok'
            ? `Current moisture (${state.current.soilMoisture}%) is within healthy crop range.`
            : `Moisture is ${state.current.soilMoisture}%. Consider irrigation review (simulated).`
        },
        {
          level: tp.level,
          icon: 'thermometer',
          title: tp.level === 'ok' ? 'Temperature Normal' : 'High Temperature Warning',
          desc: tp.level === 'ok'
            ? `Ambient temperature (${state.current.temperature}°C) is suitable for most crops.`
            : `Temperature reached ${state.current.temperature}°C. Monitor shade & ventilation.`
        },
        {
          level: wl.level,
          icon: 'waves',
          title: wl.level === 'ok' ? 'Water Tank Healthy' : 'Water Level Warning',
          desc: wl.level === 'ok'
            ? `Tank reserve at ${state.current.waterLevel}% — ready for scheduled drip cycles.`
            : `Tank level dropped to ${state.current.waterLevel}%. Refill recommended.`
        },
        {
          level: allNormal ? 'ok' : 'warning',
          icon: allNormal ? 'shield-check' : 'alert-triangle',
          title: allNormal ? 'Overall Farm Condition: Normal' : 'Attention Required',
          desc: allNormal
            ? 'All monitored sensor thresholds are currently inside safe target bands.'
            : 'One or more demo readings crossed warning thresholds. Inspect cards above.'
        }
      ];

      cardsWrap.innerHTML = items.map((it) => `
        <div class="detection-item ${it.level}">
          <div class="detection-dot-icon"><i data-lucide="${it.icon}"></i></div>
          <div>
            <h4>${esc(it.title)}</h4>
            <p>${esc(it.desc)}</p>
          </div>
        </div>
      `).join('');
    }

    if (logWrap) {
      logWrap.innerHTML = state.events.map((ev) => {
        const badgeCls = ev.severity === 'danger' ? 'badge-red' : ev.severity === 'warning' ? 'badge-amber' : 'badge-green';
        return `
          <div class="event-row">
            <span class="badge ${badgeCls}" style="flex-shrink:0;">${esc(ev.severity.toUpperCase())}</span>
            <div style="flex:1;">
              <strong style="display:block; font-size:0.83rem; color:var(--primary);">${esc(ev.title)}</strong>
              <span style="color:var(--text-secondary); font-size:0.79rem;">${esc(ev.message)}</span>
            </div>
            <span class="event-time">${esc(ev.time)}</span>
          </div>
        `;
      }).join('');
    }

    global.AgroUI.refreshIcons();
  }

  /* ---------- Chart.js Initialization & Updates ---------- */
  function initCharts() {
    if (typeof global.Chart === 'undefined') {
      document.querySelectorAll('.chart-canvas-wrap').forEach((w) => {
        w.innerHTML = '<div class="empty-state" style="padding:28px;">Chart.js CDN unavailable offline. Sensor cards still update live.</div>';
      });
      return;
    }

    const commonOpts = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 350 },
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#64776B', font: { size: 11 } } },
        y: { grid: { color: 'rgba(20,83,45,0.08)' }, ticks: { color: '#64776B', font: { size: 11 } } }
      }
    };

    const makeLine = (id, label, color, bg, dataArr, min, max) => {
      const ctx = document.getElementById(id);
      if (!ctx) return null;
      return new global.Chart(ctx, {
        type: 'line',
        data: {
          labels: [...state.history.labels],
          datasets: [{
            label,
            data: [...dataArr],
            borderColor: color,
            backgroundColor: bg,
            fill: true,
            tension: 0.35,
            pointRadius: 3,
            borderWidth: 2.5
          }]
        },
        options: {
          ...commonOpts,
          scales: {
            ...commonOpts.scales,
            y: { ...commonOpts.scales.y, suggestedMin: min, suggestedMax: max }
          }
        }
      });
    };

    charts.soil = makeLine('chart-soil-moisture', 'Soil Moisture (%)', '#14532D', 'rgba(34,197,94,0.16)', state.history.soilMoisture, 0, 100);
    charts.temp = makeLine('chart-temperature', 'Temperature (°C)', '#D97706', 'rgba(245,158,11,0.15)', state.history.temperature, 10, 42);
    charts.hum = makeLine('chart-humidity', 'Humidity (%)', '#0284C7', 'rgba(2,132,199,0.14)', state.history.humidity, 20, 100);

    const histCtx = document.getElementById('chart-sensor-history');
    if (histCtx) {
      charts.history = new global.Chart(histCtx, {
        type: 'line',
        data: {
          labels: [...state.history.labels],
          datasets: [
            { label: 'Soil Moisture (%)', data: [...state.history.soilMoisture], borderColor: '#14532D', backgroundColor: 'transparent', tension: 0.35, borderWidth: 2.5 },
            { label: 'Humidity (%)', data: [...state.history.humidity], borderColor: '#0284C7', backgroundColor: 'transparent', tension: 0.35, borderWidth: 2 },
            { label: 'Water Level (%)', data: [...state.history.waterLevel], borderColor: '#22C55E', backgroundColor: 'transparent', tension: 0.35, borderWidth: 2, borderDash: [5, 4] },
            { label: 'Temperature (°C)', data: [...state.history.temperature], borderColor: '#D97706', backgroundColor: 'transparent', tension: 0.35, borderWidth: 2 }
          ]
        },
        options: {
          ...commonOpts,
          plugins: {
            legend: { display: true, position: 'top', labels: { usePointStyle: true, boxWidth: 8, color: '#17251C' } }
          }
        }
      });
    }
  }

  function updateCharts() {
    if (!charts.soil && !charts.temp && !charts.hum && !charts.history) return;
    if (charts.soil) {
      charts.soil.data.labels = [...state.history.labels];
      charts.soil.data.datasets[0].data = [...state.history.soilMoisture];
      charts.soil.update();
    }
    if (charts.temp) {
      charts.temp.data.labels = [...state.history.labels];
      charts.temp.data.datasets[0].data = [...state.history.temperature];
      charts.temp.update();
    }
    if (charts.hum) {
      charts.hum.data.labels = [...state.history.labels];
      charts.hum.data.datasets[0].data = [...state.history.humidity];
      charts.hum.update();
    }
    if (charts.history) {
      charts.history.data.labels = [...state.history.labels];
      charts.history.data.datasets[0].data = [...state.history.soilMoisture];
      charts.history.data.datasets[1].data = [...state.history.humidity];
      charts.history.data.datasets[2].data = [...state.history.waterLevel];
      charts.history.data.datasets[3].data = [...state.history.temperature];
      charts.history.update();
    }
  }

  /* ---------- Refresh Cycle & Controls ---------- */
  async function refreshData() {
    if (state.mode === 'demo') {
      generateDemoReading();
      updateStatusBanner(
        'demo',
        'DEMO MODE • SIMULATED',
        '<strong>Simulated Sensor Readings Active:</strong> Displaying realistic demo telemetry for presentation. No physical IoT device is connected yet.'
      );
    } else {
      await fetchBlynkReadings();
    }
    renderSensorCards();
    updateCharts();
    renderLiveDetection();
  }

  function startMonitoring() {
    stopMonitoring(true);
    state.running = true;
    const statusText = document.getElementById('monitor-stream-state');
    if (statusText) statusText.textContent = 'Running';
    state.timerId = setInterval(() => {
      if (state.running) refreshData();
    }, cfg?.refreshIntervalMs || 4000);
    global.AgroUI.showToast(state.mode === 'demo' ? 'Demo monitoring stream started.' : 'API polling started.');
  }

  function stopMonitoring(silent = false) {
    state.running = false;
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    const statusText = document.getElementById('monitor-stream-state');
    if (statusText) statusText.textContent = 'Paused';
    if (!silent) global.AgroUI.showToast('Monitoring paused.', 'warning');
  }

  function setMode(mode) {
    state.mode = mode;
    global.AgroStorage.write(global.AgroStorage.KEYS.SENSOR_MODE, mode);
    document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.modeBtn === mode);
    });
    if (mode === 'demo') {
      addEvent('ok', 'Switched to Demo Mode', 'Now displaying simulated sensor telemetry.');
    } else {
      addEvent('warning', 'Switched to API Mode', 'Attempting to read Blynk Cloud configuration from js/blynk-config.js.');
    }
    refreshData();
  }

  function init() {
    if (!document.getElementById('sensor-cards-grid')) return;

    seedHistory();
    addEvent('ok', 'Dashboard Initialized', 'Ready in DEMO MODE with simulated sensor readings.');

    const savedMode = global.AgroStorage.read(global.AgroStorage.KEYS.SENSOR_MODE, 'demo');
    state.mode = savedMode === 'api' ? 'api' : 'demo';

    document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.modeBtn === state.mode);
      btn.addEventListener('click', () => setMode(btn.dataset.modeBtn));
    });

    document.getElementById('btn-start-monitor')?.addEventListener('click', () => startMonitoring());
    document.getElementById('btn-stop-monitor')?.addEventListener('click', () => stopMonitoring(false));
    document.getElementById('btn-refresh-monitor')?.addEventListener('click', () => {
      refreshData();
      global.AgroUI.showToast('Sensor panel refreshed.');
    });

    if (state.mode === 'demo') {
      updateStatusBanner(
        'demo',
        'DEMO MODE • SIMULATED',
        '<strong>Simulated Sensor Readings Active:</strong> Displaying realistic demo telemetry for presentation. No physical IoT device is connected yet.'
      );
    }

    renderSensorCards();
    initCharts();
    renderLiveDetection();

    if (state.mode === 'api') {
      fetchBlynkReadings().then(() => {
        renderSensorCards();
        updateCharts();
        renderLiveDetection();
      });
    }

    state.timerId = setInterval(() => {
      if (state.running) refreshData();
    }, cfg?.refreshIntervalMs || 4000);
  }

  document.addEventListener('DOMContentLoaded', init);

  global.AgroMonitor = {
    refreshData,
    startMonitoring,
    stopMonitoring,
    setMode,
    fetchBlynkReadings,
    getState: () => state
  };
})(window);
