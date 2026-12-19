# AgroSathi – Hardware Documentation

## 1. Hardware Overview

The current hardware prototype consists of two main systems:

1. **Mobile Robot Car:** An ESP32 microcontroller controls two DC geared motors through an L298N motor driver. The robot receives movement commands from the software application.
2. **Camera Module:** An AI-Thinker ESP32-CAM captures images and communicates with a computer or mobile device through a USB-to-TTL serial adapter.

The robot uses a battery-powered system with a buck converter for regulated power distribution.

---

## 2. Components Used

| Component | Purpose |
|---|---|
| ESP32 Dev Board (ESP-WROOM-32) | Main robot controller |
| L298N Motor Driver | Controls the speed and direction of DC motors |
| 2 × DC Geared Motors | Provides movement to the robot |
| 4 × AA Battery Holder | Main power source shown in the circuit |
| DC-DC Buck Converter | Regulates the input voltage |
| AI-Thinker ESP32-CAM | Captures images of crops and surroundings |
| USB-to-TTL Adapter | Programs and communicates with ESP32-CAM |
| Connecting Wires | Electrical connections |

---

## 3. Robot Car Circuit Connections

### 3.1 ESP32 and L298N Motor Driver

The ESP32 is connected to the L298N motor driver, which acts as an interface between the microcontroller and the motors.

The ESP32 sends control signals to the L298N, and the driver supplies the required motor current.

**L298N connections:**

| L298N Pin | Connection | Function |
|---|---|---|
| OUT1, OUT2 | First DC motor | Controls motor 1 |
| OUT3, OUT4 | Second DC motor | Controls motor 2 |
| ENA | ESP32 GPIO | Enables and controls motor 1 speed |
| IN1 | ESP32 GPIO | Motor 1 direction control |
| IN2 | ESP32 GPIO | Motor 1 direction control |
| IN3 | ESP32 GPIO | Motor 2 direction control |
| IN4 | ESP32 GPIO | Motor 2 direction control |
| ENB | ESP32 GPIO | Enables and controls motor 2 speed |
| GND | Common GND | Shared electrical reference |
| Motor supply (+12V terminal) | Appropriate motor power supply | Supplies motor power |

**Important:** The exact ESP32 GPIO assignments must match the pin definitions in the robot's Arduino code. Refer to the circuit diagram and the corresponding `Car-code.ino` file when making the connections.

### 3.2 Motor Connections

Two DC geared motors are connected to the output terminals of the L298N.

- Motor 1 is connected to OUT1 and OUT2.
- Motor 2 is connected to OUT3 and OUT4.

The direction of each motor can be changed by changing the logic states of the corresponding input pins.

The speed can be controlled using PWM signals through ENA and ENB, provided the enable jumpers are removed.

If a motor rotates in the opposite direction from what is expected, interchange its two output wires or reverse its direction in the code.

---

## 4. Power Supply and Distribution

The robot uses a battery holder containing four AA batteries as its power source in the illustrated design.

A DC-DC buck converter is used to regulate the voltage supplied to the electronics.

### Power connections

1. Connect the positive and negative terminals of the battery holder to the buck converter's `IN+` and `IN-` terminals, respectively.
2. Adjust the buck converter output to the required regulated voltage before connecting it to the ESP32.
3. Connect the regulated positive output to the ESP32 VIN/5V input, according to the board's specifications.
4. Connect the negative output to the ESP32 GND.
5. Connect the ESP32 GND to the L298N GND to establish a common ground.
6. Supply the L298N motor power terminal using a suitable motor supply.

**Power distribution principle:** All connected electronic modules must share a common ground. However, the motor supply and the ESP32 logic supply must be suitable for their respective voltage and current requirements.

---

## 5. ESP32-CAM Setup and Connections

### 5.1 Components

- AI-Thinker ESP32-CAM
- USB-to-TTL serial adapter
- USB cable
- Regulated 5V power supply

The ESP32-CAM is programmed and accessed through the USB-to-TTL adapter because the camera board does not have a built-in USB programming interface.

### 5.2 USB-to-TTL Connections

Connect the USB-to-TTL adapter to the ESP32-CAM using the following connections:

| USB-to-TTL | ESP32-CAM |
|---|---|
| 5V | 5V |
| GND | GND |
| TXD | RX |
| RXD | TX |

**Note:** TX and RX must be crossed. The transmitter of one device connects to the receiver of the other.

### 5.3 Programming and Powering

