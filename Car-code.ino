
#include <WiFi.h>
#include <WebServer.h>

// Wi-Fi credentials
const char* ssid = "YOUR_WIFI_NAME";
const char* password = "YOUR_WIFI_PASSWORD";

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

int motorSpeed = 180; // Range: 0-255

// Safety timeout
unsigned long lastCommandTime = 0;
const unsigned long COMMAND_TIMEOUT = 1500;

String currentMovement = "stop";

// Stop both motors
void stopCar() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, LOW);

  ledcWrite(ENA, 0);
  ledcWrite(ENB, 0);

  currentMovement = "stop";
}

// Move forward
void moveForward() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);

  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);

  ledcWrite(ENA, motorSpeed);
  ledcWrite(ENB, motorSpeed);

  currentMovement = "forward";
}

// Move backward
void moveBackward() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);

  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);

  ledcWrite(ENA, motorSpeed);
  ledcWrite(ENB, motorSpeed);

  currentMovement = "backward";
}

// Turn left
void turnLeft() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);

  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);

  ledcWrite(ENA, motorSpeed);
  ledcWrite(ENB, motorSpeed);

  currentMovement = "left";
}

// Turn right
void turnRight() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);

  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);

  ledcWrite(ENA, motorSpeed);
  ledcWrite(ENB, motorSpeed);

  currentMovement = "right";
}

// Handle movement commands
void handleMove() {
  if (!server.hasArg("direction")) {
    server.send(400, "text/plain", "Missing direction");
    return;
  }

  String direction = server.arg("direction");

  if (direction == "forward") {
    moveForward();
  }
  else if (direction == "backward") {
    moveBackward();
  }
  else if (direction == "left") {
    turnLeft();
  }
  else if (direction == "right") {
    turnRight();
  }
  else {
    stopCar();
  }

  lastCommandTime = millis();

  server.send(200, "text/plain", "OK");
}

// Handle speed changes
void handleSpeed() {
  if (server.hasArg("value")) {
    motorSpeed = constrain(server.arg("value").toInt(), 0, 255);

    if (currentMovement != "stop") {
      ledcWrite(ENA, motorSpeed);
      ledcWrite(ENB, motorSpeed);
    }
  }

  server.send(200, "text/plain", "Speed updated");
}

// Control webpage
void handleRoot() {
  String page = R"rawliteral(
  <!DOCTYPE html>
  <html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>FarmPulse AI - Robot Control</title>

    <style>
      body {
        font-family: Arial;
        text-align: center;
        background: #f2f5f8;
        margin: 0;
        padding: 20px;
      }

      h2 { color: #183b32; }

      button {
        width: 90px;
        height: 65px;
        margin: 6px;
        font-size: 25px;
        border: none;
        border-radius: 12px;
        background: #187b55;
        color: white;
      }

      .stop { background: #d94343; }
      input { width: 80%; }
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
        onpointercancel="stopMove()">&#8593;</button>
    </div>

    <div>
      <button
        onpointerdown="startMove('left')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">&#8592;</button>

      <button class="stop" onclick="stopMove()">&#9632;</button>

      <button
        onpointerdown="startMove('right')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">&#8594;</button>
    </div>

    <div>
      <button
        onpointerdown="startMove('backward')"
        onpointerup="stopMove()"
        onpointerleave="stopMove()"
        onpointercancel="stopMove()">&#8595;</button>
    </div>

    <p>Motor Speed: <span id="speedValue">180</span></p>
    <input type="range" min="0" max="255" value="180"
      oninput="updateSpeed(this.value)">

    <script>
      let heartbeat;

      function sendCommand(direction) {
        fetch('/move?direction=' + direction).catch(() => {});
      }

      function startMove(direction) {
        clearInterval(heartbeat);
        sendCommand(direction);

        // Keep sending commands while the button is held
        heartbeat = setInterval(() => {
          sendCommand(direction);
        }, 400);
      }

      function stopMove() {
        clearInterval(heartbeat);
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

void setup() {
  Serial.begin(115200);

  // Configure motor pins
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);

  // Configure PWM
  ledcAttach(ENA, PWM_FREQ, PWM_RESOLUTION);
  ledcAttach(ENB, PWM_FREQ, PWM_RESOLUTION);

  stopCar();

  // Connect to Wi-Fi
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  Serial.print("Connecting to Wi-Fi");

  unsigned long startTime = millis();

  while (WiFi.status() != WL_CONNECTED &&
         millis() - startTime < 20000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("\nWi-Fi connection failed!");
    return;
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

void loop() {
  server.handleClient();

  // Stop motors if commands stop arriving
  if (currentMovement != "stop" &&
      millis() - lastCommandTime > COMMAND_TIMEOUT) {
    stopCar();
  }
}
