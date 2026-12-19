/* ============================================================
   AgroSathi Demo Authentication Module (localStorage ONLY)
   WARNING: This is NOT secure production authentication.
   ============================================================ */

(function (global) {
  'use strict';

  function base() {
    return global.AgroStorage.getBasePath();
  }

  function setError(inputId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(inputId + '-error');
    if (input) input.classList.toggle('is-invalid', Boolean(message));
    if (err) {
      err.textContent = message || '';
      err.classList.toggle('show', Boolean(message));
    }
  }

  function clearErrors(form) {
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    form.querySelectorAll('.form-error').forEach((el) => {
      el.textContent = '';
      el.classList.remove('show');
    });
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function isValidPhone(phone) {
    return /^[0-9+\-\s]{7,15}$/.test(phone);
  }

  function logout() {
    global.AgroStorage.setSession(null);
    global.AgroUI.showToast('You have been logged out of the demo session.');
    setTimeout(() => {
      window.location.href = `${base()}index.html`;
    }, 500);
  }

  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.togglePassword);
        if (!target) return;
        const show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        btn.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
        global.AgroUI.refreshIcons();
      });
    });
  }

  function initLoginForm() {
    const form = document.getElementById('login-form');
    if (!form) return;

    // Prefill remembered email
    const remembered = global.AgroStorage.read(global.AgroStorage.KEYS.REMEMBER, '');
    if (remembered) {
      const emailEl = document.getElementById('login-email');
      const remEl = document.getElementById('login-remember');
      if (emailEl) emailEl.value = remembered;
      if (remEl) remEl.checked = true;
    }

    // One-click demo autofill button
    document.getElementById('fill-demo-creds')?.addEventListener('click', () => {
      document.getElementById('login-email').value = 'farmer@agrosathi.demo';
      document.getElementById('login-password').value = 'Demo@2026';
      global.AgroUI.showToast('Demo credentials filled. Click Login to continue.');
    });

    // Forgot password demo modal
    document.getElementById('forgot-password-btn')?.addEventListener('click', () => {
      let modal = document.getElementById('forgot-demo-modal');
      if (modal) modal.remove();
      modal = document.createElement('div');
      modal.id = 'forgot-demo-modal';
      modal.className = 'modal-overlay open';
      modal.innerHTML = `
        <div class="modal modal-sm" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3>Password Reset (Demo)</h3>
            <button type="button" class="icon-btn" data-close><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <p style="font-size:0.9rem; color:var(--text-secondary); margin-bottom:12px;">
              This frontend demo stores accounts locally in your browser without an email server.
            </p>
            <div class="callout callout-success">
              <i data-lucide="key-round"></i>
              <div>
                <strong>Demo Account:</strong><br>
                Email: <code>farmer@agrosathi.demo</code><br>
                Password: <code>Demo@2026</code>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-primary btn-sm" data-close>Got It</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      global.AgroUI.refreshIcons();
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.closest('[data-close]')) modal.remove();
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors(form);

      const email = document.getElementById('login-email').value.trim().toLowerCase();
      const password = document.getElementById('login-password').value;
      const remember = document.getElementById('login-remember').checked;

      let valid = true;
      if (!email || !isValidEmail(email)) {
        setError('login-email', 'Please enter a valid email address.');
        valid = false;
      }
      if (!password) {
        setError('login-password', 'Please enter your password.');
        valid = false;
      }
      if (!valid) return;

      const users = global.AgroStorage.getUsers();
      const matched = users.find((u) => u.email.toLowerCase() === email && u.password === password);

      if (!matched) {
        setError('login-password', 'Invalid email or password. Try the demo account below.');
        global.AgroUI.showToast('Login failed. Check your credentials.', 'error');
        return;
      }

      global.AgroStorage.write(global.AgroStorage.KEYS.REMEMBER, remember ? email : '');
      global.AgroStorage.setSession(matched);
      global.AgroStorage.addActivity('profile', `Logged in to Farmer Dashboard as ${matched.fullName}.`);
      global.AgroUI.showToast(`Welcome back, ${matched.fullName}!`);

      setTimeout(() => {
        window.location.href = `${base()}pages/dashboard.html`;
      }, 550);
    });
  }

  function initRegisterForm() {
    const form = document.getElementById('register-form');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors(form);

      const fullName = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim().toLowerCase();
      const phone = document.getElementById('reg-phone').value.trim();
      const address = document.getElementById('reg-address').value.trim();
      const password = document.getElementById('reg-password').value;
      const confirmPassword = document.getElementById('reg-confirm').value;

      let valid = true;
      if (fullName.length < 2) {
        setError('reg-name', 'Please enter your full name.');
        valid = false;
      }
      if (!isValidEmail(email)) {
        setError('reg-email', 'Please enter a valid email address.');
        valid = false;
      }
      if (!isValidPhone(phone)) {
        setError('reg-phone', 'Please enter a valid phone number.');
        valid = false;
      }
      if (address.length < 3) {
        setError('reg-address', 'Please enter your address or district in Nepal.');
        valid = false;
      }
      if (password.length < 6) {
        setError('reg-password', 'Password must be at least 6 characters.');
        valid = false;
      }
      if (confirmPassword !== password) {
        setError('reg-confirm', 'Passwords do not match.');
        valid = false;
      }

      if (!valid) return;

      const users = global.AgroStorage.getUsers();
      if (users.some((u) => u.email.toLowerCase() === email)) {
        setError('reg-email', 'An account with this email already exists in demo storage.');
        global.AgroUI.showToast('Email already registered. Please login instead.', 'warning');
        return;
      }

      const newUser = {
        id: 'user-' + Date.now(),
        fullName,
        email,
        phone,
        address,
        farmName: `${fullName.split(' ')[0]}'s Smart Farm`,
        farmSize: '5 Ropani',
        primaryCrop: 'Mixed Seasonal Crops',
        password,
        role: 'Demo Farmer',
        joinedAt: new Date().toISOString().slice(0, 10)
      };

      users.push(newUser);
      global.AgroStorage.saveUsers(users);
      global.AgroStorage.setSession(newUser);
      global.AgroStorage.addActivity('profile', `Registered new demo farmer account: ${fullName}.`);
      global.AgroUI.showToast('Registration complete! Redirecting to dashboard...');

      setTimeout(() => {
        window.location.href = `${base()}pages/dashboard.html`;
      }, 650);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPasswordToggles();
    initLoginForm();
    initRegisterForm();
  });

  global.AgroAuth = { logout };
})(window);
