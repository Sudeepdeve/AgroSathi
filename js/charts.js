/**
 * AgroSathi Zero-Dependency Responsive SVG Trend Charts
 * Renders clean line/area charts for IoT sensor history without external CDNs.
 */

(function (global) {
  'use strict';

  function renderLineChart(container, readings, field, { label = '', unit = '', color = '#16a34a', minBound = null, maxBound = null } = {}) {
    if (!container) return;

    const points = (readings || [])
      .filter((r) => r[field] !== null && r[field] !== undefined && Number.isFinite(Number(r[field])))
      .map((r) => ({
        xLabel: String(r.recorded_at || '').slice(5, 16),
        val: Number(r[field]),
        source: r.source || 'unknown',
      }))
      .reverse();

    if (points.length === 0) {
      container.innerHTML = `<div class="state-box" style="padding:20px;"><p style="margin:0;">No ${AgroUI.esc(label)} readings yet.</p></div>`;
      return;
    }

    const W = 520;
    const H = 180;
    const padL = 44;
    const padR = 14;
    const padT = 14;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const vals = points.map((p) => p.val);
    let minVal = minBound !== null ? Math.min(minBound, ...vals) : Math.min(...vals);
    let maxVal = maxBound !== null ? Math.max(maxBound, ...vals) : Math.max(...vals);
    if (minVal === maxVal) {
      minVal -= 1;
      maxVal += 1;
    }
    const padRange = (maxVal - minVal) * 0.08;
    if (minBound === null) minVal -= padRange;
    if (maxBound === null) maxVal += padRange;

    const xOf = (i) => (points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW);
    const yOf = (v) => padT + (1 - (v - minVal) / (maxVal - minVal)) * plotH;

    const coords = points.map((p, i) => [xOf(i), yOf(p.val)]);
    const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0][0].toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + t * plotH;
      const v = maxVal - t * (maxVal - minVal);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2ede4" stroke-dasharray="3,3"/>
        <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#647b6b">${v.toFixed(1)}</text>
      `;
    }).join('');

    const dots = points.map((p, i) => {
      const [x, y] = coords[i];
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${AgroUI.esc(color)}" stroke="#fff" stroke-width="1.5">
        <title>${AgroUI.esc(p.xLabel)}: ${p.val.toFixed(2)} ${AgroUI.esc(unit)} (${AgroUI.esc(p.source)})</title>
      </circle>`;
    }).join('');

    const firstLabel = AgroUI.esc(points[0].xLabel);
    const lastLabel = AgroUI.esc(points[points.length - 1].xLabel);

    container.innerHTML = `
      <svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${AgroUI.esc(label)} trend chart">
        ${gridLines}
        <path d="${areaPath}" fill="${AgroUI.esc(color)}" fill-opacity="0.12"/>
        <path d="${linePath}" fill="none" stroke="${AgroUI.esc(color)}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${dots}
        <text x="${padL}" y="${H - 8}" font-size="10" fill="#647b6b">${firstLabel}</text>
        <text x="${W - padR}" y="${H - 8}" text-anchor="end" font-size="10" fill="#647b6b">${lastLabel}</text>
      </svg>
    `;
  }

  global.AgroCharts = { renderLineChart };
})(window);
