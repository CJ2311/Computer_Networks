<<<<<<< HEAD
/*
 * IoT Laboratory Inventory - ESP32 + RC522 NFC scanner
 *
 * Scanning is enabled ONLY while the backend is verified:
 *   1. Connect to Wi-Fi
 *   2. GET  /health/ready       -> API, PostgreSQL and scanner service are up
 *   3. POST /device-heartbeat   -> this scanner's persistent credential is valid
 *   4. Enable scanning; repeat the check every HEARTBEAT_MS
 *   5. Any failure disables scanning immediately; recovery is automatic,
 *      with growing back-off so the backend is never flooded.
 *
 * There are no capture sessions. The scanner authenticates every request with
 *   Authorization: Scanner <SCANNER_UUID>.<SCANNER_DEVICE_SECRET>
 * Credentials come from scanner_config.local.h (never committed to Git).
 *
 * Sequence numbers: every scan gets a new, strictly increasing number that is
 * saved in flash (NVS) BEFORE it is sent, so a number is never reused, even
 * after a reboot. The backend also reports its high-water mark on each
 * heartbeat and the device only ever moves its counter forward to match it.
 */
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
#include <SPI.h>
#include <MFRC522.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ArduinoJson.h>  // ArduinoJson 7
#include <esp_system.h>
#include <stdint.h>
#include <string.h>
#include <ctype.h>

#if __has_include("scanner_config.local.h")
#include "scanner_config.local.h"
#else
#error "Copy scanner_config.example.h to scanner_config.local.h and configure privately."
#endif

<<<<<<< HEAD
// RC522 wiring (confirmed): SDA/SS=5, SCK=18, MOSI=23, MISO=19, RST=0
#define SS_PIN 5
#define RST_PIN 0
=======
#define SS_PIN 5
#define RST_PIN 4
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
#define SCK_PIN 18
#define MISO_PIN 19
#define MOSI_PIN 23
#define GREEN_LED 25
#define RED_LED 26
#define BUZZER 27
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
#define OLED_ADDRESS 0x3C

<<<<<<< HEAD
static const uint32_t SCAN_COOLDOWN = 2000;      // same tag ignored locally for 2 s
static const uint32_t WIFI_CONNECT_MS = 15000;
static const uint32_t WIFI_RECONNECT_MS = 10000;
static const uint32_t HTTP_CONNECT_MS = 3000;    // request timeouts
static const uint32_t HTTP_READ_MS = 4000;
static const uint32_t HEARTBEAT_MS = 15000;      // backend check while scanning is enabled
static const uint32_t RECHECK_MIN_MS = 5000;     // first retry after a failure
static const uint32_t RECHECK_MAX_MS = 30000;    // back-off ceiling (no flooding)
static const uint32_t AUTH_RETRY_MS = 60000;     // retry after the backend rejects our credential
static const uint32_t MAX_PENDING_MS = 90000;    // give up on an unconfirmed scan after this
=======
static const uint32_t SCAN_COOLDOWN = 2000;
static const uint32_t WIFI_CONNECT_MS = 15000;
static const uint32_t WIFI_RECONNECT_MS = 10000;
static const uint32_t HTTP_CONNECT_MS = 3000;
static const uint32_t HTTP_READ_MS = 4000;
static const uint32_t MAX_PENDING_MS = 90000;
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
static const uint32_t MAX_RETRY_MS = 60000;
static const unsigned MAX_ATTEMPTS = 3;
static const uint64_t MAX_SEQUENCE = 0x7fffffffffffffffULL;
static const size_t RESPONSE_LIMIT = 1024;

<<<<<<< HEAD
// Forward declaration: Arduino IDE inserts function prototypes near the top of
// the sketch, before the class definition further down.
class BoundedResponse;

MFRC522 rfid(SS_PIN, RST_PIN);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
Preferences sequenceStore;

