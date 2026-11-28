// Braille Blocks: ESP32-S3 firmware (WiFi)
//
// Each braille block has a touch sensor module (TTP223-style: OUT goes HIGH
// while touched). When a block is touched, the board sends "KEY D <n>" to the
// laptop over WiFi (UDP). The tutor replies "OK" or "NO", which beeps the buzzer.
// The same lines also go to USB serial, so `python tutor.py --port ...` works as a
// wired fallback.
//
// Arduino IDE settings (from the hackathon slides):
//   Board: ESP32S3 Dev Module, PSRAM: OPI PSRAM, Flash Size: 16MB,
//   USB CDC On Boot: Enabled

#include <WiFi.h>
#include <WiFiUdp.h>

// ---- 1. WiFi: use a phone hotspot (campus WiFi usually blocks device-to-device) ----
const char* WIFI_SSID     = "YOUR_HOTSPOT_NAME";
const char* WIFI_PASSWORD = "YOUR_HOTSPOT_PASSWORD";
// Leave "" to broadcast to every device on the hotspot (no setup needed).
// If the tutor never sees the board, put the IP the tutor prints here, e.g. "172.20.10.3".
const char* LAPTOP_IP     = "";
const uint16_t TUTOR_PORT = 4210;  // laptop listens here
const uint16_t BOARD_PORT = 4211;  // board listens here for OK / NO

// ---- 2. Blocks: one touch module OUT pin per letter ----
// Safe GPIOs on the ESP32-S3 N32R16V: avoid 0, 3, 45, 46 (boot), 19-20 (USB),
// 26-37 (flash/PSRAM).
const int  NUM_KEYS = 5;
const int  KEY_PINS[NUM_KEYS] = {4, 5, 6, 7, 15};
const char LETTERS[NUM_KEYS]  = {'A', 'B', 'C', 'D', 'E'};
const int  REPEAT_PIN = 16;   // optional "say it again" touch module; -1 if none
const int  BUZZER_PIN = 17;   // active buzzer module; -1 if none
// ---------------------------------------------------------------------------

WiFiUDP udp;
IPAddress target;
bool wasDown[NUM_KEYS];
bool repeatWasDown = false;
unsigned long lastFire = 0;
unsigned long lastHello = 0;
const unsigned long LOCKOUT_MS = 300;   // ignore new touches briefly after one fires
uint32_t seq = 0;

void beep(int times, int ms) {
  if (BUZZER_PIN < 0) return;
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH); delay(ms);
    digitalWrite(BUZZER_PIN, LOW);  delay(80);
  }
}

// UDP can drop a packet now and then, so each message is sent twice.
// The tutor ignores the duplicate because both copies carry the same number.
void sendMsg(const String& msg) {
  String line = msg + " " + String(seq++);
  Serial.println(line);
  if (WiFi.status() != WL_CONNECTED) return;
  for (int i = 0; i < 2; i++) {
    udp.beginPacket(target, TUTOR_PORT);
    udp.print(line);
    udp.endPacket();
    delay(5);
  }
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
    Serial.println("\nWiFi failed: check name/password. USB serial still works.");
    beep(3, 60);
  }
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(20);
  for (int i = 0; i < NUM_KEYS; i++) { pinMode(KEY_PINS[i], INPUT); wasDown[i] = false; }
  if (REPEAT_PIN >= 0) pinMode(REPEAT_PIN, INPUT);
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

  // Touches: fire once on the moment a block goes from untouched to touched
  for (int i = 0; i < NUM_KEYS; i++) {
    bool down = digitalRead(KEY_PINS[i]) == HIGH;
    if (down && !wasDown[i] && now - lastFire > LOCKOUT_MS) {
      sendMsg(String("KEY ") + LETTERS[i]);
      lastFire = now;
    }
    wasDown[i] = down;
  }
  if (REPEAT_PIN >= 0) {
    bool down = digitalRead(REPEAT_PIN) == HIGH;
    if (down && !repeatWasDown && now - lastFire > LOCKOUT_MS) { sendMsg("REPEAT"); lastFire = now; }
    repeatWasDown = down;
  }

  // Heartbeat so the tutor knows the board is there (and where to reply)
  if (now - lastHello > 2000) {
    lastHello = now;
    if (WiFi.status() == WL_CONNECTED) {
      udp.beginPacket(target, TUTOR_PORT); udp.print("HELLO"); udp.endPacket();
    }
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
