/* ============================================================
   AgroSathi Blynk IoT API Configuration Module
   ------------------------------------------------------------
   SECURITY NOTICE:
   NEVER commit a real Blynk Authentication Token into a public
   frontend repository (like GitHub Pages). For production use,
   route Blynk requests through a secure backend proxy (Node.js,
   Cloudflare Worker, or PHP/Python API) that stores your token
   in environment variables.
   ============================================================ */

(function (global) {
  'use strict';

  const BLYNK_CONFIG = {
    // Base endpoint for Blynk Cloud HTTP API
    baseUrl: 'https://blynk.cloud/external/api/get',

    // PLACEHOLDER ONLY — Replace via secure backend proxy in production
    authToken: 'YOUR_BLYNK_AUTH_TOKEN_PLACEHOLDER',

    // Virtual Pin mappings (adjust to match your Blynk template)
    virtualPins: {
      soilMoisture: 'V0',   // Soil Moisture (%)
      temperature: 'V1',    // Ambient Temperature (°C)
      humidity: 'V2',       // Relative Humidity (%)
      soilPh: 'V3',         // Soil pH (0 - 14)
      waterLevel: 'V4',     // Tank Water Level (%)
      lightIntensity: 'V5'  // Light Intensity (lux)
    },

    // Polling interval in milliseconds when monitoring is active
    refreshIntervalMs: 4000,

    // Request timeout in milliseconds
    requestTimeoutMs: 6000,

    // Safe threshold rules for Live Detection warnings
    thresholds: {
      soilMoistureLow: 35,
      soilMoistureHigh: 85,
      temperatureHigh: 32,
      temperatureLow: 10,
      humidityLow: 35,
      humidityHigh: 85,
      soilPhLow: 5.5,
      soilPhHigh: 7.5,
      waterLevelLow: 25,
      lightIntensityLow: 180
    },

    /**
     * Checks whether a real Blynk token appears to be configured.
     */
    isConfigured: function () {
      const token = (this.authToken || '').trim();
      return (
        token.length > 10 &&
        !token.includes('YOUR_BLYNK') &&
        !token.includes('PLACEHOLDER')
      );
    },

    /**
     * Builds the Blynk HTTP GET URL for a specific virtual pin.
     */
    buildPinUrl: function (pin) {
      const params = new URLSearchParams({ token: this.authToken });
      params.append(pin, '');
      // Blynk format: https://blynk.cloud/external/api/get?token=TOKEN&V0
      return `${this.baseUrl}?token=${encodeURIComponent(this.authToken)}&${encodeURIComponent(pin)}`;
    }
  };

  global.AGRO_BLYNK_CONFIG = BLYNK_CONFIG;
})(window);