// Connection state. scanningEnabled is the single gate for reading cards.
enum LinkState { LINK_WIFI, LINK_CHECKING, LINK_READY, LINK_BACKEND_DOWN, LINK_AUTH_FAILED };
LinkState linkState = LINK_WIFI;
bool scanningEnabled = false;
bool oledReady = false, operational = false, wifiConnecting = false;
bool previouslyConnected = false, wifiAttempted = false;
uint32_t wifiStarted = 0, wifiLastAttempt = 0, lastScanTime = 0, readyAt = 0;
uint32_t nextBackendCheck = 0, recheckDelay = RECHECK_MIN_MS;
=======
MFRC522 rfid(SS_PIN, RST_PIN);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
Preferences sequenceStore;
bool oledReady = false, operational = false, wifiConnecting = false;
bool previouslyConnected = false, wifiAttempted = false;
uint32_t wifiStarted = 0, wifiLastAttempt = 0, lastScanTime = 0, readyAt = 0;
uint32_t serverNotBefore = 0;
bool serverPaused = false;
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
String lastUID;
uint64_t highWater = 0;

struct PendingScan {
  bool active = false;
<<<<<<< HEAD
  String id, uid, body;
=======
  String id, session, uid, body;
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
  uint64_t sequence = 0;
  unsigned attempts = 0;
  uint32_t created = 0, nextAttempt = 0;
} pending;

bool due(uint32_t now, uint32_t target) {
  return static_cast<int32_t>(now - target) >= 0;
}

// Only fixed diagnostics: never print config, URLs, UIDs, headers or responses.
void showMessage(const char *line1, const char *line2 = "") {
  Serial.println(line1);
  if (!oledReady) return;
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 10); display.println(line1);
  display.setCursor(0, 30); display.println(line2);
  display.display();
}
void beep(unsigned duration) {
  digitalWrite(BUZZER, HIGH); delay(duration); digitalWrite(BUZZER, LOW);
}
void successSignal() {
  digitalWrite(GREEN_LED, HIGH); beep(150); delay(350); digitalWrite(GREEN_LED, LOW);
}
void errorSignal() {
  digitalWrite(RED_LED, HIGH); beep(400); delay(200); digitalWrite(RED_LED, LOW);
}

<<<<<<< HEAD
// ---------------------------------------------------------------- scanning gate
// Every transition is printed once, so the serial monitor shows a clear story
// without being flooded.
void enableScanning() {
  if (scanningEnabled) return;
  scanningEnabled = true;
  recheckDelay = RECHECK_MIN_MS;
  showMessage("Scanning enabled", "Ready to Scan");
}
void disableScanning(const char *reason) {
  if (!scanningEnabled) return;
  scanningEnabled = false;
  showMessage("Scanning disabled", reason);
  digitalWrite(GREEN_LED, LOW);
}
// Backend unreachable / not ready: disable now, retry later with back-off.
void backendLost() {
  bool wasConnected = linkState == LINK_READY;
  linkState = LINK_BACKEND_DOWN;
  if (wasConnected) showMessage("Backend disconnected");
  disableScanning("Backend unavailable");
  nextBackendCheck = millis() + recheckDelay;
  recheckDelay = recheckDelay * 2 > RECHECK_MAX_MS ? RECHECK_MAX_MS : recheckDelay * 2;
  showMessage("Reconnecting", "Waiting for backend");
}
void authenticationFailed() {
  linkState = LINK_AUTH_FAILED;
  disableScanning("Auth failed");
  showMessage("Scanner auth failed", "Check dashboard");
  nextBackendCheck = millis() + AUTH_RETRY_MS;
}

