<div align="center">

# 🌱 AgroSathi
### Smart Agriculture Monitoring & Greenhouse Management System

**Smart Farming. Better Decisions. Sustainable Future.**

A hardware + software IoT prototype that combines environmental sensing, automated greenhouse responses, and a farmer-oriented web dashboard.

</div>

---

## Project Overview

**AgroSathi** is an Internet of Things (IoT)-based smart agriculture and greenhouse monitoring project. It combines an ESP32 microcontroller, environmental sensors, relay-controlled farm equipment, cloud MQTT messaging, and a web-based farmer dashboard.

The hardware is designed to collect information about the growing environment, including temperature, humidity, and soil moisture. The ESP32 processes sensor readings and applies configured automation rules for a water pump and an exhaust fan. Sensor information is also published to a HiveMQ Cloud MQTT broker so that it can be viewed by an authorized monitoring client, including the AgroSathi website when its MQTT connection is configured and working.

The software side is designed to give farmers one place to view farm conditions, maintain farm information, and organize agricultural inventory such as seeds, crops, fertilizers, tools, and equipment.

AgroSathi's objective is to make basic farm monitoring and resource management more accessible by connecting physical farm conditions with a digital interface.

## Project Category

**Both — Software + Hardware**

## Problem Statement

Farmers need to keep track of changing environmental conditions that affect crop growth. Temperature, humidity, and soil moisture are important indicators, but checking them manually can take time and may not provide continuous information.

Watering and ventilation also require attention. Without sensor-based monitoring, these activities may depend heavily on manual observation. In addition, farmers need a convenient way to keep records of agricultural resources such as seeds, fertilizers, harvested products, and tools.

AgroSathi addresses these needs through an integrated prototype that combines sensor-based greenhouse monitoring, basic automatic responses, cloud-based MQTT communication, and a farmer-oriented web interface.

## Proposed Solution

AgroSathi uses an ESP32 as the central hardware controller. Sensors connected to the ESP32 provide environmental readings. The controller applies configured threshold logic for the pump and fan relays and publishes sensor information to HiveMQ Cloud through MQTT.

The AgroSathi website is designed to receive the published data and present it through a monitoring dashboard. It also provides farmer account demonstration pages, farm information management, and agricultural inventory management.

### Main Features

| Feature | Description |
|---|---|
| Environmental monitoring | Reads temperature and humidity using a DHT11 sensor. |
| Soil-moisture monitoring | Reads the capacitive soil-moisture sensor and converts the raw reading into an estimated percentage using calibration values. |
| TDS measurement | Reads the analog output of a TDS sensor. |
| Automatic pump logic | ESP32 firmware contains threshold-based pump relay logic based on soil moisture. |
| Automatic fan logic | ESP32 firmware contains threshold-based exhaust-fan relay logic based on temperature. |
| MQTT communication | Sends sensor information from the ESP32 to HiveMQ Cloud. |
| Web monitoring dashboard | Designed to display incoming sensor values and device status. |
| Farmer account interface | Demonstration registration and login flow for accessing the farmer interface. |
| Farm profile | Interface for recording and viewing farm details. |
| Inventory management | Interface for organizing agricultural items and their quantities. |
| Future expansion | Marketplace, weather information, and intelligent crop-support features are possible future additions. |

> **Prototype status:** The hardware sensor-reading and MQTT message path were worked on and tested. The website's end-to-end live MQTT display, relay switching under real load, and all account/inventory interactions must be verified against the exact submitted build before being described as fully tested.

---

## System Architecture

