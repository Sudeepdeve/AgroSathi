#include <WiFi.h>
#include <WebServer.h>

// Wi-Fi credentials (Must be 2.4 GHz)
const char *ssid = "YOUR_WIFI_NAME";
const char *password = "YOUR_WIFI_PASSWORD";

// Web server
WebServer server(80);

// L298N motor driver pins
#define ENA 25
#define IN1 26
#define IN2 27

#define ENB 33
#define IN3 14
#define IN4 13

// PWM settings
const int PWM_FREQ = 1000;
const int PWM_RESOLUTION = 8;

int motorSpeed = 200; // Range: 0-255 (200+ recommended for 4 TT motors)

// Safety timeout
unsigned long lastCommandTime = 0;
const unsigned long COMMAND_TIMEOUT = 1500;

String currentMovement = "stop";

// Soft-start helper to prevent sudden battery voltage drop (brownout)
void applyMotorPower(int targetSpeed)
{
    if (targetSpeed == 0)
    {
        ledcWrite(ENA, 0);
        ledcWrite(ENB, 0);
        return;
    }

    // If starting from a full stop, ramp up gently over ~120ms
    if (currentMovement == "stop")
    {
        for (int s = 100; s <= targetSpeed; s += 30)
        {
            ledcWrite(ENA, s);
            ledcWrite(ENB, s);
            delay(20);
        }
    }
    ledcWrite(ENA, targetSpeed);
    ledcWrite(ENB, targetSpeed);
}

// Stop both motors
void stopCar()
{
    digitalWrite(IN1, LOW);
    digitalWrite(IN2, LOW);
    digitalWrite(IN3, LOW);
    digitalWrite(IN4, LOW);

    applyMotorPower(0);
    currentMovement = "stop";
}

// Move forward
void moveForward()
{
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);

    digitalWrite(IN3, HIGH);
    digitalWrite(IN4, LOW);

    applyMotorPower(motorSpeed);
    currentMovement = "forward";
}

// Move backward
void moveBackward()
{
    digitalWrite(IN1, LOW);
    digitalWrite(IN2, HIGH);

    digitalWrite(IN3, LOW);
    digitalWrite(IN4, HIGH);

    applyMotorPower(motorSpeed);
    currentMovement = "backward";
}

// Turn left
void turnLeft()
{
    digitalWrite(IN1, LOW);
    digitalWrite(IN2, HIGH);

    digitalWrite(IN3, HIGH);
    digitalWrite(IN4, LOW);

    applyMotorPower(motorSpeed);
    currentMovement = "left";
}

// Turn right
void turnRight()
{
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);

    digitalWrite(IN3, LOW);
    digitalWrite(IN4, HIGH);

    applyMotorPower(motorSpeed);
    currentMovement = "right";
}

// Handle movement commands
void handleMove()
{
    if (!server.hasArg("direction"))
    {
        server.send(400, "text/plain", "Missing direction");
        return;
    }

    String direction = server.arg("direction");

    if (direction == "forward")
    {
        moveForward();
    }
    else if (direction == "backward")
    {
        moveBackward();
    }
    else if (direction == "left")
    {
        turnLeft();
    }
    else if (direction == "right")
    {
        turnRight();
    }
    else
    {
        stopCar();
    }

    lastCommandTime = millis();
    server.send(200, "text/plain", "OK");
}

// Handle speed changes
void handleSpeed()
{
    if (server.hasArg("value"))
    {
        motorSpeed = constrain(server.arg("value").toInt(), 0, 255);

        if (currentMovement != "stop")
        {
            ledcWrite(ENA, motorSpeed);
            ledcWrite(ENB, motorSpeed);
        }
    }

    server.send(200, "text/plain", "Speed updated");
}

