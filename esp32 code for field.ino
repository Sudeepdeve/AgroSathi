#include <DHT.h>

#define DHT_PIN 4
#define DHT_TYPE DHT11
#define TDS_PIN 35
#define SOIL_PIN 32
#define PUMP_RELAY 26

#define DRY_VALUE 2271.0
#define WET_VALUE 534.0

DHT dht(DHT_PIN, DHT_TYPE);

bool pumpOn = false;

void setup() {
  Serial.begin(115200);
  dht.begin();

  pinMode(PUMP_RELAY, OUTPUT);
  digitalWrite(PUMP_RELAY, HIGH); // Pump OFF
}

void loop() {
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();

  int soilRaw = analogRead(SOIL_PIN);

  float moisture = (DRY_VALUE - soilRaw) * 100.0 /
                   (DRY_VALUE - WET_VALUE);

  moisture = constrain(moisture, 0, 100);

  // Automatic pump control
  if (moisture < 30 && !pumpOn) {
    pumpOn = true;
    digitalWrite(PUMP_RELAY, LOW);
  }

  if (moisture >= 60 && pumpOn) {
    pumpOn = false;
    digitalWrite(PUMP_RELAY, HIGH);
  }

  Serial.println("===== GREENHOUSE DATA =====");

  Serial.print("Temperature: ");
  Serial.println(temperature);

  Serial.print("Humidity: ");
  Serial.println(humidity);

  Serial.print("Soil Moisture: ");
  Serial.print(moisture);
  Serial.println("%");

  Serial.print("Pump: ");
  Serial.println(pumpOn ? "ON" : "OFF");

  Serial.println("===========================");

  delay(2000);
}