1. Connect the USB-to-TTL adapter to the ESP32-CAM using the connections above.
2. Connect the adapter to the computer through USB.
3. Select the appropriate AI-Thinker ESP32-CAM board configuration in Arduino IDE.
4. Connect GPIO0 to GND when entering upload mode.
5. Upload the camera program.
6. Disconnect GPIO0 from GND and reset the board to run the uploaded program.

The ESP32-CAM requires a stable 5V supply with sufficient current. Do not power it directly from an unregulated battery.

For standalone operation, a regulated 5V supply can be obtained from the robot's battery system, provided it has sufficient current capacity. Do not connect two independent 5V power sources to the same supply rail simultaneously.

---

## 6. Precautions and Safety Measures

### Electrical precautions

- Always check the polarity of the battery connections before powering the circuit.
- Never connect the raw battery voltage directly to the ESP32 3.3V pin.
- Adjust and measure the buck converter output before connecting sensitive electronic components.
- Ensure that the ESP32 and L298N share a common ground.
- Do not connect the motor supply voltage to the ESP32 VIN or 3.3V pins.
- Avoid powering the motors directly from the ESP32 GPIO pins.
- Ensure that the buck converter and motor driver can handle the required current.
- Do not change motor wiring while the circuit is powered.

### ESP32-CAM precautions

- Ensure that the USB-to-TTL adapter uses compatible 3.3V UART logic levels.
- The ESP32-CAM power input is 5V, but its UART signals are 3.3V logic.
- Check TX/RX connections before programming.
- Disconnect GPIO0 from GND after uploading.
- Avoid unstable power supplies, as the camera can draw significant current, particularly when using Wi-Fi.
- Never connect an unregulated battery directly to the camera's 5V input.

### Mechanical precautions

- Secure the motors, battery holder, and electronic boards firmly to the robot chassis.
- Keep connecting wires away from the wheels and moving parts.
- Ensure that the robot is lifted off the ground during initial motor testing.
- Check that the wheels rotate freely before running the robot.

---

## 7. Possible Future Hardware Improvements

The current prototype provides basic mobility and image-capturing capabilities. The following improvements can be introduced in future versions.

| Component / Upgrade | Purpose |
|---|---|
| Soil Moisture Sensor | Measures soil moisture for irrigation decisions |
| DHT11 / DHT22 | Measures environmental temperature and humidity |
| ESP32-CAM Mount | Provides a better camera angle for crop monitoring |
| Water Pump and Relay Module | Enables automated irrigation |
| Water Flow Sensor | Measures the amount of water supplied |
| Ultrasonic Sensor (HC-SR04) | Detects obstacles during robot movement |
| Wheel Encoders | Measures wheel rotation and improves movement accuracy |
| GPS Module | Provides outdoor location tracking |
| Solar Charging System | Supports longer-term field operation |
| Battery Monitoring Circuit | Monitors battery voltage and remaining charge |
| Additional Motor Driver | Supports additional motors or mechanical attachments |
| Robotic Attachment Mechanism | Allows interchangeable agricultural tools |

### Future Development Possibilities

**1. Autonomous Navigation**

The robot can be upgraded from manual control to autonomous movement using obstacle detection, wheel encoders, GPS, or other navigation systems.

**2. Smart Irrigation**

A soil moisture sensor, water pump, relay module, and water flow sensor can be integrated to enable automatic irrigation based on soil conditions.

**3. AI-Based Crop Monitoring**

The ESP32-CAM can capture plant images and send them to the software platform for disease identification, abnormality detection, and crop monitoring.

**4. Environmental Monitoring**

Additional sensors can be installed to collect temperature, humidity, and soil-related information during field operations.

**5. Modular Agricultural Attachments**

The robot can eventually support interchangeable attachments for different agricultural activities, such as seed sowing, spraying, and monitoring.

---

## 8. Current Prototype Limitations

- The robot currently relies on manual control rather than fully autonomous navigation.
- The camera requires a separate programming and power arrangement.
- The current design does not yet include a complete soil-monitoring mechanism.
- AI-based crop analysis depends on image processing through the software platform.
- Battery operating time depends on motor load, camera usage, and power-conversion efficiency.

---

## 9. Circuit Diagram

The circuit diagram below illustrates the current ESP32-based robot car arrangement, including the motor driver, two DC geared motors, battery holder, and buck converter.

Refer to the accompanying circuit image for the physical connection layout.

**Project status:** Initial hardware prototype – subject to further testing and improvements.