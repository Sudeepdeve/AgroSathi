#include "BluetoothSerial.h"

#if !defined(CONFIG_BT_ENABLED) || !defined(CONFIG_BLUEDROID_ENABLED)
#error Bluetooth is not enabled! Please run `make menuconfig` to enable it
#endif

BluetoothSerial SerialBT;

// Left Motor Pins
const int ENA = 25;
const int IN1 = 26;
const int IN2 = 27;

// Right Motor Pins
const int ENB = 33;
const int IN3 = 14;
const int IN4 = 13;

// PWM Settings (Smooth motor drive, prevents jitter/whining)
const int PWM_FREQ = 1000; // 1 kHz frequency
const int PWM_RES = 8;     // 8-bit resolution (0 - 255)
int motorSpeed = 220;      // Default speed (0-255). Raise to 255 for max speed.

void setup()
{
    Serial.begin(115200);

    // Set direction pins as outputs
    pinMode(IN1, OUTPUT);
    pinMode(IN2, OUTPUT);
    pinMode(IN3, OUTPUT);
    pinMode(IN4, OUTPUT);

    // Attach PWM channels to ENA and ENB (ESP32 Core 3.0+ syntax)
    ledcAttach(ENA, PWM_FREQ, PWM_RES);
    ledcAttach(ENB, PWM_FREQ, PWM_RES);

    // Start with motors completely stopped
    stopMotors();

    // Start Bluetooth
    SerialBT.begin("ESP32_Car");
    Serial.println("Bluetooth Ready! Pair with 'ESP32_Car'");
}

void loop()
{
    // FAILSAFE: Immediately stop car if Bluetooth disconnects
    if (!SerialBT.hasClient())
    {
        stopMotors();
        delay(20);
        return;
    }

    // Read incoming Bluetooth commands
    if (SerialBT.available())
    {
        char cmd = SerialBT.read();

        switch (cmd)
        {
        // Main Directions
        case 'F':
            moveForward();
            break;
        case 'B':
            moveBackward();
            break;
        case 'L':
            turnLeft();
            break;
        case 'R':
            turnRight();
            break;
        case 'S':
            stopMotors();
            break;

        // Diagonal / Smooth Curve Commands (supported by most RC apps)
        case 'G':
            forwardLeft();
            break;
        case 'I':
            forwardRight();
            break;
        case 'H':
            backLeft();
            break;
        case 'J':
            backRight();
            break;

        // Speed Control (0 = slow, 9 = fast, q = max)
        case '0':
            motorSpeed = 110;
            break;
        case '1':
            motorSpeed = 125;
            break;
        case '2':
            motorSpeed = 140;
            break;
        case '3':
            motorSpeed = 155;
            break;
        case '4':
            motorSpeed = 170;
            break;
        case '5':
            motorSpeed = 185;
            break;
        case '6':
            motorSpeed = 200;
            break;
        case '7':
            motorSpeed = 215;
            break;
        case '8':
            motorSpeed = 230;
            break;
        case '9':
            motorSpeed = 245;
            break;
        case 'q':
            motorSpeed = 255;
            break;
        }
    }
}

// --- Movement Functions ---

void setMotors(int leftSpeed, int rightSpeed)
{
    // Left Motor Direction & Speed
    if (leftSpeed > 0)
    {
        digitalWrite(IN1, HIGH);
        digitalWrite(IN2, LOW);
        ledcWrite(ENA, leftSpeed);
    }
    else if (leftSpeed < 0)
    {
        digitalWrite(IN1, LOW);
        digitalWrite(IN2, HIGH);
        ledcWrite(ENA, -leftSpeed);
    }
    else
    {
        digitalWrite(IN1, LOW);
        digitalWrite(IN2, LOW);
        ledcWrite(ENA, 0);
    }

    // Right Motor Direction & Speed
    if (rightSpeed > 0)
    {
        digitalWrite(IN3, HIGH);
        digitalWrite(IN4, LOW);
        ledcWrite(ENB, rightSpeed);
    }
    else if (rightSpeed < 0)
    {
        digitalWrite(IN3, LOW);
        digitalWrite(IN4, HIGH);
        ledcWrite(ENB, -rightSpeed);
    }
    else
    {
        digitalWrite(IN3, LOW);
        digitalWrite(IN4, LOW);
        ledcWrite(ENB, 0);
    }
}

void moveForward() { setMotors(motorSpeed, motorSpeed); }
void moveBackward() { setMotors(-motorSpeed, -motorSpeed); }
void turnLeft() { setMotors(-motorSpeed, motorSpeed); }
void turnRight() { setMotors(motorSpeed, -motorSpeed); }
void forwardLeft() { setMotors(motorSpeed / 2, motorSpeed); }
void forwardRight() { setMotors(motorSpeed, motorSpeed / 2); }
void backLeft() { setMotors(-motorSpeed / 2, -motorSpeed); }
void backRight() { setMotors(-motorSpeed, -motorSpeed / 2); }
void stopMotors() { setMotors(0, 0); }