```text
                  FARM / GREENHOUSE
                         │
          ┌──────────────┼──────────────┐
          │              │              │
        DHT11       Soil Moisture     TDS Sensor
     Temperature      Sensor          Sensor
       Humidity          │               │
          └──────────────┼───────────────┘
                         │
                         ▼
                 ┌──────────────┐
                 │    ESP32     │
                 │              │
                 │ Sensor reads │
                 │ Thresholds   │
                 │ JSON payload │
                 └──────┬───────┘
                        │
             ┌──────────┴──────────┐
             │                     │
             ▼                     ▼
      Relay / Outputs         Wi-Fi + MQTT
      Pump and Fan                  │
                                   ▼
                           ┌───────────────┐
                           │  HiveMQ Cloud │
                           │   MQTT Broker │
                           └───────┬───────┘
                                   │
                             MQTT over WSS
                                   │
                                   ▼
                           ┌───────────────┐
                           │ AgroSathi Web │
                           │   Dashboard   │
                           ├───────────────┤
                           │ Live Monitor  │
                           │ Farm Profile  │
                           │ Inventory     │
                           └───────────────┘
```

### Data Flow

1. The sensors provide readings to the ESP32.
2. The ESP32 reads and processes the sensor values.
3. The firmware applies the configured pump and fan threshold logic.
4. The ESP32 prepares sensor information as a JSON message.
5. The ESP32 publishes the message to HiveMQ Cloud using MQTT over TLS.
6. An authorized web MQTT client can subscribe to the configured topic over secure WebSockets (WSS).
7. The AgroSathi monitoring interface can display the received values when the website connection is correctly configured.

---

## Hardware Components

| Component | Purpose |
|---|---|
| ESP32 DevKit (ESP32-D0WD-V3) | Main controller for sensor acquisition, Wi-Fi communication, and automation logic. |
| DHT11 | Measures ambient temperature and relative humidity. |
| Capacitive soil-moisture sensor V1.2 | Provides an analog reading used to estimate soil moisture. |
| TDS sensor V1.0 | Provides an analog reading related to total dissolved solids in water. |
| 2-channel relay module | Switches the pump and fan loads through the ESP32 control signals. |
| Water pump (6 V) | Used as the irrigation/pumping load in the prototype setup. |
| Exhaust fan | Used for greenhouse ventilation. |
| LDR | Intended for detecting changes in light level. |
| Laser and mirrors | Proposed beam arrangement for the greenhouse/farm perimeter alert concept. |
| Buzzer and LED | Intended audible/visual indication for the beam-interruption alert. |
| Jumper wires and power supplies | Electrical connections and power for the prototype. |

**Important:** The LDR/laser/buzzer alert concept was discussed as an extension to the same ESP32 project. Its final wiring, firmware integration, and tested behavior should be confirmed before claiming it as a completed feature.

## Circuit Connections

The following ESP32 pin assignments were recorded during the hardware setup:

| Module | Signal | ESP32 Pin |
|---|---|---:|
| DHT11 | DATA | GPIO 4 |
| TDS sensor V1.0 | Analog output | GPIO 35 |
| Capacitive soil-moisture sensor V1.2 | Analog output (AOUT) | GPIO 32 |
| 2-channel relay | Pump control | GPIO 26 |
| 2-channel relay | Fan control | GPIO 27 |
| LDR | Analog signal | GPIO 34 |

### Wiring Notes

- The DHT11, soil-moisture sensor, and TDS sensor use the ESP32 as the controller.
- Sensor grounds must share a common ground with the ESP32 where required by the circuit.
- GPIO 35 and GPIO 32 are used as analog input pins for the TDS and soil-moisture readings respectively.
- GPIO 34 is an input-only ESP32 pin and is used for the LDR analog signal.
- The relay outputs are configured as **active-LOW** in the recorded firmware: HIGH is used as the inactive/startup state and LOW activates the relay input.
- The relay terminal positions (COM/NO/NC) must be identified from the actual module markings or verified safely before connecting a pump or fan. Do not assume terminal order from appearance.
- Use an appropriate separate supply for the pump/fan load. Do not power a motor directly from an ESP32 GPIO pin.
- The exact buzzer and laser wiring pins were not confirmed in the recorded circuit details and are therefore not specified here.

---

## Firmware and Automation Logic

The ESP32 firmware is developed using the Arduino IDE and is responsible for reading the sensors, calculating the soil-moisture estimate, applying the configured relay thresholds, and preparing sensor data for MQTT publishing.