// ------------------------------------------------------------- configuration
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
bool validUuid(const char *s) {
  if (strlen(s) != 36) return false;
  for (unsigned i = 0; i < 36; ++i) {
    if (i == 8 || i == 13 || i == 18 || i == 23) {
      if (s[i] != '-') return false;
    } else if (!isxdigit(static_cast<unsigned char>(s[i]))) return false;
  }
  return strcmp(s, "00000000-0000-0000-0000-000000000000") != 0;
}
bool validSecret(const char *s) {
  if (strlen(s) != 43) return false;
  for (unsigned i = 0; i < 43; ++i) {
    char c = s[i];
    if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
          (c >= '0' && c <= '9') || c == '-' || c == '_')) return false;
  }
  // The last Base64 character has two zero pad bits for a 32-byte key.
  return strchr("AEIMQUYcgkosw048", s[42]) != nullptr;
}
bool validConfiguration() {
  if (!ALLOW_TRUSTED_LAN_HTTP || !WIFI_SSID[0] || !WIFI_PASSWORD[0] ||
      strstr(WIFI_SSID, "REPLACE_") || strstr(WIFI_PASSWORD, "REPLACE_") ||
<<<<<<< HEAD
      !validUuid(SCANNER_UUID) || !validSecret(SCANNER_DEVICE_SECRET)) return false;
=======
      !validUuid(SCANNER_UUID) || !validUuid(CAPTURE_SESSION_UUID) ||
      !validSecret(SCANNER_DEVICE_SECRET)) return false;
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
  String url(FASTAPI_BASE_URL);
  if (!url.startsWith("http://")) return false;
  String authority = url.substring(7);
  int colon = authority.indexOf(':');
  String host = colon < 0 ? authority : authority.substring(0, colon);
  IPAddress ip;
  if (!ip.fromString(host) || ip.toString() != host) return false;
  bool privateIp = ip[0] == 10 || (ip[0] == 172 && ip[1] >= 16 && ip[1] <= 31) ||
                   (ip[0] == 192 && ip[1] == 168);
  if (!privateIp) return false;
  if (colon >= 0) {
    String port = authority.substring(colon + 1);
    if (!port.length() || port.length() > 5) return false;
    for (unsigned i = 0; i < port.length(); ++i) if (!isDigit(port[i])) return false;
    if (port.toInt() < 1 || port.toInt() > 65535) return false;
  }
  return true;
}
String newScanUuid() {
  uint8_t bytes[16];
  esp_fill_random(bytes, sizeof(bytes)); // Wi-Fi is enabled before reading scans.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  char out[37];
  snprintf(out, sizeof(out),
           "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
           bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
           bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]);
  return String(out);
}
<<<<<<< HEAD

// ----------------------------------------------------------- sequence numbers
// Sequences belong to one scanner identity. When the device is re-provisioned
// with a NEW scanner UUID, the counter for that new identity starts at 0 (the
// server tracks every scanner separately, so this cannot reuse a number).
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
bool openSequenceStore() {
  if (!sequenceStore.begin("equip-scan", false)) return false;
  bool hasId = sequenceStore.isKey("scanner"), hasSequence = sequenceStore.isKey("sequence");
  if (hasId != hasSequence) return false;
<<<<<<< HEAD
  if (!hasId || sequenceStore.getString("scanner", "") != String(SCANNER_UUID)) {
    if (hasId) showMessage("New scanner identity", "Sequence restarted");
    if (sequenceStore.putULong64("sequence", 0) != sizeof(uint64_t) ||
        sequenceStore.putString("scanner", SCANNER_UUID) == 0) return false;
  }
  highWater = sequenceStore.getULong64("sequence", UINT64_MAX);
  return highWater <= MAX_SEQUENCE;
}
bool persistHighWater(uint64_t value) {
  if (sequenceStore.putULong64("sequence", value) != sizeof(uint64_t) ||
      sequenceStore.getULong64("sequence", UINT64_MAX) != value) return false;
  highWater = value;
  return true;
}
=======
  if (!hasId) {
    if (sequenceStore.putString("scanner", SCANNER_UUID) == 0 ||
        sequenceStore.putULong64("sequence", 0) != sizeof(uint64_t)) return false;
  }
  if (sequenceStore.getString("scanner", "") != String(SCANNER_UUID)) return false;
  highWater = sequenceStore.getULong64("sequence", UINT64_MAX);
  return highWater <= MAX_SEQUENCE;
}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
bool reserveSequence(uint64_t &reserved) {
  if (highWater >= MAX_SEQUENCE) return false;
  uint64_t next = highWater + 1;
  // Persist BEFORE network I/O. Failures burn numbers; never clear or decrement.
<<<<<<< HEAD
  if (!persistHighWater(next)) return false;
  reserved = next; return true;
}
// The server's high-water mark can only move our counter FORWARD (e.g. after
// flash was erased). It is never used to lower the counter.
bool syncHighWater(uint64_t serverValue) {
  if (serverValue <= highWater) return true;
  if (serverValue > MAX_SEQUENCE) return false;
  return persistHighWater(serverValue);
}

