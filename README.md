# AgroSathi (एग्रोसाथी) — Smart Agriculture Web Platform for Nepal

> **Campaign:** जय देश! जय किसान! 🇳🇵  
> **Tagline:** किसानको साथी, प्रविधिको साथ।  
> **Type:** Frontend-Only Smart Agriculture Prototype (HTML5 • CSS3 • Vanilla JavaScript)

AgroSathi is a modern, startup-grade, fully responsive frontend prototype designed to connect Nepali farmers with digital farm management, marketplace visibility, agricultural knowledge, and IoT smart farm monitoring readiness — **with zero backend, PHP, or MySQL dependencies**.

---

## Completed Pages

1. **`index.html`** — Landing page (Hero, About Summary, Why AgroSathi, Main Features, Featured Marketplace Preview, 5-Step Workflow, Sample Statistics, CTA)
2. **`pages/about.html`** — Mission, Vision, Challenges Faced by Nepali Farmers, Objectives, Impact, Why Choose AgroSathi
3. **`pages/features.html`** — Complete showcase of all 10 core & roadmap features with interactive navigation
4. **`pages/marketplace.html`** — Interactive agricultural marketplace (search, category filters, price/stock/name sort, product detail modals, persistent shopping cart drawer, demo checkout summary)
5. **`pages/agriculture-info.html`** — Categorized agriculture information portal with clearly labeled demo articles, search/category filters, and verified official external portal links (MoALD, NARC, DHM)
6. **`pages/live-monitoring.html`** — IoT Live Monitoring dashboard (6 sensor cards, Chart.js rolling graphs, Live Detection rule engine & event feed, Start/Stop/Refresh controls, DEMO vs API mode switch, Blynk integration preparation)
7. **`pages/login.html`** — Demo login with validation, password toggle, Remember Me, Forgot Password demo modal, and one-click demo autofill
8. **`pages/register.html`** — Demo farmer registration with full client-side validation persisted to `localStorage`
9. **`pages/dashboard.html`** — Personalized Farmer Dashboard (Overview KPIs, mini trend chart, My Profile editor, My Inventory full CRUD, My Listings manager linked directly to Marketplace, Settings & Demo Data Reset)

---

## Demo Login Credentials

- **Email:** `farmer@agrosathi.demo`
- **Password:** `Demo@2026`

*(You can also click **Auto-fill** on the login page or register a brand-new demo farmer account.)*

> **Security Notice:** Browser `localStorage` authentication is strictly for frontend demonstration and is NOT secure for production applications.

---

## Folder Structure

```text
AgroSathi/
├── index.html
├── pages/
│   ├── about.html
│   ├── features.html
│   ├── marketplace.html
│   ├── agriculture-info.html
│   ├── live-monitoring.html
│   ├── login.html
│   ├── register.html
│   └── dashboard.html
├── css/
│   ├── style.css
│   ├── components.css
│   ├── dashboard.css
│   └── responsive.css
├── js/
│   ├── storage.js
│   ├── main.js
│   ├── auth.js
│   ├── cart.js
│   ├── marketplace.js
│   ├── agriculture-info.js
│   ├── blynk-config.js
│   ├── live-monitoring.js
│   ├── inventory.js
│   └── dashboard.js
├── assets/
│   ├── images/
│   └── icons/
└── README.md
```

---

## How to Run Locally

Because AgroSathi uses pure static HTML/CSS/JS with relative paths:

1. **Direct open:** Double-click `index.html` in any modern browser.
2. **Or with a local static server (recommended):**
   - Python: `python -m http.server 8000`
   - VS Code: Right-click `index.html` → **Open with Live Server**
   - Visit `http://localhost:8000`

---

## Deploy on GitHub Pages

1. Push the project folder to a GitHub repository (e.g., `AgroSathi`).
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose branch `main` (or `master`) and folder `/ (root)`, then click **Save**.
5. After ~1 minute, your site will be live at `https://<your-username>.github.io/<repo-name>/`.

All navigation, asset, CSS, and JS paths are relative and compatible with GitHub Pages subpaths.

---

## Blynk IoT API Integration

Sensor integration settings are isolated in **`js/blynk-config.js`**:
- `baseUrl` — Blynk Cloud HTTP GET API endpoint
- `authToken` — Placeholder only (`YOUR_BLYNK_AUTH_TOKEN_PLACEHOLDER`)
- `virtualPins` — `V0` (Soil Moisture), `V1` (Temperature), `V2` (Humidity), `V3` (Soil pH), `V4` (Water Level), `V5` (Light Intensity)

Switching to **API Mode** in `pages/live-monitoring.html` demonstrates safe error handling when the token is unconfigured.

> **Important Security Note:** NEVER commit a real Blynk auth token to a public GitHub frontend repository. For production, proxy Blynk API calls through a secure backend service that stores your token in environment variables.

---

## Demo Data Transparency

The following sections use **clearly labeled sample/simulated data**:
- Marketplace product listings, farmer names, prices, and cart checkout preview (no real payment/orders)
- Home page statistics band
- Agriculture Information article cards (external links point to official portals: MoALD, NARC, DHM)
- Live Monitoring sensor readings in DEMO MODE
- Local authentication, inventory, and profile persistence via `localStorage`
