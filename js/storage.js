/* ============================================================
   AgroSathi Storage Module (localStorage Demo Persistence)
   NOTE: This is a frontend-only demonstration store. Do NOT use
   localStorage for sensitive credentials in production.
   ============================================================ */

(function (global) {
  'use strict';

  const KEYS = {
    USERS: 'agrosathi_users_v1',
    SESSION: 'agrosathi_session_v1',
    REMEMBER: 'agrosathi_remember_v1',
    CART: 'agrosathi_cart_v1',
    INVENTORY: 'agrosathi_inventory_v1',
    LISTINGS: 'agrosathi_listings_v1',
    ACTIVITIES: 'agrosathi_activities_v1',
    SETTINGS: 'agrosathi_settings_v1',
    SENSOR_MODE: 'agrosathi_sensor_mode_v1'
  };

  // Helper to get relative base path for GitHub Pages compatibility
  function getBasePath() {
    const path = window.location.pathname.replace(/\\/g, '/');
    return path.includes('/pages/') ? '../' : './';
  }

  function safeRead(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.warn('AgroSathi storage read error for', key, err);
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn('AgroSathi storage write error for', key, err);
      return false;
    }
  }

  // Default Catalog (Static Sample Nepali Products)
  const DEFAULT_CATALOG = [
    {
      id: 'prod-apples',
      name: 'Apples',
      nameNe: 'स्याउ',
      category: 'Fruits',
      farmer: 'Pemba Sherpa',
      location: 'Mustang, Gandaki',
      price: 240,
      unit: 'kg',
      quantity: 120,
      rating: 4.9,
      organic: true,
      image: 'assets/images/product-apples.jpg',
      description: 'Crisp, sweet Himalayan apples harvested from high-altitude orchards in Marpha, Mustang. Hand-graded for freshness and naturally rich aroma (Sample Listing).'
    },
    {
      id: 'prod-rice',
      name: 'Rice',
      nameNe: 'धान',
      category: 'Grains',
      farmer: 'Hari Prasad Chaudhary',
      location: 'Chitwan, Bagmati',
      price: 95,
      unit: 'kg',
      quantity: 450,
      rating: 4.8,
      organic: false,
      image: 'assets/images/product-rice.jpg',
      description: 'Aromatic sun-dried Nepali paddy rice grown in the fertile plains of Chitwan. Clean, well-sorted, and suitable for bulk household or cooperative orders (Sample Listing).'
    },
    {
      id: 'prod-wheat',
      name: 'Wheat',
      nameNe: 'गहुँ',
      category: 'Grains',
      farmer: 'Sita Devi Tharu',
      location: 'Rupandehi, Lumbini',
      price: 68,
      unit: 'kg',
      quantity: 600,
      rating: 4.7,
      organic: true,
      image: 'assets/images/product-wheat.jpg',
      description: 'Golden high-protein whole wheat grain sourced directly from Lumbini farms. Naturally dried and stored in moisture-controlled sacks (Sample Listing).'
    },
    {
      id: 'prod-potatoes',
      name: 'Potatoes',
      nameNe: 'आलु',
      category: 'Vegetables',
      farmer: 'Bikram Tamang',
      location: 'Kavrepalanchok, Bagmati',
      price: 55,
      unit: 'kg',
      quantity: 380,
      rating: 4.8,
      organic: true,
      image: 'assets/images/product-potatoes.jpg',
      description: 'Firm, earthy hillside potatoes cultivated in Panauti, Kavre. Ideal for everyday cooking and long storage with minimal sprouting (Sample Listing).'
    },
    {
      id: 'prod-tomatoes',
      name: 'Tomatoes',
      nameNe: 'गोलभेँडा',
      category: 'Vegetables',
      farmer: 'Kamala Magar',
      location: 'Palpa, Lumbini',
      price: 80,
      unit: 'kg',
      quantity: 210,
      rating: 4.7,
      organic: true,
      image: 'assets/images/product-tomatoes.jpg',
      description: 'Vine-ripened red tomatoes grown inside smart-irrigated polyhouses in Palpa. Firm skin, rich tang, and picked daily for peak freshness (Sample Listing).'
    },
    {
      id: 'prod-cauliflower',
      name: 'Cauliflower',
      nameNe: 'काउली',
      category: 'Vegetables',
      farmer: 'Nabin Rai',
      location: 'Dhankuta, Koshi',
      price: 65,
      unit: 'kg',
      quantity: 175,
      rating: 4.6,
      organic: true,
      image: 'assets/images/product-cauliflower.jpg',
      description: 'Dense, snow-white seasonal cauliflower wrapped in crisp green leaves from Dhankuta terraced farms. Zero harsh pesticide residue (Sample Listing).'
    },
    {
      id: 'prod-oranges',
      name: 'Oranges',
      nameNe: 'सुन्तला',
      category: 'Fruits',
      farmer: 'Gopal Gurung',
      location: 'Syangja, Gandaki',
      price: 130,
      unit: 'kg',
      quantity: 260,
      rating: 4.9,
      organic: true,
      image: 'assets/images/product-oranges.jpg',
      description: 'Sweet and juicy Nepali mandarin oranges straight from sunny Syangja hillsides. Rich in vitamin C and easy to peel (Sample Listing).'
    },
    {
      id: 'prod-vegetables',
      name: 'Fresh Vegetables Basket',
      nameNe: 'ताजा तरकारी',
      category: 'Fresh Vegetables',
      farmer: 'Mina Shrestha',
      location: 'Bhaktapur, Bagmati',
      price: 110,
      unit: 'kg',
      quantity: 95,
      rating: 4.8,
      organic: true,
      image: 'assets/images/product-vegetables.jpg',
      description: 'Daily harvested assortment of mustard greens (rayo saag), spinach, crisp carrots, radishes, and tender green beans from Bhaktapur (Sample Listing).'
    },
    {
      id: 'prod-fruits',
      name: 'Seasonal Fruits Mix',
      nameNe: 'मौसमी फलफूल',
      category: 'Seasonal Fruits',
      farmer: 'Dinesh Limbu',
      location: 'Ilam, Koshi',
      price: 210,
      unit: 'kg',
      quantity: 80,
      rating: 4.9,
      organic: true,
      image: 'assets/images/product-fruits.jpg',
      description: 'Curated seasonal Himalayan fruit bundle featuring kiwi, apples, mandarin oranges, guava, and pomegranate harvested across eastern hills (Sample Listing).'
    }
  ];

  const DEFAULT_DEMO_USER = {
    id: 'user-demo-1',
    fullName: 'Ram Bahadur Gurung',
    email: 'farmer@agrosathi.demo',
    phone: '9841000001',
    address: 'Pokhara-17, Kaski, Gandaki Province',
    farmName: 'Himalayan Green Smart Farm (Demo)',
    farmSize: '12 Ropani',
    primaryCrop: 'Vegetables & Citrus',
    password: 'Demo@2026', // Demo-only plain text for localStorage showcase
    role: 'Verified Demo Farmer',
    joinedAt: '2026-01-15'
  };

  const DEFAULT_INVENTORY = [
    { id: 'inv-1', name: 'Organic Tomatoes (गोलभेँडा)', category: 'Vegetables', quantity: 140, unit: 'kg', quality: 'Grade A', updatedAt: '2026-12-18' },
    { id: 'inv-2', name: 'Mustang Apples (स्याउ)', category: 'Fruits', quantity: 85, unit: 'kg', quality: 'Grade A', updatedAt: '2026-12-17' },
    { id: 'inv-3', name: 'Chitwan Paddy Rice (धान)', category: 'Grains', quantity: 320, unit: 'kg', quality: 'Standard', updatedAt: '2026-12-15' },
    { id: 'inv-4', name: 'Syangja Oranges (सुन्तला)', category: 'Fruits', quantity: 110, unit: 'kg', quality: 'Grade A', updatedAt: '2026-12-16' },
    { id: 'inv-5', name: 'Fresh Cauliflower (काउली)', category: 'Vegetables', quantity: 95, unit: 'kg', quality: 'Organic', updatedAt: '2026-12-19' }
  ];

  const DEFAULT_LISTINGS = [
    {
      id: 'list-1',
      inventoryId: 'inv-1',
      name: 'Polyhouse Tomatoes',
      nameNe: 'गोलभेँडा',
      category: 'Vegetables',
      farmer: 'Ram Bahadur Gurung',
      location: 'Pokhara, Kaski',
      price: 85,
      unit: 'kg',
      quantity: 60,
      image: 'assets/images/product-tomatoes.jpg',
      description: 'Farm-fresh demo listing created from farmer inventory using smart drip irrigation.',
      createdAt: '2026-12-18',
      isUserListing: true
    }
  ];

  const DEFAULT_ACTIVITIES = [
    { id: 'act-1', type: 'sensor', text: 'Demo sensor check completed: Soil Moisture 58% (Optimal).', time: 'Just now' },
    { id: 'act-2', type: 'listing', text: 'Listed 60 kg Polyhouse Tomatoes at NPR 85/kg (Demo).', time: '2 hours ago' },
    { id: 'act-3', type: 'inventory', text: 'Updated Fresh Cauliflower stock to 95 kg.', time: 'Yesterday' },
    { id: 'act-4', type: 'profile', text: 'Joined AgroSathi Smart Agriculture Demo Platform.', time: 'Dec 15, 2026' }
  ];

  const DEFAULT_SETTINGS = {
    smsAlerts: true,
    lowMoistureThreshold: 35,
    highTempThreshold: 32,
    lowWaterThreshold: 25,
    languageHint: 'EN / NE'
  };

  function seedIfNeeded() {
    const users = safeRead(KEYS.USERS, null);
    if (!users || !Array.isArray(users) || users.length === 0) {
      safeWrite(KEYS.USERS, [DEFAULT_DEMO_USER]);
    }
    if (safeRead(KEYS.INVENTORY, null) === null) {
      safeWrite(KEYS.INVENTORY, DEFAULT_INVENTORY);
    }
    if (safeRead(KEYS.LISTINGS, null) === null) {
      safeWrite(KEYS.LISTINGS, DEFAULT_LISTINGS);
    }
    if (safeRead(KEYS.ACTIVITIES, null) === null) {
      safeWrite(KEYS.ACTIVITIES, DEFAULT_ACTIVITIES);
    }
    if (safeRead(KEYS.SETTINGS, null) === null) {
      safeWrite(KEYS.SETTINGS, DEFAULT_SETTINGS);
    }
    if (safeRead(KEYS.CART, null) === null) {
      safeWrite(KEYS.CART, []);
    }
  }

  function addActivity(type, text) {
    const list = safeRead(KEYS.ACTIVITIES, []);
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    list.unshift({ id: 'act-' + Date.now(), type, text, time: 'Today, ' + timeStr });
    safeWrite(KEYS.ACTIVITIES, list.slice(0, 20));
  }

  function resetDemoData() {
    safeWrite(KEYS.USERS, [DEFAULT_DEMO_USER]);
    safeWrite(KEYS.INVENTORY, DEFAULT_INVENTORY);
    safeWrite(KEYS.LISTINGS, DEFAULT_LISTINGS);
    safeWrite(KEYS.ACTIVITIES, DEFAULT_ACTIVITIES);
    safeWrite(KEYS.SETTINGS, DEFAULT_SETTINGS);
    safeWrite(KEYS.CART, []);
    safeWrite(KEYS.SENSOR_MODE, 'demo');
    return true;
  }

  function getAllMarketplaceProducts() {
    const listings = safeRead(KEYS.LISTINGS, []);
    const userItems = listings.map((item) => ({
      id: item.id,
      name: item.name,
      nameNe: item.nameNe || 'किसान उत्पादन',
      category: item.category || 'Vegetables',
      farmer: item.farmer || 'AgroSathi Demo Farmer',
      location: item.location || 'Pokhara, Kaski',
      price: Number(item.price) || 0,
      unit: item.unit || 'kg',
      quantity: Number(item.quantity) || 0,
      rating: 4.9,
      organic: true,
      image: item.image || 'assets/images/product-vegetables.jpg',
      description: item.description || 'Farmer-created marketplace listing (Demo).',
      isUserListing: true
    }));
    return [...userItems, ...DEFAULT_CATALOG];
  }

  function getProductImageByCategory(category, name) {
    const n = (name || '').toLowerCase();
    if (n.includes('apple') || n.includes('स्याउ')) return 'assets/images/product-apples.jpg';
    if (n.includes('rice') || n.includes('धान')) return 'assets/images/product-rice.jpg';
    if (n.includes('wheat') || n.includes('गहुँ')) return 'assets/images/product-wheat.jpg';
    if (n.includes('potato') || n.includes('आलु')) return 'assets/images/product-potatoes.jpg';
    if (n.includes('tomato') || n.includes('गोलभेँडा')) return 'assets/images/product-tomatoes.jpg';
    if (n.includes('cauli') || n.includes('काउली')) return 'assets/images/product-cauliflower.jpg';
    if (n.includes('orange') || n.includes('सुन्तला')) return 'assets/images/product-oranges.jpg';
    if ((category || '').toLowerCase().includes('fruit')) return 'assets/images/product-fruits.jpg';
    if ((category || '').toLowerCase().includes('grain')) return 'assets/images/product-rice.jpg';
    return 'assets/images/product-vegetables.jpg';
  }

  // Initialize seed data immediately
  seedIfNeeded();

  global.AgroStorage = {
    KEYS,
    DEFAULT_CATALOG,
    DEFAULT_DEMO_USER,
    getBasePath,
    read: safeRead,
    write: safeWrite,
    seedIfNeeded,
    addActivity,
    resetDemoData,
    getAllMarketplaceProducts,
    getProductImageByCategory,
    getUsers: () => safeRead(KEYS.USERS, [DEFAULT_DEMO_USER]),
    saveUsers: (u) => safeWrite(KEYS.USERS, u),
    getSession: () => safeRead(KEYS.SESSION, null),
    setSession: (user) => {
      if (!user) {
        localStorage.removeItem(KEYS.SESSION);
      } else {
        const { password, ...safeUser } = user;
        safeWrite(KEYS.SESSION, safeUser);
      }
    },
    getCart: () => safeRead(KEYS.CART, []),
    saveCart: (c) => safeWrite(KEYS.CART, c),
    getInventory: () => safeRead(KEYS.INVENTORY, []),
    saveInventory: (inv) => safeWrite(KEYS.INVENTORY, inv),
    getListings: () => safeRead(KEYS.LISTINGS, []),
    saveListings: (l) => safeWrite(KEYS.LISTINGS, l),
    getActivities: () => safeRead(KEYS.ACTIVITIES, []),
    getSettings: () => safeRead(KEYS.SETTINGS, DEFAULT_SETTINGS),
    saveSettings: (s) => safeWrite(KEYS.SETTINGS, s)
  };
})(window);