// ------------------------------------------------------------------ HTTP
=======
  if (sequenceStore.putULong64("sequence", next) != sizeof(uint64_t) ||
      sequenceStore.getULong64("sequence", UINT64_MAX) != next) return false;
  highWater = next; reserved = next; return true;
}

>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
class BoundedResponse : public Stream {
 public:
  char data[RESPONSE_LIMIT + 1] = {};
  size_t used = 0;
  bool overflow = false;
  uint32_t deadline = millis() + 8000;
  size_t write(uint8_t c) override { return write(&c, 1); }
  size_t write(const uint8_t *buffer, size_t size) override {
    if (due(millis(), deadline) || size > RESPONSE_LIMIT - used) { overflow = true; return 0; }
    memcpy(data + used, buffer, size); used += size; data[used] = '\0'; return size;
  }
  int available() override { return 0; }
  int read() override { return -1; }
  int peek() override { return -1; }
  void flush() override {}
};
<<<<<<< HEAD

// One bounded request with timeouts and no redirects. Returns the HTTP status
// (negative for connection errors). The body is read only for small responses.
int backendRequest(const char *method, const char *path, const String &body, bool authenticate,
                   BoundedResponse &response, String &retryAfter) {
  WiFiClient client;
  HTTPClient http;
  http.setConnectTimeout(HTTP_CONNECT_MS); http.setTimeout(HTTP_READ_MS);
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);
  http.useHTTP10(true);
  if (!http.begin(client, String(FASTAPI_BASE_URL) + path)) { http.end(); return -1; }
  const char *headers[] = {"Retry-After"};
  http.collectHeaders(headers, 1);
  if (authenticate) {
    http.addHeader("Authorization", String("Scanner ") + SCANNER_UUID + "." + SCANNER_DEVICE_SECRET);
  }
  int status;
  if (strcmp(method, "GET") == 0) {
    status = http.GET();
  } else {
    http.addHeader("Content-Type", "application/json");
    status = http.POST(body);
  }
  retryAfter = http.header("Retry-After");
  if (status > 0 && http.getSize() <= static_cast<int>(RESPONSE_LIMIT)) {
    if (http.writeToStream(&response) < 0) response.overflow = true;
  } else {
    response.overflow = true;
  }
  http.end();
  return status;
}

