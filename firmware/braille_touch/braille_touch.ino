// Braille Blocks: ESP32-S3 firmware (WiFi)
//
// Each braille block has a touch sensor module (TTP223-style: OUT goes HIGH while touched).
// The board broadcasts the touch state of all 8 blocks as a JSON array over UDP, e.g.
//   [0, 1, 0, 0, 0, 0, 0, 0]      -> E is being touched
// in the order A E H I N O S T. It sends whenever the state changes, and every 200 ms anyway,
// so a dropped packet never loses a touch for long. The tutor fires a touch on each 0 -> 1.
// The tutor replies "OK" or "NO", which beeps the buzzer.
// The same arrays also go to USB serial, so `python tutor.py --port ...` works as a wired fallback.
//
// WiFi details live in secrets.h (gitignored). Copy secrets.example.h to secrets.h first.
//
// Arduino IDE settings (from the hackathon slides):
//   Board: ESP32S3 Dev Module, PSRAM: OPI PSRAM, Flash Size: 16MB,
//   USB CDC On Boot: Enabled

#include <WiFi.h>
#include <WiFiUdp.h>
#include "secrets.h"

const uint16_t TUTOR_PORT = 4210;  // laptop listens here
const uint16_t BOARD_PORT = 4211;  // board listens here for OK / NO

// ---- Blocks: one touch module OUT pin per letter, in the order A E H I N O S T ----
// Safe GPIOs on the ESP32-S3 N32R16V: avoid 0, 3, 45, 46 (boot), 19-20 (USB),
// 26-37 (flash/PSRAM).
const int NUM_KEYS = 8;
const int KEY_PINS[NUM_KEYS] = {4, 5, 6, 7, 15, 8, 9, 10};   // A E H I N O S T
const int BUZZER_PIN = 17;   // active buzzer module; -1 if none
const unsigned long RESEND_MS = 200;
// ---------------------------------------------------------------------------

WiFiUDP udp;
IPAddress target;
int state[NUM_KEYS];
unsigned long lastSend = 0;

void beep(int times, int ms) {
  if (BUZZER_PIN < 0) return;
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH); delay(ms);
    digitalWrite(BUZZER_PIN, LOW);  delay(80);
  }
}

String stateJson() {
  String s = "[";
  for (int i = 0; i < NUM_KEYS; i++) {
    s += String(state[i]);
    if (i < NUM_KEYS - 1) s += ", ";
  }
  return s + "]";
}

void sendState() {
  String msg = stateJson();
  Serial.println(msg);
  if (WiFi.status() != WL_CONNECTED) return;
  udp.beginPacket(target, TUTOR_PORT);
  udp.print(msg);
  udp.endPacket();
}

void connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);  // rejoins the hotspot by itself if it drops
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(300); Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("\nConnected, board IP: "); Serial.println(WiFi.localIP());
    beep(1, 60);
  } else {
    Serial.println("\nWiFi failed: check secrets.h. USB serial still works.");
    beep(3, 60);
  }
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(20);
  for (int i = 0; i < NUM_KEYS; i++) { pinMode(KEY_PINS[i], INPUT); state[i] = 0; }
  if (BUZZER_PIN >= 0) { pinMode(BUZZER_PIN, OUTPUT); digitalWrite(BUZZER_PIN, LOW); }
  delay(500);
  if (strlen(LAPTOP_IP) > 0) target.fromString(LAPTOP_IP);
  else target = IPAddress(255, 255, 255, 255);
  connectWiFi();
  udp.begin(BOARD_PORT);
}

void handleCommand(String cmd) {
  cmd.trim();
  if (cmd == "OK") beep(1, 150);
  else if (cmd == "NO") beep(2, 60);
}

void loop() {
  unsigned long now = millis();

  bool changed = false;
  for (int i = 0; i < NUM_KEYS; i++) {
    int down = digitalRead(KEY_PINS[i]) == HIGH ? 1 : 0;
    if (down != state[i]) { state[i] = down; changed = true; }
  }
  if (changed || now - lastSend > RESEND_MS) {
    sendState();
    lastSend = now;
  }

  // Feedback from the tutor, over WiFi or USB
  int size = udp.parsePacket();
  if (size > 0) {
    char buf[32];
    int n = udp.read(buf, sizeof(buf) - 1);
    buf[n > 0 ? n : 0] = 0;
    handleCommand(String(buf));
  }
  if (Serial.available()) handleCommand(Serial.readStringUntil('\n'));

  delay(10);
}
