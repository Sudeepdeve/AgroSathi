/* ============================================================
   AgroSathi Agriculture Information & News Portal (Demo Data)
   Clearly labeled sample content — no fabricated official dates,
   subsidy amounts, or fake government schemes.
   ============================================================ */

(function (global) {
  'use strict';

  const CATEGORIES = [
    'All',
    'Government Agriculture News',
    'Government Subsidies and Grants',
    'Agricultural Programs',
    'Farming Techniques',
    'Crop Diseases and Prevention',
    'Weather and Seasonal Farming',
    'Fertilizer and Irrigation Information',
    'Government Policies'
  ];

  const SAMPLE_ARTICLES = [
    {
      id: 'news-1',
      category: 'Government Agriculture News',
      title: 'How to Verify Official Ministry Updates & Bulletins',
      date: 'Sample Guide',
      image: 'assets/images/news-farmer-market.jpg',
      summary: 'A demo guide showing farmers where to find authentic, verified agricultural notices from official Nepali government portals.',
      content: 'This card demonstrates how AgroSathi aggregates agricultural announcements once connected to verified sources. In production, official news items will link directly to the Ministry of Agriculture and Livestock Development (MoALD) and provincial agriculture offices. Never rely on unverified social media forwards for official deadlines or program rules.',
      sourceLabel: 'Official Portal: moald.gov.np',
      sourceUrl: 'https://moald.gov.np/'
    },
    {
      id: 'news-2',
      category: 'Government Subsidies and Grants',
      title: 'Checklist for Preparing Grant & Support Applications',
      date: 'Sample Guide',
      image: 'assets/images/about-smart-farming.jpg',
      summary: 'General informational overview of common documents farmers are typically advised to keep ready when applying for agricultural support programs.',
      content: 'Notice: AgroSathi does NOT display fabricated subsidy amounts or fake deadlines. Actual grant criteria, eligibility, and amounts vary by province and fiscal year. Commonly requested items include farmer group registration, citizenship copies, land documentation, and a simple farm proposal. Always confirm directly with your local Palika Agriculture Section.',
      sourceLabel: 'Check Local Agriculture Office / MoALD',
      sourceUrl: 'https://moald.gov.np/'
    },
    {
      id: 'news-3',
      category: 'Agricultural Programs',
      title: 'Digital Farmer Extension & Cooperative Knowledge Sharing',
      date: 'Sample Entry',
      image: 'assets/images/hero-nepal-farm.jpg',
      summary: 'Explore how community cooperatives can pair traditional Nepali farming knowledge with mobile tools for better seasonal planning.',
      content: 'Sample demonstration article illustrating the Agricultural Programs section. Agricultural cooperatives across Nepal increasingly use digital noticeboards, SMS advisories, and shared cold-storage trackers to reduce post-harvest waste and improve collective bargaining power.',
      sourceLabel: 'Nepal Agricultural Research Council (NARC)',
      sourceUrl: 'https://narc.gov.np/'
    },
    {
      id: 'news-4',
      category: 'Farming Techniques',
      title: 'Smart Drip Irrigation for Terraced Hill Vegetable Farms',
      date: 'Sample Entry',
      image: 'assets/images/news-irrigation.jpg',
      summary: 'Practical overview of gravity-fed drip lines and mulching techniques to conserve water and stabilize soil moisture on sloped terrain.',
      content: 'Gravity-fed drip irrigation delivers water slowly right to the root zone, minimizing runoff on Nepal’s terraced hills and reducing evaporation losses. Pairing drip systems with organic mulch and low-cost soil moisture sensors can help farmers irrigate only when roots actually need water.',
      sourceLabel: 'AgroSathi Educational Sample',
      sourceUrl: ''
    },
    {
      id: 'news-5',
      category: 'Crop Diseases and Prevention',
      title: 'Early Leaf Inspection & Integrated Pest Management Basics',
      date: 'Sample Entry',
      image: 'assets/images/news-crop-care.jpg',
      summary: 'Learn simple scouting routines to spot fungal spots, yellowing, and insect stress before they spread across polyhouse crops.',
      content: 'Integrated Pest Management (IPM) focuses on prevention first: crop rotation, good polyhouse ventilation, clean seedlings, sticky traps, and regular underside leaf inspection. Always consult certified local agro-vets or extension technicians before applying chemical controls.',
      sourceLabel: 'AgroSathi Educational Sample',
      sourceUrl: ''
    },
    {
      id: 'news-6',
      category: 'Weather and Seasonal Farming',
      title: 'Using Micro-Climate Sensors Alongside Official Weather Forecasts',
      date: 'Sample Entry',
      image: 'assets/images/news-iot-sensor.jpg',
      summary: 'Combining national meteorological forecasts with on-farm temperature and humidity readings improves irrigation and frost preparedness.',
      content: 'Hill and mountain micro-climates change rapidly across short distances. Combining official forecasts from Nepal’s Department of Hydrology and Meteorology (DHM) with local IoT sensor telemetry gives farmers sharper insight into sudden humidity spikes, heat waves, or frost risks.',
      sourceLabel: 'Official Weather: dhm.gov.np',
      sourceUrl: 'https://www.dhm.gov.np/'
    },
    {
      id: 'news-7',
      category: 'Fertilizer and Irrigation Information',
      title: 'Balancing Soil pH & Compost Before Adding Chemical Fertilizers',
      date: 'Sample Entry',
      image: 'assets/images/product-potatoes.jpg',
      summary: 'Why soil pH monitoring matters for nutrient uptake and how well-decomposed compost improves water retention in sandy and clay soils.',
      content: 'Most vegetable crops absorb nutrients best when soil pH sits near slightly acidic to neutral (around 6.0–7.0). Testing soil pH and mixing organic compost before applying basal fertilizer prevents nutrient lockout and protects long-term soil health.',
      sourceLabel: 'AgroSathi Educational Sample',
      sourceUrl: ''
    },
    {
      id: 'news-8',
      category: 'Government Policies',
      title: 'Understanding Digital Agriculture Initiatives in Nepal',
      date: 'Sample Guide',
      image: 'assets/images/product-rice.jpg',
      summary: 'A placeholder briefing card showing where verified policy documents, summaries, and official gazette links can be published.',
      content: 'This sample card represents AgroSathi’s Government Policies library. Production deployments should link strictly to published PDFs and verified official portals rather than reproducing unverified claims. Farmers can bookmark verified policy summaries for cooperative meetings.',
      sourceLabel: 'Official Portal: moald.gov.np',
      sourceUrl: 'https://moald.gov.np/'
    }
  ];

  let state = {
    search: '',
    category: 'All'
  };

  function renderPills() {
    const wrap = document.getElementById('info-category-pills');
    if (!wrap) return;
    wrap.innerHTML = CATEGORIES.map(
      (cat) => `<button type="button" class="filter-pill ${state.category === cat ? 'active' : ''}" data-info-cat="${cat}">${cat}</button>`
    ).join('');
  }

  function renderArticles() {
    const grid = document.getElementById('info-grid');
    const countEl = document.getElementById('info-result-count');
    if (!grid) return;

    const q = state.search.trim().toLowerCase();
    const filtered = SAMPLE_ARTICLES.filter((a) => {
      if (state.category !== 'All' && a.category !== state.category) return false;
      if (q) {
        const hay = `${a.title} ${a.summary} ${a.category} ${a.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} sample ${filtered.length === 1 ? 'entry' : 'entries'}`;
    }

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <i data-lucide="newspaper"></i>
          <h4>No matching articles</h4>
          <p>Try another keyword or select "All" categories.</p>
        </div>
      `;
      global.AgroUI.refreshIcons();
      return;
    }

    const b = global.AgroUI.base();
    const esc = global.AgroUI.escapeHtml;

    grid.innerHTML = filtered
      .map((a) => `
        <article class="news-card">
          <div class="news-media">
            <img src="${esc(b + a.image)}" alt="${esc(a.title)}" loading="lazy" />
          </div>
          <div class="news-body">
            <div class="news-meta">
              <span class="badge badge-green">${esc(a.category)}</span>
              <span class="news-date"><i data-lucide="clock" style="width:13px;height:13px;"></i> ${esc(a.date)}</span>
            </div>
            <h3>${esc(a.title)}</h3>
            <p>${esc(a.summary)}</p>
            <div class="flex-between">
              <button type="button" class="btn btn-outline btn-sm" data-read-article="${esc(a.id)}">
                Read More <i data-lucide="arrow-right"></i>
              </button>
              <span class="badge badge-amber">Demo Content</span>
            </div>
          </div>
        </article>
      `)
      .join('');

    global.AgroUI.refreshIcons();
  }

  function openArticleModal(articleId) {
    const a = SAMPLE_ARTICLES.find((item) => item.id === articleId);
    if (!a) return;
    const b = global.AgroUI.base();
    const esc = global.AgroUI.escapeHtml;

    let overlay = document.getElementById('article-modal');
    if (overlay) overlay.remove();

    overlay = document.createElement('div');
    overlay.id = 'article-modal';
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal modal-lg" role="dialog" aria-modal="true">
        <div class="modal-header">
          <span class="badge badge-green">${esc(a.category)}</span>
          <button type="button" class="icon-btn" data-close><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">
          <div style="border-radius:var(--radius-md); overflow:hidden; aspect-ratio:16/8; margin-bottom:20px; background:var(--bg-alt);">
            <img src="${esc(b + a.image)}" alt="${esc(a.title)}" style="width:100%; height:100%; object-fit:cover;" />
          </div>
          <div class="callout callout-warning mb-2" style="font-size:0.82rem;">
            <i data-lucide="info"></i>
            <span><strong>Sample / Demo Content:</strong> Not an official government announcement. Always verify subsidies, policies, and dates on official portals.</span>
          </div>
          <h2 style="font-size:1.5rem; color:var(--primary); margin-bottom:10px;">${esc(a.title)}</h2>
          <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;">Label: ${esc(a.date)} • ${esc(a.sourceLabel)}</p>
          <p style="font-size:0.98rem; color:var(--text-secondary); line-height:1.75; margin-bottom:18px;">${esc(a.content)}</p>
          ${a.sourceUrl ? `<a href="${esc(a.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm"><i data-lucide="external-link"></i> Open Official External Source</a>` : ''}
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline btn-sm" data-close>Close</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    global.AgroUI.refreshIcons();
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close]')) overlay.remove();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('info-grid')) return;
    renderPills();
    renderArticles();

    document.getElementById('info-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderArticles();
    });

    document.getElementById('info-category-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-info-cat]');
      if (!btn) return;
      state.category = btn.dataset.infoCat;
      renderPills();
      renderArticles();
    });

    document.getElementById('info-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-read-article]');
      if (btn) openArticleModal(btn.dataset.readArticle);
    });
  });
})(window);