// ------------------------------------------------------- backend verification
// Step 1: API + database + scanner service. Step 2: our credential.
// A plain TCP/HTTP connection is NOT treated as proof that scanning works.
void checkBackend() {
  if (linkState != LINK_READY) {
    linkState = LINK_CHECKING;
    showMessage("Checking backend");
  }
  String retryAfter;
  BoundedResponse ready;
  int status = backendRequest("GET", "/health/ready", "", false, ready, retryAfter);
  JsonDocument readyDoc;
  if (status != 200 || ready.overflow || deserializeJson(readyDoc, ready.data) ||
      strcmp(readyDoc["status"] | "", "ready") != 0) {
    backendLost(); return;
  }
  if (linkState != LINK_READY) showMessage("Backend connected");

  BoundedResponse beat;
  status = backendRequest("POST", "/device-heartbeat", "", true, beat, retryAfter);
  if (status == 401 || status == 403) { authenticationFailed(); return; }
  JsonDocument beatDoc;
  if (status != 200 || beat.overflow || deserializeJson(beatDoc, beat.data) ||
      strcmp(beatDoc["status"] | "", "ready") != 0 ||
      !beatDoc["scanner_id"].is<const char *>() ||
      strcasecmp(beatDoc["scanner_id"].as<const char *>(), SCANNER_UUID) != 0 ||
      !beatDoc["last_sequence"].is<uint64_t>()) {
    backendLost(); return;
  }
  if (!syncHighWater(beatDoc["last_sequence"].as<uint64_t>())) {
    operational = false; disableScanning("Sequence error");
    showMessage("Sequence Error", "Operator required"); errorSignal(); return;
  }
  if (linkState != LINK_READY) showMessage("Scanner authenticated");
  linkState = LINK_READY;
  nextBackendCheck = millis() + HEARTBEAT_MS;
  enableScanning();
}

