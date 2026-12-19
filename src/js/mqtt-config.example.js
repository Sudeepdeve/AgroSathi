/* ==========================================================================
   AgroSathi - HiveMQ Cloud MQTT WebSocket Configuration (Template)
   Copy this file to js/mqtt-config.js and fill in your READ-ONLY web creds.
   NOTE: js/mqtt-config.js is ignored by .gitignore to avoid committing secrets.
   Browser-side credentials remain publicly inspectable in DevTools.
   ========================================================================== */

window.AGROSATHI_MQTT_CONFIG = {
  host: "noblecuckoo-6c3ff992.a01.euc1.aws.hivemq.cloud",
  protocol: "wss",
  port: 8884,
  path: "/mqtt",
  url: "wss://noblecuckoo-6c3ff992.a01.euc1.aws.hivemq.cloud:8884/mqtt",
  topic: "agrosathi/sensors/greenhouse",
  qos: 0,

  // Read-only HiveMQ Cloud credential (Subscribe allowed, Publish denied)
  username: "agrosathi-web",
  password: "agrosathi-web",

  reconnectPeriodMs: 5000,
  connectTimeoutMs: 12000,
  keepaliveSec: 60
};
