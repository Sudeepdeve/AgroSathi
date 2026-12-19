(function () {
  'use strict';

  AgroUI.renderHeader();
  AgroUI.renderFooter();
  AgroAuth.hydrateNavAuth();

  const agGrid = document.getElementById('ag-grid');
  const cropGrid = document.getElementById('crop-grid');
  const modal = document.getElementById('article-modal');

  modal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => modal.close()));

  document.querySelectorAll('.pill-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.pill-tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
      if (tab.dataset.tab === 'crops' && !cropGrid.dataset.loaded) {
        loadCrops();
      }
    });
  });

  async function loadCategories() {
    try {
      const res = await AgroAPI.get('/agriculture/categories.php');
      const sel = document.getElementById('ag-category');
      (res.data || []).forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.category_id;
        opt.textContent = c.name_ne ? `${c.name} (${c.name_ne})` : c.name;
        sel.appendChild(opt);
      });
    } catch {
      // Non-fatal
    }
  }

  async function openArticle(id) {
    document.getElementById('am-title').textContent = 'Loading...';
    AgroUI.renderLoading(document.getElementById('am-body'));
    modal.showModal();
    try {
      const res = await AgroAPI.get('/agriculture/article.php', { id });
      const a = res.data;
      document.getElementById('am-title').textContent = a.title;
      document.getElementById('am-body').innerHTML = `
        <div class="flex flex-wrap gap-2 mb-3">
          <span class="badge ${a.is_verified_official ? 'badge-blue' : 'badge-gold'}">${AgroUI.esc(a.verification_label)}</span>
          <span class="badge badge-gray">${AgroUI.esc(a.category_name)}</span>
          <span class="text-sm text-muted">${AgroUI.formatShortDate(a.published_at || a.created_at)}</span>
        </div>
        ${a.summary ? `<p style="font-weight:600;color:var(--green-900);">${AgroUI.esc(a.summary)}</p>` : ''}
        <div style="white-space:pre-wrap;line-height:1.7;color:var(--text-secondary);">${AgroUI.esc(a.content)}</div>
        <div class="card mt-4" style="padding:12px;background:var(--surface-muted);">
          <div class="text-sm"><strong>Source:</strong> ${AgroUI.esc(a.source_name || 'AgroSathi Knowledge Base')}</div>
          ${a.source_url ? `<div class="text-sm mt-2"><strong>Reference Link:</strong> <a href="${AgroUI.esc(a.source_url)}" target="_blank" rel="noopener noreferrer">${AgroUI.esc(a.source_url)}</a></div>` : ''}
        </div>
      `;
    } catch (err) {
      AgroUI.renderError(document.getElementById('am-body'), err.message);
    }
  }

  async function loadArticles() {
    AgroUI.renderLoading(agGrid, 'Loading agriculture articles...');
    try {
      const res = await AgroAPI.get('/agriculture/articles.php', {
        search: document.getElementById('ag-search').value.trim(),
        category_id: document.getElementById('ag-category').value,
        content_type: document.getElementById('ag-type').value,
        verified_only: document.getElementById('ag-verified').checked ? '1' : '',
        limit: 50,
      });
      const items = res.data || [];
      if (items.length === 0) {
        AgroUI.renderEmpty(agGrid, 'No articles found', 'Try clearing your search or category filter.');
        return;
      }
      agGrid.innerHTML = items.map((a) => `
        <article class="card card-hover product-card">
          <div class="flex flex-wrap gap-2">
            <span class="badge ${a.is_verified_official ? 'badge-blue' : 'badge-gold'}">${AgroUI.esc(a.verification_label)}</span>
            <span class="badge badge-gray">${AgroUI.esc(a.category_name)}</span>
          </div>
          <h3 class="card-title mt-2">${AgroUI.esc(a.title)}</h3>
          <p class="card-text">${AgroUI.esc(a.summary || String(a.content || '').slice(0, 140) + '...')}</p>
          <div class="text-sm text-muted mt-2">Source: ${AgroUI.esc(a.source_name || 'AgroSathi Sample')}</div>
          <div class="product-actions">
            <button type="button" class="btn btn-secondary btn-sm btn-block" data-read="${a.article_id}">Read More</button>
          </div>
        </article>
      `).join('');

      agGrid.querySelectorAll('[data-read]').forEach((b) => {
        b.addEventListener('click', () => openArticle(Number(b.dataset.read)));
      });
    } catch (err) {
      AgroUI.renderError(agGrid, err.message, loadArticles);
    }
  }

  async function loadCrops() {
    AgroUI.renderLoading(cropGrid, 'Loading crop encyclopedia...');
    try {
      const res = await AgroAPI.get('/agriculture/crops.php', {
        search: document.getElementById('crop-search').value.trim(),
      });
      const items = res.data || [];
      cropGrid.dataset.loaded = '1';
      if (items.length === 0) {
        AgroUI.renderEmpty(cropGrid, 'No matching crops found');
        return;
      }
      cropGrid.innerHTML = items.map((c) => `
        <article class="card">
          <div class="flex justify-between items-center gap-2 mb-2">
            <h3 class="card-title" style="margin:0;">${AgroUI.esc(c.name)}</h3>
            <span class="badge badge-green">${AgroUI.esc(c.category_name)}</span>
          </div>
          <div class="text-sm text-muted mb-2"><em>${AgroUI.esc(c.scientific_name || '')}</em> · Seasons: ${AgroUI.esc(c.seasons || 'All')}</div>
          <p class="card-text mb-3">${AgroUI.esc(c.description || '')}</p>
          <div class="grid-2 text-sm" style="gap:8px;">
            <div><strong>Temp:</strong> ${AgroUI.esc(c.optimal_temp_min)}–${AgroUI.esc(c.optimal_temp_max)} °C</div>
            <div><strong>Humidity:</strong> ${AgroUI.esc(c.optimal_humidity_min)}–${AgroUI.esc(c.optimal_humidity_max)} %</div>
            <div><strong>Soil Moisture:</strong> ${AgroUI.esc(c.optimal_soil_moisture_min)}–${AgroUI.esc(c.optimal_soil_moisture_max)} %</div>
            <div><strong>Soil pH:</strong> ${AgroUI.esc(c.optimal_ph_min)}–${AgroUI.esc(c.optimal_ph_max)}</div>
            <div><strong>Duration:</strong> ${AgroUI.esc(c.growth_duration_days)} days</div>
            <div><strong>Water:</strong> ${AgroUI.esc(c.water_requirement || '—')}</div>
          </div>
          <p class="text-sm text-muted mt-3"><strong>Planting Guide:</strong> ${AgroUI.esc(c.planting_guide || '')}</p>
        </article>
      `).join('');
    } catch (err) {
      AgroUI.renderError(cropGrid, err.message, loadCrops);
    }
  }

  document.getElementById('ag-filter-btn').addEventListener('click', loadArticles);
  document.getElementById('ag-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadArticles(); });
  document.getElementById('crop-filter-btn').addEventListener('click', loadCrops);
  document.getElementById('crop-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadCrops(); });

  (async function init() {
    await loadCategories();
    await loadArticles();
    const urlArt = new URLSearchParams(window.location.search).get('article');
    if (urlArt && Number(urlArt) > 0) {
      openArticle(Number(urlArt));
    }
  })();
})();