// ------------------------------------------------------------ scan submission
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
void finishFailure(const char *message, const char *detail = "Scan not confirmed") {
  pending = PendingScan();
  showMessage(message, detail); errorSignal(); readyAt = millis() + 2000;
}
// Numeric Retry-After only. With no trusted clock, HTTP dates/long delays cause
// abandonment instead of retrying earlier than the server requested.
bool retryDelay(const String &header, uint32_t &wait) {
  if (!header.length()) return true;
  if (header.length() > 5) return false;
  uint32_t seconds = 0;
  for (unsigned i = 0; i < header.length(); ++i) {
    if (!isDigit(header[i])) return false;
    seconds = seconds * 10 + (header[i] - '0');
  }
  if (seconds > MAX_RETRY_MS / 1000) return false;
  if (seconds * 1000 > wait) wait = seconds * 1000;
  return true;
}
<<<<<<< HEAD
// Keep the frozen request and retry it (same scan ID and sequence) once the
// backend is verified again. The server answers a retry idempotently.
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
void transientFailure(const String &retryAfter) {
  uint32_t wait = 1000UL << (pending.attempts ? pending.attempts - 1 : 0);
  uint32_t age = millis() - pending.created;
  if (!retryDelay(retryAfter, wait)) {
<<<<<<< HEAD
    finishFailure("Server Backoff", "Outcome uncertain"); return;
=======
    // Do not immediately accept new cards and evade an unsupported Retry-After.
    operational = false;
    finishFailure("Server Backoff", "Operator required"); return;
  }
  if (retryAfter.length()) {
    serverNotBefore = millis() + wait; serverPaused = true;
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
  }
  if (pending.attempts >= MAX_ATTEMPTS ||
      age >= MAX_PENDING_MS || wait >= MAX_PENDING_MS - age) {
    finishFailure("Network Error", "Outcome uncertain"); return;
  }
  pending.nextAttempt = millis() + wait;
<<<<<<< HEAD
=======
  showMessage(retryAfter.length() ? "Server Backoff" : "Network Error", "Retry scheduled"); errorSignal();
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
}
bool acceptedReceipt(const char *body, bool &duplicate) {
  JsonDocument receipt;
  if (deserializeJson(receipt, body)) return false;
  if (!receipt["scan_id"].is<const char *>() || pending.id != receipt["scan_id"].as<String>() ||
      !receipt["sequence"].is<uint64_t>() || receipt["sequence"].as<uint64_t>() != pending.sequence ||
      !receipt["uid"].is<const char *>() || pending.uid != receipt["uid"].as<String>() ||
      !receipt["duplicate"].is<bool>() || !receipt["asset_id"].is<const char *>() ||
      !validUuid(receipt["asset_id"].as<const char *>())) return false;
  duplicate = receipt["duplicate"].as<bool>(); return true;
}
void submitPending() {
  ++pending.attempts;
  showMessage("Sending Scan");
<<<<<<< HEAD
  String retryAfter;
  BoundedResponse response;
  int status = backendRequest("POST", "/device-scans", pending.body, true, response, retryAfter);
  if (status == 200) {
    bool duplicate = false;
    if (response.overflow || !acceptedReceipt(response.data, duplicate)) {
      transientFailure(retryAfter); return;
    }
    pending = PendingScan();
    showMessage("Scan Accepted", duplicate ? "Already received" : "Equipment found");
    successSignal(); readyAt = millis() + 2000;
    nextBackendCheck = millis() + HEARTBEAT_MS;  // a successful scan proves the link
    return;
  }
  const char *detail = "";
  JsonDocument error;
  if (!response.overflow && !deserializeJson(error, response.data)) detail = error["detail"] | "";
  if (status < 0 || status == 408 || status == 502 || status == 503 || status == 504) {
    // Backend/network failure: stop scanning NOW, keep this scan for a retry.
    backendLost(); transientFailure(retryAfter);
  } else if (status == 429 || (status >= 500 && status <= 599)) {
    if (status == 429 && !retryAfter.length()) retryAfter = "60";
    transientFailure(retryAfter);
  } else if (status == 401 || status == 403) {
    pending = PendingScan(); authenticationFailed(); errorSignal();
  } else if (status == 404) {
    finishFailure("Tag not registered", "Register in dashboard");
  } else if (status == 409 && strcmp(detail, "RFID UID was scanned too recently") == 0) {
    pending = PendingScan(); showMessage("Already scanned"); readyAt = millis() + 1000;
  } else if (status == 409 && strcmp(detail, "Scan identifier or sequence conflicts with prior scans") == 0) {
    // Our counter is behind the server: re-check now; the heartbeat moves it forward.
    finishFailure("Sequence conflict", "Resyncing");
    nextBackendCheck = millis();
  } else if (status == 409) {
    finishFailure("Tag conflict", "Check NFC assets");
=======
  WiFiClient client;
  HTTPClient http;
  http.setConnectTimeout(HTTP_CONNECT_MS); http.setTimeout(HTTP_READ_MS);
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);
  http.useHTTP10(true);
  if (!http.begin(client, String(FASTAPI_BASE_URL) + "/device-scans")) {
    http.end(); transientFailure(""); return;
  }
  const char *headers[] = {"Retry-After"};
  http.collectHeaders(headers, 1);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Scanner ") + SCANNER_UUID + "." + SCANNER_DEVICE_SECRET);
  int status = http.POST(pending.body);
  String retryAfter = http.header("Retry-After");
  if (status == 200) {
    BoundedResponse response;
    bool duplicate = false;
    bool valid = http.getSize() <= static_cast<int>(RESPONSE_LIMIT);
    if (valid) valid = http.writeToStream(&response) >= 0 && !response.overflow;
    valid = valid && acceptedReceipt(response.data, duplicate);
    http.end();
    if (!valid) { transientFailure(retryAfter); return; }
    pending = PendingScan();
    showMessage("Scan Accepted", duplicate ? "Already received" : "Equipment staged");
    successSignal(); readyAt = millis() + 2000; return;
  }
  bool expiredSession = false;
  if (status == 409) {
    BoundedResponse response;
    JsonDocument error;
    if (http.getSize() <= static_cast<int>(RESPONSE_LIMIT) &&
        http.writeToStream(&response) >= 0 && !response.overflow &&
        !deserializeJson(error, response.data)) {
      const char *detail = error["detail"] | "";
      expiredSession = strcmp(detail, "Scanner has no active capture session") == 0;
    }
  }
  // Never print arbitrary response bodies, URLs, headers or library diagnostics.
  http.end();
  if (status < 0 || status == 408 || status == 429 || (status >= 500 && status <= 599)) {
    if (status == 429 && !retryAfter.length()) retryAfter = "60";
    transientFailure(retryAfter);
  } else if (status == 401 || status == 403) {
    operational = false; finishFailure("Scanner Denied", "Check provisioning");
  } else if (status == 404) {
    finishFailure("Unknown Equipment");
  } else if (status == 409) {
    // This status also covers sequence conflicts and UID cooldown, not just expiry.
    finishFailure(expiredSession ? "Session Expired" : "Session / Conflict", "Check session/seq");
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
  } else if (status == 413 || status == 422 || status == 400) {
    finishFailure("Invalid Scan", "Check configuration");
  } else {
    finishFailure("Scan Rejected", "Check API setup");
  }
}
<<<<<<< HEAD

