// ==========================================
// AgroSathi - Agricultural Robot
// Main Controller: ESP32 DevKit
// ==========================================

// ---------- Motor Driver Pins (L298N) ----------

// Left Motor
#define IN1 26
#define IN2 27
#define ENA 25

// Right Motor
#define IN3 14
#define IN4 12
#define ENB 13

// ---------- Sensor Pins ----------

// DHT11 Temperature and Humidity Sensor
#define DHT_PIN 4

// Ultrasonic Sensor (if used)
#define TRIG_PIN 5
#define ECHO_PIN 18

// ---------- Motor Control Variables ----------

int motorSpeed = 180;                   // PWM speed (0-255)
const float obstacleThresholdCm = 25.0; // Added: safe stopping distance

// ---------- Sensor Variables ----------

float temperature = 0.0;
float humidity = 0.0;
long duration = 0;
float distance = 0.0;

// ---------- System Variables ----------

bool carRunning = false;
bool obstacleDetected = false;
unsigned long lastTelemetryMillis = 0;
const unsigned long telemetryIntervalMs = 2000;

// ---------- Helpers ----------

void stopMotors()
{
    digitalWrite(IN1, LOW);
    digitalWrite(IN2, LOW);
    digitalWrite(IN3, LOW);
    digitalWrite(IN4, LOW);
    analogWrite(ENA, 0);
    analogWrite(ENB, 0);
    carRunning = false;
}

// Added: Basic forward drive helper
void moveForward()
{
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);
    digitalWrite(IN3, HIGH);
    digitalWrite(IN4, LOW);
    analogWrite(ENA, motorSpeed);
    analogWrite(ENB, motorSpeed);
    carRunning = true;
}

void readSensorsStub()
{
    // Added: Real ultrasonic distance measurement
    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30ms timeout (~5m max)
    distance = (duration > 0) ? (duration * 0.0343 / 2.0) : -1.0;
    obstacleDetected = (distance > 0 && distance < obstacleThresholdCm);
}

void syncMobileAppStub()
{
    Serial.print("[TELEMETRY] T=");
    Serial.print(temperature);
    Serial.print(" H=");
    Serial.print(humidity);
    Serial.print(" D=");
    Serial.print(distance);
    Serial.print(" OBS=");
    Serial.println(obstacleDetected ? "YES" : "NO"); // Added: obstacle flag
}

// ---------- Setup Function ----------

void setup()
{
    // Initialize Serial Communication
    Serial.begin(115200);

    // Configure Motor Driver Pins
    pinMode(IN1, OUTPUT);
    pinMode(IN2, OUTPUT);
    pinMode(ENA, OUTPUT);

    pinMode(IN3, OUTPUT);
    pinMode(IN4, OUTPUT);
    pinMode(ENB, OUTPUT);

    // Configure Sensor Pins
    pinMode(DHT_PIN, INPUT);

    pinMode(TRIG_PIN, OUTPUT);
    pinMode(ECHO_PIN, INPUT);

    // Initialize Motors to OFF
    stopMotors();

    Serial.println("AgroSathi Robot Initialized!");
}

// ---------- Main Loop ----------

void loop()
{
    unsigned long now = millis();

    // Sensor reading logic
    readSensorsStub();

    // Motor control logic
    if (!carRunning || obstacleDetected)
    {
        stopMotors();
    }

    // Communication with mobile application stub
    if (now - lastTelemetryMillis >= telemetryIntervalMs)
    {
        lastTelemetryMillis = now;
        syncMobileAppStub();
    }

    delay(50);
}
