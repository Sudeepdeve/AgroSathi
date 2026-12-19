
#include "esp_camera.h"
#include <WiFi.h>
#include <WebServer.h>

// ===== WiFi Credentials =====
const char *ssid = "YOUR_HOTSPOT_NAME";
const char *password = "YOUR_HOTSPOT_PASSWORD";

// ===== AI Thinker ESP32-CAM Pins =====
#define PWDN_GPIO_NUM 32
#define RESET_GPIO_NUM -1
#define XCLK_GPIO_NUM 0
#define SIOD_GPIO_NUM 26
#define SIOC_GPIO_NUM 27

#define Y9_GPIO_NUM 35
#define Y8_GPIO_NUM 34
#define Y7_GPIO_NUM 39
#define Y6_GPIO_NUM 36
#define Y5_GPIO_NUM 21
#define Y4_GPIO_NUM 19
#define Y3_GPIO_NUM 18
#define Y2_GPIO_NUM 5
#define VSYNC_GPIO_NUM 25
#define HREF_GPIO_NUM 23
#define PCLK_GPIO_NUM 22

WebServer server(80);

// ===== Capture and send image =====
void captureImage()
{
    camera_fb_t *fb = esp_camera_fb_get();

    if (!fb)
    {
        server.send(500, "text/plain", "Camera capture failed");
        return;
    }

    server.sendHeader("Content-Disposition",
                      "inline; filename=capture.jpg");

    server.sendHeader("Access-Control-Allow-Origin", "*");

    server.setContentLength(fb->len);
    server.send(200, "image/jpeg", "");

    WiFiClient client = server.client();
    client.write(fb->buf, fb->len);

    esp_camera_fb_return(fb);
}

// ===== Main webpage =====
void handleRoot()
{
    String page = R"rawliteral(
  <!DOCTYPE html>
  <html>
  <head>
    <title>AgroSathi Camera</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body {
        font-family: Arial;
        text-align: center;
        background: #f2f5f2;
        padding: 20px;
      }
      h2 { color: #247a42; }
      img {
        width: 100%;
        max-width: 500px;
        border-radius: 12px;
        margin-top: 20px;
      }
      button {
        background: #247a42;
        color: white;
        border: none;
        padding: 14px 25px;
        border-radius: 8px;
        font-size: 16px;
        margin-top: 20px;
      }
    </style>
  </head>
  <body>
    <h2>AgroSathi Camera</h2>
    <p>ESP32-CAM is connected!</p>

    <img id="photo" src="/capture">

    <br>
    <button onclick="capture()">Capture Photo</button>

    <script>
      function capture() {
        document.getElementById("photo").src =
          "/capture?t=" + new Date().getTime();
      }
    </script>
  </body>
  </html>
  )rawliteral";

    server.send(200, "text/html", page);
}

// ===== Setup =====
void setup()
{
    Serial.begin(115200);
    Serial.println();

    camera_config_t config;

    config.ledc_channel = LEDC_CHANNEL_0;
    config.ledc_timer = LEDC_TIMER_0;

    config.pin_d0 = Y2_GPIO_NUM;
    config.pin_d1 = Y3_GPIO_NUM;
    config.pin_d2 = Y4_GPIO_NUM;
    config.pin_d3 = Y5_GPIO_NUM;
    config.pin_d4 = Y6_GPIO_NUM;
    config.pin_d5 = Y7_GPIO_NUM;
    config.pin_d6 = Y8_GPIO_NUM;
    config.pin_d7 = Y9_GPIO_NUM;

    config.pin_xclk = XCLK_GPIO_NUM;
    config.pin_pclk = PCLK_GPIO_NUM;
    config.pin_vsync = VSYNC_GPIO_NUM;
    config.pin_href = HREF_GPIO_NUM;

    config.pin_sccb_sda = SIOD_GPIO_NUM;
    config.pin_sccb_scl = SIOC_GPIO_NUM;

    config.pin_pwdn = PWDN_GPIO_NUM;
    config.pin_reset = RESET_GPIO_NUM;

    config.xclk_freq_hz = 20000000;
    config.pixel_format = PIXFORMAT_JPEG;

    if (psramFound())
    {
        config.frame_size = FRAMESIZE_SVGA;
        config.jpeg_quality = 10;
        config.fb_count = 2;
    }
    else
    {
        config.frame_size = FRAMESIZE_VGA;
        config.jpeg_quality = 12;
        config.fb_count = 1;
    }

    // Initialize camera
    esp_err_t err = esp_camera_init(&config);

    if (err != ESP_OK)
    {
        Serial.printf("Camera initialization failed: 0x%x\n", err);
        return;
    }

    Serial.println("Camera initialized successfully!");

    // Connect WiFi
    WiFi.begin(ssid, password);
    WiFi.setSleep(false);

    Serial.print("Connecting to WiFi");

    while (WiFi.status() != WL_CONNECTED)
    {
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println("WiFi connected!");

    Serial.print("Camera IP Address: ");
    Serial.println(WiFi.localIP());

    // Start web server
    server.on("/", HTTP_GET, handleRoot);
    server.on("/capture", HTTP_GET, captureImage);

    server.begin();

    Serial.println("Web server started!");
    Serial.println("Open the IP address on your phone.");
}

// ===== Main loop =====
void loop()
{
    server.handleClient();
}