// ------------------------------------------------------------------- Wi-Fi
void maintainWifi() {
  uint32_t now = millis();

  if (WiFi.status() == WL_CONNECTED) {
    wifiConnecting = false;

    if (!previouslyConnected) {
      Serial.println("Wi-Fi connected");
      Serial.print("ESP32 IP Address: ");
      Serial.println(WiFi.localIP());
      previouslyConnected = true;
      recheckDelay = RECHECK_MIN_MS;
      nextBackendCheck = now;  // verify the backend right away
      linkState = LINK_CHECKING;
    }
    return;
  }

  if (previouslyConnected) {
    previouslyConnected = false;
    linkState = LINK_WIFI;
    disableScanning("Wi-Fi lost");
    showMessage("Wi-Fi disconnected", "Reconnecting");
  }

  if (wifiConnecting && now - wifiStarted >= WIFI_CONNECT_MS) {
    WiFi.disconnect(false, false);
    wifiConnecting = false;
    showMessage("Wi-Fi unavailable", "Reconnecting");
  }

  if (!wifiConnecting && (!wifiAttempted || now - wifiLastAttempt >= WIFI_RECONNECT_MS)) {
    wifiAttempted = true;
    wifiConnecting = true;
    wifiStarted = wifiLastAttempt = now;

    showMessage("Connecting to Wi-Fi");
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}

=======
void maintainWifi() {
  uint32_t now = millis();
  if (WiFi.status() == WL_CONNECTED) {
    wifiConnecting = false;
    if (!previouslyConnected) {
      showMessage("Wi-Fi Connected", pending.active ? "Retry pending" : "Ready to Scan");
      previouslyConnected = true;
    }
    return;
  }
  if (previouslyConnected) {
    previouslyConnected = false; showMessage("Wi-Fi disconnected", "Reconnecting");
  }
  if (wifiConnecting && now - wifiStarted >= WIFI_CONNECT_MS) {
    WiFi.disconnect(false, false); wifiConnecting = false;
    showMessage("Network Error", "Wi-Fi unavailable");
  }
  if (!wifiConnecting && (!wifiAttempted || now - wifiLastAttempt >= WIFI_RECONNECT_MS)) {
    wifiAttempted = true; wifiConnecting = true; wifiStarted = wifiLastAttempt = now;
    showMessage("Connecting Wi-Fi");
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
String getUID() {
  String uid;
  for (byte i = 0; i < rfid.uid.size; ++i) {
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase(); return uid;
}
<<<<<<< HEAD

=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
void setup() {
  Serial.begin(115200);
  pinMode(GREEN_LED, OUTPUT); pinMode(RED_LED, OUTPUT); pinMode(BUZZER, OUTPUT);
  digitalWrite(GREEN_LED, LOW); digitalWrite(RED_LED, LOW); digitalWrite(BUZZER, LOW);
  Wire.begin(21, 22);
  oledReady = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDRESS);
  showMessage("IoT Inventory", "Starting");
  SPI.begin(SCK_PIN, MISO_PIN, MOSI_PIN, SS_PIN);
  rfid.PCD_Init(); delay(500);
  byte version = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  Serial.print("RC522 version: 0x"); Serial.println(version, HEX);
  if (version == 0x00 || version == 0xFF) {
    showMessage("RFID ERROR", "Check wiring"); errorSignal(); return;
  }
  if (!validConfiguration()) {
    showMessage("Configuration Error", "Check local header"); errorSignal(); return;
  }
  if (!openSequenceStore()) {
    showMessage("Sequence Error", "Operator required"); errorSignal(); return;
  }
  WiFi.persistent(false); WiFi.mode(WIFI_STA); WiFi.setAutoReconnect(false);
<<<<<<< HEAD
  operational = true;
  showMessage("Scanning disabled", "Waiting for backend");
  maintainWifi();
}

=======
  operational = true; maintainWifi();
}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
void loop() {
  if (!operational) { delay(20); return; }
  maintainWifi();
  uint32_t now = millis();
<<<<<<< HEAD
  bool wifiUp = WiFi.status() == WL_CONNECTED;

  // Periodic backend verification (heartbeat when ready, back-off when not).
  if (wifiUp && linkState != LINK_WIFI && due(now, nextBackendCheck)) {
    checkBackend();
    now = millis();
  }

  if (pending.active) {
    if (now - pending.created >= MAX_PENDING_MS) {
      finishFailure("Network Error", "Outcome uncertain");
    } else if (scanningEnabled && wifiUp && due(now, pending.nextAttempt)) {
=======
  if (serverPaused && due(now, serverNotBefore)) serverPaused = false;
  if (pending.active) {
    if (now - pending.created >= MAX_PENDING_MS) {
      finishFailure("Network Error", "Outcome uncertain");
    } else if (!serverPaused && WiFi.status() == WL_CONNECTED && due(now, pending.nextAttempt)) {
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
      submitPending();
    }
    delay(10); return;  // one event at a time; no unbounded offline queue
  }
<<<<<<< HEAD

  // The scanning gate: no backend verification, no card reads.
  if (!scanningEnabled || !wifiUp || (readyAt && !due(now, readyAt))) {
=======
  if (serverPaused || WiFi.status() != WL_CONNECTED || (readyAt && !due(now, readyAt))) {
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    delay(10); return;
  }
  if (readyAt) { readyAt = 0; showMessage("Ready to Scan"); }
  // Halted cards do not answer REQA: do not use WUPA/reinitialize for held cards.
  if (!rfid.PICC_IsNewCardPresent()) { delay(10); return; }
  if (!rfid.PICC_ReadCardSerial()) {
    rfid.PICC_HaltA(); rfid.PCD_StopCrypto1();
    showMessage("Read Failed", "Try again"); errorSignal(); return;
  }
  bool supported = rfid.uid.size == 4 || rfid.uid.size == 7 || rfid.uid.size == 10;
  String uid = supported ? getUID() : String();
  rfid.PICC_HaltA(); rfid.PCD_StopCrypto1();  // cleanup before all network/error paths
  if (!supported) { finishFailure("Invalid RFID UID"); return; }
  if (uid == lastUID && now - lastScanTime < SCAN_COOLDOWN) return;
  lastUID = uid; lastScanTime = now;
  if (!reserveSequence(pending.sequence)) {
<<<<<<< HEAD
    operational = false; disableScanning("Sequence error");
    finishFailure("Sequence Error", "Operator required"); return;
  }
  pending.id = newScanUuid();
  pending.uid = uid; pending.attempts = 0;
  JsonDocument request;
  request["scan_id"] = pending.id;
=======
    operational = false; finishFailure("Sequence Error", "Operator required"); return;
  }
  pending.id = newScanUuid();
  pending.session = String(CAPTURE_SESSION_UUID); pending.session.toLowerCase();
  pending.uid = uid; pending.attempts = 0;
  JsonDocument request;
  request["scan_id"] = pending.id; request["capture_session_id"] = pending.session;
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
  request["sequence"] = pending.sequence; request["uid"] = pending.uid;
  serializeJson(request, pending.body);
  pending.created = pending.nextAttempt = millis(); pending.active = true;
}