### Recorded Threshold Configuration

| Function | Recorded condition |
|---|---|
| Pump ON | Soil moisture below 30% |
| Pump OFF | Soil moisture at or above 60% |
| Fan ON | Temperature above 30 °C |
| Fan OFF | Temperature below 28 °C |

The pump logic uses separate ON and OFF thresholds to provide a gap between switching conditions. This is a simple threshold-based prototype control strategy, not a complete agronomic irrigation recommendation system.

**Hardware verification note:** The relay and load behavior under actual pump/fan operation was not confirmed in the retrieved test record. Treat the thresholds as firmware logic unless the final hardware test has been completed.

### Soil-Moisture Calibration

Recorded sensor observations:

| Test condition | Approximate observed moisture |
|---|---:|
| Dry soil | About 5.87%–9.67% |
| Wet soil | About 86.82%–89.29% |

A preliminary calibration discussed during testing was:

- `DRY_VALUE = 2156`
- `WET_VALUE = 729`

These are prototype calibration values based on the observed sensor readings. Sensor output can vary with the sensor, soil type, supply voltage, installation depth, and environment. Recalibration may be required for reliable field use.

---

## IoT Communication — MQTT and HiveMQ Cloud

AgroSathi uses **MQTT (Message Queuing Telemetry Transport)**, a lightweight messaging protocol commonly used in IoT systems.

### Broker Configuration

The project was configured with HiveMQ Cloud.

| Setting | Configuration |
|---|---|
| MQTT broker | HiveMQ Cloud |
| Device transport | MQTT over TLS |
| Device port | 8883 |
| Browser transport | Secure WebSocket (WSS) |
| Browser port | 8884 |
| WebSocket path | `/mqtt` |
| Sensor topic | `agrosathi/sensors/greenhouse` |

The hostname and credentials are maintained in the project's local configuration and must not be committed as secrets.

### Example Sensor Payload

The sensor message is structured as JSON. An example of the expected fields is:

```json
{
  "temperature": 18.6,
  "humidity": 65.0,
  "tds_raw": 0,
  "soil_raw": 1000,
  "soil_moisture": 97.06,
  "soil_valid": true,
  "pump": "OFF",
  "fan": "OFF"
}
```

The values above illustrate the message format only. They are not presented as a guaranteed or current sensor reading.

### MQTT Testing

MQTTX was used as an MQTT client to connect to the HiveMQ Cloud broker, subscribe to the sensor topic, and inspect incoming messages. Sensor messages were observed through the MQTT testing client.

Receiving messages in MQTTX verifies the ESP32-to-broker publishing path and the MQTTX subscription. It does not, by itself, prove that the AgroSathi website has successfully subscribed and rendered the same data. That website-to-broker path must be tested separately.

### Browser Connection

The website's intended MQTT connection uses MQTT.js over secure WebSockets:

```text
wss://<HIVEMQ_HOST>:8884/mqtt
```

The browser subscribes to:

```text
agrosathi/sensors/greenhouse
```

**Credential security:** Browser JavaScript is visible to website visitors. A broker password embedded in frontend code is not secret. Use a restricted read-only credential with only the required subscribe access for demonstrations, and use a secure backend or other protected credential architecture for production. Never publish unrestricted broker credentials, passwords, or private keys in GitHub.

---

## Website — AgroSathi Farmer Platform

The web application is designed using HTML, CSS, and JavaScript. Its purpose is to provide a straightforward interface through which a farmer can access monitoring and farm-management functions.

### Website Sections

#### 1. Landing Page
Introduces AgroSathi, explains the smart agriculture concept, and presents the main platform features.

#### 2. Farmer Registration and Login
Provides a demonstration registration and login experience for entering the farmer dashboard.

#### 3. Farmer Dashboard
Acts as the main overview area, bringing together farm information, sensor monitoring, and inventory access.

