/* ==========================================================================
   AgroSathi - Demo Farmer Authentication & Farm Profile Store
   WARNING: Frontend-only browser demonstration using localStorage.
   NOT secure for real passwords, sensitive data, or multi-user production use.
   ========================================================================== */

(function () {
  "use strict";

  const DEMO_EMAIL = "demo@agrosathi.local";
  const DEMO_PASS = "AgroDemo2026!";
  const DEMO_ID = "farmer_demo_agrosathi";

  /* ------------------------------------------------------------------------
     Simple deterministic non-cryptographic checksum for demo-only login match.
     NOTE: Do NOT treat this as real password security. Production systems
     require a backend server with bcrypt/Argon2 and secure HTTP-only cookies.
     ------------------------------------------------------------------------ */
  function demoDigest(input) {
    const str = "agrosathi-demo::" + String(input || "");
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  function getUsers() {
    return window.AgroApp.readJSON(window.AgroApp.STORAGE_KEYS.USERS, []);
  }

  function saveUsers(users) {
    return window.AgroApp.writeJSON(window.AgroApp.STORAGE_KEYS.USERS, users);
  }

  function ensureDemoAccount() {
    const users = getUsers();
    const exists = users.some(function (u) { return u.email === DEMO_EMAIL; });
    if (!exists) {
      const demoUser = {
        farmerId: DEMO_ID,
        farmerName: "Aarav Sharma",
        email: DEMO_EMAIL,
        phone: "9800000000",
        farmName: "Green Valley Demo Greenhouse",
        farmLocation: "Chitwan, Nepal",
        farmSize: "2.5 Acres",
        farmType: "Greenhouse & Mixed Crop",
        passwordDigest: demoDigest(DEMO_PASS),
        isDemoSeed: true,
        createdAt: new Date().toISOString()
      };
      users.push(demoUser);
      saveUsers(users);

      // Seed demo farm profile only if absent
      const farmKey = window.AgroApp.getFarmKey(DEMO_ID);
      if (!localStorage.getItem(farmKey)) {
        window.AgroApp.writeJSON(farmKey, {
          farmerId: DEMO_ID,
          farmerName: demoUser.farmerName,
          farmName: demoUser.farmName,
          farmLocation: demoUser.farmLocation,
          farmSize: demoUser.farmSize,
          farmType: demoUser.farmType,
          cropInfo: "Tomatoes, Leafy Greens, Paddy, Wheat",
          description: "Presentation demo greenhouse farm configured for AgroSathi live IoT monitoring and inventory workflow testing. Edit these details anytime inside your browser.",
          updatedAt: new Date().toISOString()
        });
      }

      // Seed sample inventory records only for the demo account (never fake sensor data)
      const invKey = window.AgroApp.getInventoryKey(DEMO_ID);
      if (!localStorage.getItem(invKey)) {
        const today = new Date().toISOString().slice(0, 10);
        window.AgroApp.writeJSON(invKey, [
          {
            id: "inv_demo_1",
            name: "Rice Seeds",
            category: "Seeds",
            quantity: 25,
            unit: "kg",
            description: "High-yield paddy seed stock (demo item)",
            dateAdded: today
          },
          {
            id: "inv_demo_2",
            name: "Organic Fertilizer",
            category: "Fertilizers",
            quantity: 6,
            unit: "bags",
            description: "Composted farmyard manure bags (demo item)",
            dateAdded: today
          },
          {
            id: "inv_demo_3",
            name: "Kodalo",
            category: "Agricultural Tools",
            quantity: 4,
            unit: "pieces",
            description: "Heavy-duty steel digging hoes (demo item)",
            dateAdded: today
          },
          {
            id: "inv_demo_4",
            name: "Sprayer",
            category: "Equipment",
            quantity: 2,
            unit: "units",
            description: "Manual backpack mist sprayers (demo item)",
            dateAdded: today
          }
        ]);
        window.AgroApp.logActivity(DEMO_ID, "Demo Ready", "Sample inventory", "Loaded 4 sample demo items for presentation");
      }
    }
  }

  function getSession() {
    return window.AgroApp.readJSON(window.AgroApp.STORAGE_KEYS.SESSION, null);
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session || !session.farmerId) return null;
    const users = getUsers();
    return users.find(function (u) { return u.farmerId === session.farmerId; }) || null;
  }

  function getFarmProfile(farmerId) {
    if (!farmerId) return null;
    const saved = window.AgroApp.readJSON(window.AgroApp.getFarmKey(farmerId), null);
    if (saved) return saved;
    const users = getUsers();
    const u = users.find(function (item) { return item.farmerId === farmerId; });
    if (!u) return null;
    return {
      farmerId: u.farmerId,
      farmerName: u.farmerName,
      farmName: u.farmName,
      farmLocation: u.farmLocation,
      farmSize: u.farmSize,
      farmType: u.farmType,
      cropInfo: "",
      description: "",
      updatedAt: u.createdAt
    };
  }

  function saveFarmProfile(farmerId, profile) {
    const record = Object.assign({}, profile, {
      farmerId: farmerId,
      updatedAt: new Date().toISOString()
    });
    window.AgroApp.writeJSON(window.AgroApp.getFarmKey(farmerId), record);

    // Sync headline farmer/farm fields on user record for topbar consistency
    const users = getUsers();
    const idx = users.findIndex(function (u) { return u.farmerId === farmerId; });
    if (idx !== -1) {
      users[idx].farmerName = record.farmerName || users[idx].farmerName;
      users[idx].farmName = record.farmName || users[idx].farmName;
      users[idx].farmLocation = record.farmLocation || users[idx].farmLocation;
      users[idx].farmSize = record.farmSize || users[idx].farmSize;
      users[idx].farmType = record.farmType || users[idx].farmType;
      saveUsers(users);
    }
    return record;
  }

  function registerFarmer(data) {
    ensureDemoAccount();
    const email = String(data.email || "").trim().toLowerCase();
    const users = getUsers();

    if (users.some(function (u) { return u.email === email; })) {
      return { ok: false, message: "A demo account with this email already exists in this browser." };
    }

    const farmerId = "farmer_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
    const now = new Date().toISOString();

    const newUser = {
      farmerId: farmerId,
      farmerName: String(data.farmerName).trim(),
      email: email,
      phone: String(data.phone || "").trim(),
      farmName: String(data.farmName).trim(),
      farmLocation: String(data.farmLocation).trim(),
      farmSize: String(data.farmSize).trim(),
      farmType: String(data.farmType).trim(),
      passwordDigest: demoDigest(data.password),
      isDemoSeed: false,
      createdAt: now
    };

    users.push(newUser);
    saveUsers(users);

    // Initialize isolated farm profile & empty inventory for this farmer ID
    window.AgroApp.writeJSON(window.AgroApp.getFarmKey(farmerId), {
      farmerId: farmerId,
      farmerName: newUser.farmerName,
      farmName: newUser.farmName,
      farmLocation: newUser.farmLocation,
      farmSize: newUser.farmSize,
      farmType: newUser.farmType,
      cropInfo: "",
      description: "",
      updatedAt: now
    });
    window.AgroApp.writeJSON(window.AgroApp.getInventoryKey(farmerId), []);
    window.AgroApp.logActivity(farmerId, "Account Created", newUser.farmName, "Demo farmer profile initialized");

    return { ok: true, user: newUser };
  }

  function loginFarmer(email, password) {
    ensureDemoAccount();
    const normalized = String(email || "").trim().toLowerCase();
    const users = getUsers();
    const user = users.find(function (u) { return u.email === normalized; });

    if (!user || user.passwordDigest !== demoDigest(password)) {
      return { ok: false, message: "Invalid demo email or password." };
    }

    const session = {
      farmerId: user.farmerId,
      email: user.email,
      loggedInAt: new Date().toISOString()
    };
    window.AgroApp.writeJSON(window.AgroApp.STORAGE_KEYS.SESSION, session);
    return { ok: true, session: session, user: user };
  }

  function logout() {
    localStorage.removeItem(window.AgroApp.STORAGE_KEYS.SESSION);
    window.location.href = "login.html";
  }

  function requireAuth() {
    ensureDemoAccount();
    const session = getSession();
    if (!session || !session.farmerId || !getCurrentUser()) {
      window.location.replace("login.html");
      return null;
    }
    return session;
  }

  /* ------------------------------------------------------------------------
     Validation & Form Binding Helpers
     ------------------------------------------------------------------------ */
  function setFieldError(id, msg) {
    const input = document.getElementById(id);
    const errEl = document.getElementById(id + "-error");
    if (input) input.classList.toggle("is-invalid", Boolean(msg));
    if (errEl) {
      errEl.textContent = msg || "";
      errEl.classList.toggle("show", Boolean(msg));
    }
  }

  function showAlert(id, message, type) {
    const box = document.getElementById(id);
    if (!box) return;
    box.className = "alert alert-" + (type || "danger");
    const icon = type === "success" ? window.AgroApp.ICONS.ok : window.AgroApp.ICONS.alert;
    box.innerHTML = icon + "<div>" + window.AgroApp.escapeHtml(message) + "</div>";
  }

  function hideAlert(id) {
    const box = document.getElementById(id);
    if (box) box.className = "alert alert-hidden";
  }

  function bindLoginPage() {
    const form = document.getElementById("login-form");
    if (!form) return;
    ensureDemoAccount();

    // If already signed in, allow quick redirect or stay
    const fillDemoBtn = document.getElementById("fill-demo-btn");
    if (fillDemoBtn) {
      fillDemoBtn.addEventListener("click", function () {
        document.getElementById("login-email").value = DEMO_EMAIL;
        document.getElementById("login-password").value = DEMO_PASS;
        hideAlert("login-alert");
        window.AgroApp.showToast("Demo Filled", "Click Sign In to open the presentation farm dashboard.", "info");
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      hideAlert("login-alert");

      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;

      let valid = true;
      setFieldError("login-email", "");
      setFieldError("login-password", "");

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFieldError("login-email", "Please enter a valid email address.");
        valid = false;
      }
      if (!password) {
        setFieldError("login-password", "Please enter your password.");
        valid = false;
      }
      if (!valid) return;

      const result = loginFarmer(email, password);
      if (!result.ok) {
        showAlert("login-alert", result.message, "danger");
        return;
      }

      showAlert("login-alert", "Login successful! Redirecting to your Farmer Dashboard…", "success");
      window.setTimeout(function () {
        window.location.href = "dashboard.html";
      }, 450);
    });
  }

  function bindRegisterPage() {
    const form = document.getElementById("register-form");
    if (!form) return;
    ensureDemoAccount();

    const fieldIds = [
      "reg-name", "reg-email", "reg-phone", "reg-farm-name",
      "reg-farm-location", "reg-farm-size", "reg-farm-type",
      "reg-password", "reg-confirm"
    ];

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      hideAlert("register-alert");
      fieldIds.forEach(function (id) { setFieldError(id, ""); });

      const data = {
        farmerName: document.getElementById("reg-name").value.trim(),
        email: document.getElementById("reg-email").value.trim(),
        phone: document.getElementById("reg-phone").value.trim(),
        farmName: document.getElementById("reg-farm-name").value.trim(),
        farmLocation: document.getElementById("reg-farm-location").value.trim(),
        farmSize: document.getElementById("reg-farm-size").value.trim(),
        farmType: document.getElementById("reg-farm-type").value.trim(),
        password: document.getElementById("reg-password").value,
        confirmPassword: document.getElementById("reg-confirm").value
      };

      let valid = true;

      if (data.farmerName.length < 2) {
        setFieldError("reg-name", "Please enter the farmer's full name.");
        valid = false;
      }
      if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        setFieldError("reg-email", "Please enter a valid email address.");
        valid = false;
      }
      if (data.phone && !/^[+\d\s\-()]{7,20}$/.test(data.phone)) {
        setFieldError("reg-phone", "Please enter a valid phone number or leave it blank.");
        valid = false;
      }
      if (!data.farmName) {
        setFieldError("reg-farm-name", "Farm name is required.");
        valid = false;
      }
      if (!data.farmLocation) {
        setFieldError("reg-farm-location", "Farm location is required.");
        valid = false;
      }
      if (!data.farmSize) {
        setFieldError("reg-farm-size", "Farm size is required (e.g., 2 Acres, 5 Ropani).");
        valid = false;
      }
      if (!data.farmType) {
        setFieldError("reg-farm-type", "Please select or specify a farm type.");
        valid = false;
      }
      if (!data.password || data.password.length < 6) {
        setFieldError("reg-password", "Use a demo password of at least 6 characters (do not use a real password).");
        valid = false;
      }
      if (data.password !== data.confirmPassword) {
        setFieldError("reg-confirm", "Passwords do not match.");
        valid = false;
      }

      if (!valid) {
        showAlert("register-alert", "Please fix the highlighted fields below.", "danger");
        return;
      }

      const result = registerFarmer(data);
      if (!result.ok) {
        setFieldError("reg-email", result.message);
        showAlert("register-alert", result.message, "danger");
        return;
      }

      form.reset();
      showAlert(
        "register-alert",
        "Demo farmer account created! You can now sign in with " + data.email + ".",
        "success"
      );
      window.AgroApp.showToast("Account Created", "Redirecting to Farmer Login…", "success");
      window.setTimeout(function () {
        window.location.href = "login.html";
      }, 1300);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    ensureDemoAccount();
    bindLoginPage();
    bindRegisterPage();
  });

  window.AgroAuth = {
    DEMO_EMAIL: DEMO_EMAIL,
    DEMO_PASS: DEMO_PASS,
    DEMO_ID: DEMO_ID,
    ensureDemoAccount: ensureDemoAccount,
    getSession: getSession,
    getCurrentUser: getCurrentUser,
    getFarmProfile: getFarmProfile,
    saveFarmProfile: saveFarmProfile,
    registerFarmer: registerFarmer,
    loginFarmer: loginFarmer,
    logout: logout,
    requireAuth: requireAuth
  };
})();
