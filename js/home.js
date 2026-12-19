(function () {
  'use strict';

  AgroUI.renderHeader();
  AgroUI.renderFooter();
  AgroAuth.hydrateNavAuth();

  const listingsEl = document.getElementById('home-listings');
  const articlesEl = document.getElementById('home-articles');
  const healthNote = document.getElementById('hero-health-note');

  AgroUI.renderLoading(listingsEl, 'Loading marketplace listings...');
  AgroUI.renderLoading(articlesEl, 'Loading agriculture articles...');

  async function loadHomeData() {
    try {
      const health = await AgroAPI.get('/health.php');
      if (healthNote && health.data) {
        healthNote.textContent = `Connected to ${health.data.table_count} database tables · ${health.data.timezone}`;
      }
    } catch {
      if (healthNote) healthNote.textContent = 'Backend offline — start XAMPP Apache & MySQL';
    }

    try {
      const market = await AgroAPI.get('/marketplace/index.php', { limit: 3, status: 'available' });
      const total = market.meta?.total ?? market.data?.length ?? 0;
      document.getElementById('stat-listings').textContent = total;

      const items = market.data || [];
      if (items.length === 0) {
        AgroUI.renderEmpty(listingsEl, 'No active listings yet', 'Register as a farmer to publish your first harvest.');
      } else {
        listingsEl.innerHTML = items.map((item) => `
          <article class="card card-hover product-card">
            <div class="product-top">
              <h3 class="card-title" style="margin:0;">${AgroUI.esc(item.title || item.product_name)}</h3>
              <span class="badge badge-green">${AgroUI.esc(item.category_name || 'Produce')}</span>
            </div>
            <div class="product-price">${AgroUI.formatNPR(item.price_per_unit)} <small>/ ${AgroUI.esc(item.unit)}</small></div>
            <div class="product-meta">
              <span>Available: <strong>${AgroUI.esc(item.selling_quantity)} ${AgroUI.esc(item.unit)}</strong></span>
              <span>Seller: ${AgroUI.esc(item.seller_name)}</span>
              ${item.district_name ? `<span>${AgroUI.esc(item.district_name)}</span>` : ''}
            </div>
            <div class="product-actions">
              <a href="marketplace.html?listing=${encodeURIComponent(item.listing_id)}" class="btn btn-primary btn-sm btn-block">View &amp; Order</a>
            </div>
          </article>
        `).join('');
      }
    } catch (err) {
      document.getElementById('stat-listings').textContent = '—';
      AgroUI.renderError(listingsEl, err.message, loadHomeData);
    }

    try {
      const arts = await AgroAPI.get('/agriculture/articles.php', { limit: 3 });
      document.getElementById('stat-articles').textContent = arts.meta?.total ?? (arts.data?.length || 0);
      const items = arts.data || [];
      if (items.length === 0) {
        AgroUI.renderEmpty(articlesEl, 'No articles published yet');
      } else {
        articlesEl.innerHTML = items.map((a) => `
          <article class="card card-hover product-card">
            <div class="flex flex-wrap gap-2">
              <span class="badge ${a.is_verified_official ? 'badge-blue' : 'badge-gold'}">${AgroUI.esc(a.verification_label)}</span>
              <span class="badge badge-gray">${AgroUI.esc(a.category_name)}</span>
            </div>
            <h3 class="card-title mt-2">${AgroUI.esc(a.title)}</h3>
            <p class="card-text">${AgroUI.esc(a.summary || String(a.content || '').slice(0, 120) + '...')}</p>
            <div class="product-actions">
              <a href="agriculture.html?article=${encodeURIComponent(a.article_id)}" class="btn btn-secondary btn-sm btn-block">Read More</a>
            </div>
          </article>
        `).join('');
      }
    } catch (err) {
      AgroUI.renderError(articlesEl, err.message, loadHomeData);
    }

    try {
      const crops = await AgroAPI.get('/agriculture/crops.php');
      document.getElementById('stat-crops').textContent = (crops.data || []).length;
    } catch {
      document.getElementById('stat-crops').textContent = '—';
    }
  }

  loadHomeData();
})();