// Control webpage
void handleRoot()
{
    String page = R"rawliteral(
  <!DOCTYPE html>
  <html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
    <title>FarmPulse AI - Robot Control</title>

    <style>
      body {
        font-family: Arial, sans-serif;
        text-align: center;
        background: #f2f5f8;
        margin: 0;
        padding: 20px;
        user-select: none;
        -webkit-user-select: none;
      }

      h2 { color: #183b32; margin-bottom: 4px; }
      p { color: #4a5568; margin-top: 0; }

      button {
        width: 90px;
        height: 65px;
        margin: 6px;
        font-size: 25px;
        border: none;
        border-radius: 12px;
        background: #187b55;
        color: white;
        touch-action: manipulation;
      }

      button:active {
        transform: scale(0.95);
        background: #125e40;
      }

      .stop { background: #d94343; }
      .stop:active { background: #b03030; }
      input { width: 80%; max-width: 300px; }
    </style>
  </head>

  <body>
    <h2>FarmPulse AI</h2>
    <p>Robot Control Panel</p>

    <div>
      <button
        onpointerdown="startMove('forward')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">↑</button>
    </div>

    <div>
      <button
        onpointerdown="startMove('left')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">←</button>

      <button class="stop" onclick="stopMove()">■</button>

      <button
        onpointerdown="startMove('right')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">→</button>
    </div>

    <div>
      <button
        onpointerdown="startMove('backward')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">↓</button>
    </div>

    <p style="margin-top: 16px;">Motor Speed: <span id="speedValue">200</span></p>
    <input type="range" min="100" max="255" value="200"
      oninput="updateSpeed(this.value)">

    <script>
      let heartbeat = null;
      let isSending = false;

      function sendCommand(direction) {
        // Always let 'stop' through immediately; skip overlapping move requests
        if (isSending && direction !== 'stop') return;
        isSending = true;

        fetch('/move?direction=' + direction)
          .catch(() => {})
          .finally(() => {
            isSending = false;
          });
      }

      function startMove(direction) {
        clearInterval(heartbeat);
        sendCommand(direction);

        // Heartbeat keeps timeout alive without flooding the ESP32
        heartbeat = setInterval(() => {
          sendCommand(direction);
        }, 500);
      }

      function stopMove() {
        clearInterval(heartbeat);
        heartbeat = null;
        sendCommand('stop');
      }

      function updateSpeed(value) {
        document.getElementById('speedValue').innerText = value;
        fetch('/speed?value=' + value).catch(() => {});
      }

      window.addEventListener('pointerup', stopMove);
      window.addEventListener('blur', stopMove);
    </script>
  </body>
  </html>
  )rawliteral";

    server.send(200, "text/html", page);
}

void setup()
{
    Serial.begin(115200);
    delay(200);

    // Configure motor direction pins
    pinMode(IN1, OUTPUT);
    pinMode(IN2, OUTPUT);
    pinMode(IN3, OUTPUT);
    pinMode(IN4, OUTPUT);

    // Assign separate PWM channels (0 and 1) for ENA and ENB
    ledcAttachChannel(ENA, PWM_FREQ, PWM_RESOLUTION, 0);
    ledcAttachChannel(ENB, PWM_FREQ, PWM_RESOLUTION, 1);

    stopCar();

    // Connect to Wi-Fi with sleep disabled for fast response
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);
    WiFi.begin(ssid, password);

    Serial.print("Connecting to Wi-Fi");

    unsigned long startTime = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - startTime < 20000)
    {
        delay(500);
        Serial.print(".");
    }

    if (WiFi.status() != WL_CONNECTED)
    {
        Serial.println("\nWi-Fi connection failed! Restarting...");
        delay(2000);
        ESP.restart();
    }

    Serial.println("\nWi-Fi connected!");
    Serial.print("Robot IP address: ");
    Serial.println(WiFi.localIP());

    // Configure webpage routes
    server.on("/", handleRoot);
    server.on("/move", handleMove);
    server.on("/speed", handleSpeed);

    server.begin();
    Serial.println("Robot control server started!");
}

void loop()
{
    // Auto-reconnect if Wi-Fi ever drops
    if (WiFi.status() != WL_CONNECTED)
    {
        stopCar();
        WiFi.reconnect();
        delay(500);
        return;
    }

    server.handleClient();

    // Stop motors if commands stop arriving
    if (currentMovement != "stop" && millis() - lastCommandTime > COMMAND_TIMEOUT)
    {
        stopCar();
    }
}