#### 4. Live Farm Monitoring
Designed to display:
- Temperature (°C)
- Humidity (%)
- Soil moisture (%)
- TDS raw reading
- Pump status
- Fan status
- MQTT connection state and latest update information, where implemented

#### 5. My Farm
Provides a place to record and view farm information such as farm name, location, size, and farm type.

#### 6. Agricultural Inventory
Designed to help a farmer organize items such as:
- Paddy, rice, wheat, and maize
- Seeds
- Fertilizers and compost
- Hala (plough), kuto, kodalo, sickle, and other tools
- Pump, sprayer, and irrigation equipment

Inventory entries can include an item name, category, quantity, unit, and description. Add, edit, delete, search, and filter actions should be listed as completed only where they work in the submitted website build.

#### 7. Future Features
Potential future extensions include:
- Agricultural marketplace
- Weather information
- AI-assisted crop suggestions
- Fertilizer recommendations
- Smart irrigation insights
- Multiple farm management

These are future-scope ideas and are not represented as already implemented features.

### Frontend Technologies

| Technology | Role |
|---|---|
| HTML5 | Page structure and content. |
| CSS3 | Layout, styling, responsive design, and visual presentation. |
| JavaScript | Frontend interactions, data handling, and dashboard logic. |
| MQTT.js | Browser MQTT client for the intended HiveMQ WebSocket connection. |
| HiveMQ Cloud | MQTT broker for IoT messaging. |
| Browser localStorage | Suitable for a local demonstration of non-sensitive profile and inventory data, if used in the submitted implementation. |

### Frontend Data Limitation

If the demo registration, profile, or inventory features use browser `localStorage`, data is stored only in that browser on that device. It is not a centralized database, secure authentication system, or cross-device account service. A production version requires a backend, database, and proper authentication.

---

## Development Tools

| Tool | Purpose |
|---|---|
| Arduino IDE | ESP32 firmware development and upload. |
| HiveMQ Cloud | Hosted MQTT broker. |
| MQTTX | MQTT connection, subscription, and message inspection. |
| GitHub | Source-code hosting and version control. |
| Antigravity | AI-assisted development environment used for website development support. |

## Implementation During the 12-Hour Sprint

The project development followed these main stages:

1. **Hardware preparation:** Selected the ESP32 and connected the available sensors and relay module.
2. **Sensor integration:** Configured the DHT11, TDS, and capacitive soil-moisture sensor inputs and checked readings through the serial monitor.
3. **Soil calibration:** Compared dry and wet soil readings and established preliminary calibration values for the moisture percentage.
4. **Control logic:** Prepared ESP32 threshold logic for pump and fan relay outputs.
5. **MQTT configuration:** Set up the HiveMQ Cloud broker and configured the ESP32 to publish sensor information.
6. **Communication testing:** Connected using MQTTX, subscribed to the sensor topic, and checked that messages were received.
7. **Website development:** Built the AgroSathi farmer-facing web interface using HTML, CSS, and JavaScript.
8. **Integration work:** Prepared the browser-side MQTT connection so the website can subscribe to the sensor topic through secure WebSockets.
9. **Documentation:** Organized the project concept, hardware/software details, architecture, and limitations for submission.

This section should reflect the actual work completed within the official sprint. Do not claim a task was completed if it was only planned or partially implemented.

---

## Team Members and Contributions

| Team Member | Primary Responsibility | Contribution |
|---|---|---|
| **Sudhi Plami** | Software | Website and frontend development. |
| **R. R. Oli** | Hardware | ESP32, sensor integration, hardware setup, and system logic. |
| **Suresh Nepali** | Hardware | Hardware assembly, sensor/circuit work, and hardware integration. |
| **Susanti Bahiri** | Documentation | Project documentation and presentation materials. |

Names and contribution descriptions should be checked against the team's official spelling and actual work before final submission.

---

## Current Functionality and Known Limitations

