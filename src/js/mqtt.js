/* ==========================================================================
   AgroSathi - Real-Time HiveMQ Cloud MQTT.js Client (Read-Only)
   Connects strictly via WSS to agrosathi/sensors/greenhouse.
   NEVER fabricates sensor readings. Does NOT publish relay control commands.
   ========================================================================== */

(function () {
  "use strict";

  const BASE_CFG = Object.assign(
    {
      host: "noblecuckoo-6c3ff992.a01.euc1.aws.hivemq.cloud",
      port: 8884,
      path: "/mqtt",
      url: "wss://noblecuckoo-6c3ff992.a01.euc1.aws.hivemq.cloud:8884/mqtt",
      topic: "agrosathi/sensors/greenhouse",
      username: "agrosathi-web",
      password: "agrosathi-web",
      reconnectPeriodMs: 5000,
      connectTimeoutMs: 12000,
      keepaliveSec: 60
    },
    window.AGROSATHI_MQTT_CONFIG || {}
  );

  let client = null;
  let status = {
    state: "unconfigured", // unconfigured | connecting | connected | disconnected | error
    label: "Credentials Required",
    detail: "Supply a read-only HiveMQ web credential in Settings or js/mqtt-config.js to connect.",
    hasCredentials: false
  };
  let latestReading = null;
  let latestRaw = null;
  let lastReceivedAt = null;
  let history = []; // Real ESP32 readings received in this browser session only (max 30)
  const MAX_HISTORY = 30;
  let messageCount = 0;

  /* ------------------------------------------------------------------------
     Resolve credentials (Session -> Local opt-in -> Config file)
     ------------------------------------------------------------------------ */
  function getStoredCredentials() {
    try {
      const sRaw = sessionStorage.getItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_SESSION);
      if (sRaw) {
        const parsed = JSON.parse(sRaw);
        if (parsed && parsed.username) return Object.assign({ source: "session" }, parsed);
      }
    } catch (err) {
      console.warn("MQTT session creds error:", err);
    }

    try {
      const lRaw = localStorage.getItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_LOCAL);
      if (lRaw) {
        const parsed = JSON.parse(lRaw);
        if (parsed && parsed.username) return Object.assign({ source: "local" }, parsed);
      }
    } catch (err) {
      console.warn("MQTT local creds error:", err);
    }

    if (BASE_CFG.username) {
      return {
        username: BASE_CFG.username,
        password: BASE_CFG.password || "",
        source: "config"
      };
    }

    return null;
  }

  function saveCredentials(username, password, persistLocal) {
    const payload = {
      username: String(username || "").trim(),
      password: String(password || "")
    };
    sessionStorage.removeItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_SESSION);
    localStorage.removeItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_LOCAL);

    if (!payload.username) return false;

    if (persistLocal) {
      localStorage.setItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_LOCAL, JSON.stringify(payload));
    } else {
      sessionStorage.setItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_SESSION, JSON.stringify(payload));
    }
    return true;
  }

  function clearCredentials() {
    sessionStorage.removeItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_SESSION);
    localStorage.removeItem(window.AgroApp.STORAGE_KEYS.MQTT_CREDS_LOCAL);
    disconnect();
    setStatus(
      "unconfigured",
      "Credentials Required",
      "Saved browser credentials cleared. Add a read-only credential to connect.",
      false
    );
  }

  /* ------------------------------------------------------------------------
     Event Dispatchers
     ------------------------------------------------------------------------ */
  function setStatus(state, label, detail, hasCredentials) {
    status = {
      state: state,
      label: label,
      detail: detail || "",
      hasCredentials: typeof hasCredentials === "boolean" ? hasCredentials : status.hasCredentials
    };
    window.dispatchEvent(new CustomEvent("agrosathi:mqtt-status", { detail: Object.assign({}, status) }));
  }

  /* ------------------------------------------------------------------------
     Safe ESP32 Payload Parser
     Expected JSON:
     {
       "temperature": 18.6,
       "humidity": 65,
       "tds_raw": 0,
       "soil_raw": 1000,
       "soil_moisture": 97.06,
       "soil_valid": true,
       "pump": "OFF",
       "fan": "OFF"
     }
     ------------------------------------------------------------------------ */
  function toFiniteNumber(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function normalizeActuator(val) {
    if (typeof val === "string") {
      const upper = val.trim().toUpperCase();
      if (upper === "ON" || upper === "OFF") return upper;
      return upper || null;
    }
    if (typeof val === "boolean") return val ? "ON" : "OFF";
    return null;
  }

  function parsePayload(rawText) {
    let obj;
    try {
      obj = JSON.parse(rawText);
    } catch (err) {
      return { ok: false, error: "Received non-JSON message from broker." };
    }

    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { ok: false, error: "MQTT payload is not a valid JSON object." };
    }

    const reading = {
      temperature: toFiniteNumber(obj.temperature),
      humidity: toFiniteNumber(obj.humidity),
      tds_raw: toFiniteNumber(obj.tds_raw),
      soil_raw: toFiniteNumber(obj.soil_raw),
      soil_moisture: toFiniteNumber(obj.soil_moisture),
      soil_valid: typeof obj.soil_valid === "boolean" ? obj.soil_valid : null,
      pump: normalizeActuator(obj.pump),
      fan: normalizeActuator(obj.fan)
    };

    const hasAnyField =
      reading.temperature !== null ||
      reading.humidity !== null ||
      reading.tds_raw !== null ||
      reading.soil_moisture !== null ||
      reading.pump !== null ||
      reading.fan !== null;

    if (!hasAnyField) {
      return { ok: false, error: "JSON message did not contain expected AgroSathi sensor fields." };
    }

    return { ok: true, reading: reading, raw: obj };
  }

  /* ------------------------------------------------------------------------
     Connect / Disconnect
     ------------------------------------------------------------------------ */
  function disconnect() {
    if (client) {
      try {
        client.removeAllListeners();
        client.end(true);
      } catch (err) {
        console.warn("MQTT disconnect cleanup:", err);
      }
      client = null;
    }
  }

  function connect() {
    disconnect();

    const creds = getStoredCredentials();
    if (!creds || !creds.username) {
      setStatus(
        "unconfigured",
        "Credentials Required",
        "No read-only HiveMQ web credential configured. Add one in Settings or js/mqtt-config.js.",
        false
      );
      return false;
    }

    if (typeof window.mqtt === "undefined" || typeof window.mqtt.connect !== "function") {
      setStatus(
        "error",
        "MQTT.js Unavailable",
        "MQTT.js library could not be loaded. Check your internet connection or include a local copy.",
        true
      );
      return false;
    }

    setStatus("connecting", "Connecting", "Connecting to HiveMQ Cloud over WSS…", true);

    const clientId = "agrosathi_web_" + Math.random().toString(16).slice(2, 10);

    try {
      client = window.mqtt.connect(BASE_CFG.url, {
        clientId: clientId,
        username: creds.username,
        password: creds.password || "",
        clean: true,
        protocol: "wss",
        reconnectPeriod: BASE_CFG.reconnectPeriodMs,
        connectTimeout: BASE_CFG.connectTimeoutMs,
        keepalive: BASE_CFG.keepaliveSec
      });
    } catch (err) {
      setStatus("error", "Connection Error", err.message || "Failed to initialize MQTT client.", true);
      return false;
    }

    client.on("connect", function () {
      setStatus(
        "connected",
        "Connected",
        "Connected to HiveMQ Cloud. Subscribing to " + BASE_CFG.topic + "…",
        true
      );
      client.subscribe(BASE_CFG.topic, { qos: BASE_CFG.qos || 0 }, function (err) {
        if (err) {
          setStatus("error", "Error", "Connected, but failed to subscribe: " + err.message, true);
        } else {
          setStatus(
            "connected",
            "Connected",
            lastReceivedAt
              ? "Subscribed to " + BASE_CFG.topic + " (QoS " + (BASE_CFG.qos || 0) + ", live ESP32 data)."
              : "Subscribed to " + BASE_CFG.topic + " (QoS " + (BASE_CFG.qos || 0) + "). Waiting for sensor data...",
            true
          );
        }
      });
    });

    client.on("reconnect", function () {
      setStatus("connecting", "Connecting", "Connection dropped. Reconnecting to HiveMQ Cloud…", true);
    });

    client.on("offline", function () {
      setStatus("disconnected", "Disconnected", "MQTT client is offline. Waiting to reconnect…", true);
    });

    client.on("close", function () {
      if (status.state !== "unconfigured" && status.state !== "error") {
        setStatus("disconnected", "Disconnected", "Connection to HiveMQ Cloud closed.", true);
      }
    });

    client.on("error", function (err) {
      const msg = err && err.message ? err.message : "Unknown MQTT connection error.";
      const isAuth = /not authorized|bad user name|connack/i.test(msg);
      setStatus(
        "error",
        "Error",
        isAuth
          ? "HiveMQ rejected the read-only credentials. Verify username, password, and topic permissions."
          : msg,
        true
      );
      window.dispatchEvent(new CustomEvent("agrosathi:mqtt-error", { detail: { message: msg } }));
    });

    client.on("message", function (topic, payload) {
      if (topic !== BASE_CFG.topic) return;
      const text = payload ? payload.toString() : "";
      const parsed = parsePayload(text);
      if (!parsed.ok) {
        console.warn("AgroSathi ignored invalid MQTT message:", parsed.error);
        window.dispatchEvent(new CustomEvent("agrosathi:mqtt-error", { detail: { message: parsed.error } }));
        return;
      }

      latestReading = parsed.reading;
      latestRaw = parsed.raw;
      lastReceivedAt = new Date().toISOString();
      messageCount += 1;

      history.push({
        timestamp: lastReceivedAt,
        temperature: parsed.reading.temperature,
        humidity: parsed.reading.humidity,
        soil_moisture: parsed.reading.soil_valid === false ? null : parsed.reading.soil_moisture
      });
      if (history.length > MAX_HISTORY) {
        history = history.slice(history.length - MAX_HISTORY);
      }

      window.dispatchEvent(
        new CustomEvent("agrosathi:mqtt-data", {
          detail: {
            reading: latestReading,
            raw: latestRaw,
            receivedAt: lastReceivedAt,
            messageCount: messageCount,
            history: history.slice()
          }
        })
      );
    });

    return true;
  }

  function getSnapshot() {
    const creds = getStoredCredentials();
    return {
      config: Object.assign({}, BASE_CFG, { username: creds ? creds.username : "", credSource: creds ? creds.source : "none" }),
      status: Object.assign({}, status),
      reading: latestReading,
      raw: latestRaw,
      lastReceivedAt: lastReceivedAt,
      messageCount: messageCount,
      history: history.slice()
    };
  }

  /* ------------------------------------------------------------------------
     Shared Condition Evaluator (Preliminary configurable thresholds)
     ------------------------------------------------------------------------ */
  function evaluateConditions(reading, thresholds) {
    const items = [];
    if (!reading) {
      return [
        {
          level: "neutral",
          title: "Waiting for sensor data",
          message: "No live ESP32 readings received yet. Condition checks run automatically when real MQTT data arrives."
        }
      ];
    }

    const th = Object.assign({}, window.AgroApp.DEFAULT_THRESHOLDS, thresholds || {});

    // Soil Moisture
    if (reading.soil_valid === false) {
      items.push({
        level: "warn",
        title: "Soil Sensor Reading Invalid",
        message: "ESP32 reported soil_valid: false. Check soil moisture probe wiring or calibration."
      });
    } else if (reading.soil_moisture !== null) {
      if (reading.soil_moisture < th.soilMoistureLow) {
        items.push({
          level: "warn",
          title: "Soil may be dry.",
          message: "Soil moisture is " + reading.soil_moisture.toFixed(2) + "% (below configured limit of " + th.soilMoistureLow + "%)."
        });
      } else {
        items.push({
          level: "ok",
          title: "Soil moisture within configured limits.",
          message: "Current soil moisture is " + reading.soil_moisture.toFixed(2) + "% (threshold: ≥ " + th.soilMoistureLow + "%)."
        });
      }
    }

    // Temperature
    if (reading.temperature !== null) {
      if (reading.temperature > th.tempHigh) {
        items.push({
          level: "danger",
          title: "Temperature warning.",
          message: "Greenhouse temperature is " + reading.temperature.toFixed(1) + " °C (above configured limit of " + th.tempHigh + " °C)."
        });
      } else {
        items.push({
          level: "ok",
          title: "Temperature within configured limits.",
          message: "Current temperature is " + reading.temperature.toFixed(1) + " °C (threshold: ≤ " + th.tempHigh + " °C)."
        });
      }
    }

    // Humidity
    if (reading.humidity !== null) {
      if (reading.humidity > th.humidityHigh) {
        items.push({
          level: "warn",
          title: "High humidity notice.",
          message: "Humidity is " + reading.humidity.toFixed(0) + "% (above configured limit of " + th.humidityHigh + "%)."
        });
      } else {
        items.push({
          level: "ok",
          title: "Humidity within configured limits.",
          message: "Current humidity is " + reading.humidity.toFixed(0) + "% (threshold: ≤ " + th.humidityHigh + "%)."
        });
      }
    }

    // TDS Raw
    if (reading.tds_raw !== null && reading.tds_raw > th.tdsHigh) {
      items.push({
        level: "warn",
        title: "Elevated TDS raw value.",
        message: "TDS raw value is " + reading.tds_raw + " (above preliminary limit of " + th.tdsHigh + "). Verify water quality."
      });
    }

    return items;
  }

  window.AgroMQTT = {
    BASE_CONFIG: BASE_CFG,
    connect: connect,
    disconnect: disconnect,
    getSnapshot: getSnapshot,
    getStoredCredentials: getStoredCredentials,
    saveCredentials: saveCredentials,
    clearCredentials: clearCredentials,
    evaluateConditions: evaluateConditions,
    parsePayload: parsePayload
  };
})();
