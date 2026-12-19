/**
 * AgroSathi Centralized API Service
 * Same-origin fetch wrapper for the PHP/MySQL REST backend.
 * - Uses PHP session cookies (credentials: 'include') as the ONLY auth source of truth.
 * - Automatically attaches X-CSRF-Token on state-changing requests (kept in memory only).
 * - Never stores passwords, database credentials, or Blynk tokens in the browser.
 */

(function (global) {
  'use strict';

  function detectApiBase() {
    if (global.AGROSATHI_API_BASE) {
      return String(global.AGROSATHI_API_BASE).replace(/\/+$/, '');
    }
    const path = global.location.pathname;
    // Strip filename (e.g. /AgroSathi/dashboard.html -> /AgroSathi/api)
    const dir = path.replace(/\/[^/]*$/, '');
    return `${dir}/api`;
  }

  class ApiError extends Error {
    constructor(message, status = 0, code = 'NETWORK_ERROR', errors = null, payload = null) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.errors = errors;
      this.payload = payload;
    }

    formatDetails() {
      if (!this.errors || typeof this.errors !== 'object') {
        return this.message;
      }
      const parts = [];
      for (const value of Object.values(this.errors)) {
        if (Array.isArray(value)) {
          parts.push(...value);
        } else if (typeof value === 'string') {
          parts.push(value);
        }
      }
      return parts.length > 0 ? parts.join(' ') : this.message;
    }
  }

  const baseUrl = detectApiBase();
  let csrfToken = '';
  let csrfPromise = null;

  function setCsrfToken(token) {
    if (typeof token === 'string' && token.length > 0) {
      csrfToken = token;
    }
  }

  function clearCsrfToken() {
    csrfToken = '';
  }

  async function ensureCsrfToken(forceRefresh = false) {
    if (csrfToken && !forceRefresh) {
      return csrfToken;
    }
    if (csrfPromise && !forceRefresh) {
      return csrfPromise;
    }
    csrfPromise = (async () => {
      try {
        const res = await fetch(`${baseUrl}/auth/csrf.php`, {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        const payload = await res.json().catch(() => null);
        const token = payload?.data?.csrf_token || '';
        setCsrfToken(token);
        return token;
      } finally {
        csrfPromise = null;
      }
    })();
    return csrfPromise;
  }

  function buildUrl(endpoint, params) {
    const clean = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = new URL(`${baseUrl}${clean}`, global.location.origin);
    if (params && typeof params === 'object') {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }
    return url.pathname + url.search;
  }

  async function request(method, endpoint, { params = null, body = null, skipCsrf = false, timeoutMs = 15000 } = {}, _retried = false) {
    const upper = method.toUpperCase();
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(upper);

    const headers = { Accept: 'application/json' };
    if (isMutating && !skipCsrf) {
      const token = await ensureCsrfToken(false);
      if (token) {
        headers['X-CSRF-Token'] = token;
      }
    }

    const fetchOpts = {
      method: upper,
      credentials: 'include',
      headers,
    };

    if (body !== null && body !== undefined && upper !== 'GET' && upper !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(body);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer = null;
    if (controller) {
      fetchOpts.signal = controller.signal;
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }

    let response;
    let payload = null;

    try {
      response = await fetch(buildUrl(endpoint, params), fetchOpts);
      const text = await response.text();
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = null;
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new ApiError('Request timed out. Please check your connection and try again.', 0, 'TIMEOUT');
      }
      throw new ApiError(
        'Unable to reach the AgroSathi server. Ensure Apache and MySQL are running.',
        0,
        'NETWORK_ERROR'
      );
    } finally {
      if (timer) clearTimeout(timer);
    }

    // Capture fresh CSRF token whenever backend returns one
    if (payload?.data?.csrf_token) {
      setCsrfToken(payload.data.csrf_token);
    }

    // Auto-refresh CSRF token once if invalid/missing
    if (
      response.status === 403 &&
      !_retried &&
      isMutating &&
      !skipCsrf &&
      (payload?.error_code === 'CSRF_TOKEN_INVALID' || payload?.error_code === 'CSRF_TOKEN_MISSING')
    ) {
      await ensureCsrfToken(true);
      return request(method, endpoint, { params, body, skipCsrf, timeoutMs }, true);
    }

    if (!response.ok || (payload && payload.success === false)) {
      const msg = payload?.message || `Request failed (HTTP ${response.status}).`;
      const err = new ApiError(
        msg,
        response.status,
        payload?.error_code || `HTTP_${response.status}`,
        payload?.errors || null,
        payload
      );
      if (response.status === 401 && typeof global.onAgroSathiUnauthorized === 'function') {
        global.onAgroSathiUnauthorized(err);
      }
      throw err;
    }

    if (payload === null) {
      throw new ApiError('Unexpected non-JSON response from server.', response.status, 'INVALID_RESPONSE');
    }

    return payload;
  }

  global.AgroAPI = {
    baseUrl,
    ApiError,
    setCsrfToken,
    clearCsrfToken,
    ensureCsrfToken,
    get: (endpoint, params = null, opts = {}) => request('GET', endpoint, { ...opts, params }),
    post: (endpoint, body = {}, opts = {}) => request('POST', endpoint, { ...opts, body }),
    put: (endpoint, body = {}, opts = {}) => request('PUT', endpoint, { ...opts, body }),
    patch: (endpoint, body = {}, opts = {}) => request('PATCH', endpoint, { ...opts, body }),
    del: (endpoint, body = null, params = null, opts = {}) => request('DELETE', endpoint, { ...opts, body, params }),
  };
})(window);