### Work completed or recorded during development
- ESP32 DevKit (ESP32-D0WD-V3) selected and programmed through Arduino IDE.
- DHT11 temperature/humidity readings configured on GPIO 4.
- TDS analog reading configured on GPIO 35.
- Capacitive soil-moisture analog reading configured on GPIO 32.
- LDR analog input configured on GPIO 34.
- Pump and fan relay control pins recorded as GPIO 26 and GPIO 27.
- Active-LOW relay logic included in the firmware.
- Preliminary soil-moisture calibration values derived from dry/wet observations.
- HiveMQ Cloud broker configured.
- MQTT messages observed in MQTTX on `agrosathi/sensors/greenhouse`.
- AgroSathi website planned/developed as a farmer-facing HTML/CSS/JavaScript interface.

### Limitations
- The retrieved hardware test record does not confirm final pump/fan operation under load.
- The laser/LDR/buzzer perimeter-alert feature was discussed, but its final circuit and tested firmware behavior were not confirmed.
- Website end-to-end MQTT reception must be verified independently from MQTTX.
- Browser-stored demo data is not a secure multi-user database.
- Public frontend MQTT credentials can be inspected; production credentials must be protected.
- Sensor readings require calibration for the actual growing environment.
- Crop recommendations, marketplace services, and weather integration are future enhancements unless separately implemented.

---

## Future Scope

AgroSathi can be expanded into a more complete smart agriculture platform through:

1. Secure farmer accounts and centralized farm records.
2. Historical sensor-data storage and trend charts.
3. Weather integration and farm-condition alerts.
4. Crop and irrigation recommendations based on reliable local data.
5. Fertilizer and soil-condition guidance.
6. More sensor types and multiple greenhouse/farm support.
7. A marketplace for agricultural products and resources.
8. Improved device monitoring, sensor calibration, and fault alerts.
9. Completed and field-tested perimeter/security alert functionality, if included in a future hardware revision.

## Running the Project

### Hardware
1. Connect the sensors to the ESP32 according to the circuit table.
2. Open the firmware in Arduino IDE.
3. Select the appropriate ESP32 board configuration and serial port.
4. Configure Wi-Fi and MQTT credentials locally; do not commit secrets.
5. Upload the firmware.
6. Open the Serial Monitor at the baud rate configured in the firmware.
7. Confirm sensor readings and MQTT publishing.

### Website
1. Clone or download the repository.
2. Open the website project folder in a code editor.
3. Run the frontend using a local development server (for example, VS Code Live Server).
4. Configure the MQTT.js browser client with the correct HiveMQ host, WebSocket port, path, username, and password.
5. Open the monitoring page and check the broker connection and incoming sensor data.

> The exact firmware and website filenames, commands, and dependencies should follow the files present in the submitted repository. No source-file names are assumed by this README.

## External Resources and Third-Party Components

- ESP32 development board and sensor modules.
- HiveMQ Cloud MQTT broker service.
- MQTTX MQTT client for testing.
- MQTT.js browser library for MQTT over WebSockets.
- Arduino IDE and the sensor libraries included by the firmware.
- Any additional images, fonts, icons, or libraries actually included in the final website.

List exact library names and versions in the repository if available. Do not claim a library was used unless it appears in the submitted code or build.

## AI Tools Used

AI assistance was used for technical guidance, understanding and troubleshooting ESP32 and MQTT integration, code suggestions, frontend development support, and improving project documentation. The team remains responsible for reviewing, testing, and accurately presenting the final implementation.

## Submission Checklist

- [ ] GitHub repository is private.
- [ ] `github.com/gtpropy` has been added as a collaborator.
- [ ] `README.md` is included in the repository root.
- [ ] `documentation.pdf` is included in the repository root.
- [ ] `presentation.pdf` is included in the repository root.
- [ ] Team names and individual contributions are correct.
- [ ] All described features match the actual submitted build.
- [ ] No passwords, private keys, or unrestricted broker credentials are committed.
- [ ] Final declarations in the submission form are true.

---

<div align="center">

### 🌱 AgroSathi
**Connecting Agriculture with IoT**

*Smart Farming. Better Decisions. Sustainable Future.*

</div>
