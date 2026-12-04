# ESP32 RC522 scanner → FastAPI (persistent authentication)

The ESP32 reads NFC stickers with the RC522 and sends each UID to the backend.
It scans **only while the backend is verified**: API, PostgreSQL and the scanner
service must be ready and the scanner's own credential must be accepted. There
are no capture sessions to start or renew (removed in migration `a1f3c5e7b902`).

## Hardware and Arduino dependencies

Keep the user's confirmed RC522 wiring unchanged for this build:

| Component | ESP32 GPIO |
|---|---|
| RC522 SS / RST | 5 / 0 (this build; matches the confirmed user wiring) |
| RC522 SCK / MISO / MOSI | 18 / 19 / 23 |
| OLED SDA / SCL (address 0x3C) | 21 / 22 |
| Green / red LED | 25 / 26 |
| Buzzer | 27 |

Install the Espressif **esp32** Arduino board package (target Arduino-ESP32 3.x)
and select the board matching the actual ESP32 module. Library Manager dependencies:

- **MFRC522** (existing RC522 library).
- **Adafruit GFX Library**, **Adafruit SSD1306**, and their Adafruit BusIO dependency.
- **ArduinoJson 7.x** (the sketch uses `JsonDocument` and 64-bit integer JSON values).

SPI, Wire, WiFi, HTTPClient, Preferences and ESP random functions come from the
ESP32 board package. No PN532 library is used. Set **Core Debug Level: None** to
avoid library debug output; application Serial diagnostics contain only fixed
state messages, the RC522 version register and the ESP32 IP address, never credentials, UIDs or bodies.
Exact board/library compatibility still requires a manual compile and upload.

## Private local configuration

Copy `arduino/sketch_nov19a/scanner_config.example.h` beside the sketch as
`scanner_config.local.h`. The local header is Git-ignored; the example contains
placeholders only. Missing local configuration deliberately fails compilation.
Do not place real credentials in the `.ino`, example, documentation or Git.

| Constant | Value |
|---|---|
| `WIFI_SSID` / `WIFI_PASSWORD` | Trusted Wi-Fi network shared by laptop and ESP32 |
| `FASTAPI_BASE_URL` | Laptop LAN IPv4 and port, e.g. `http://192.168.1.100:8000` |
| `SCANNER_UUID` | Shown by the dashboard when you register the scanner |
| `SCANNER_DEVICE_SECRET` | Shown **once** by the dashboard at registration/rotation |
| `ALLOW_TRUSTED_LAN_HTTP` | Set to `true` only for the trusted lab LAN |

Register the scanner on the dashboard's **Scanners** page and paste the two lines it
shows. See [scanner provisioning](../backend/SCANNER_PROVISIONING.md). Never give the
ESP32 the database password or a staff credential.

The local file and compiled firmware contain plaintext device/Wi-Fi credentials.
Keep the workstation, firmware binaries, backups and physical device private.
Revoke a lost device from the dashboard.

## Laptop network and API

On Windows, run `ipconfig` manually and locate **IPv4 Address** under the active
Wi-Fi adapter. Use that address, not a Docker/virtual adapter or default gateway.
This demonstration firmware accepts only explicit RFC1918 addresses (10/8,
172.16/12 or 192.168/16), with an optional port. No hostname, loopback address,
URL path, query, credentials or trailing slash is accepted. Port defaults to 80
when omitted. Set the API's actual port explicitly when using 8000.

Start the already configured backend in the project's Python environment using
the normal deployment procedure. For a manual LAN demo, its listener must bind
the laptop's LAN interface or `0.0.0.0`, for example:

```powershell
.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --no-proxy-headers
```

Keep existing authentication,
deployment verification and database settings. Allow the API port through Windows
Firewall only on the intended private network. Do not expose PostgreSQL: it stays
localhost-only and the ESP32 never uses its port. CORS is a browser control and
does not authorize or prevent ESP32 HTTP requests.

Both devices must be able to communicate directly. Guest-network isolation,
college access-point client isolation, captive portals, VPN routing or changed
DHCP addresses can prevent this. Prefer a reserved laptop LAN address for the demo.
The classic ESP32 normally requires a compatible 2.4 GHz Wi-Fi network; confirm
the actual module and college network requirements. This sketch uses normal
SSID/password Wi-Fi, not enterprise EAP or captive-portal authentication.

**HTTP is not encrypted. Network observers can capture the device secret and scan
traffic.** Private addressing is not encryption or proof of network trust. This
firmware requires explicit HTTP opt-in and is for the trusted demo only. Production
requires an HTTPS implementation with certificate verification, trusted time/CA
management and protected credential provisioning. It intentionally has no insecure
TLS fallback, certificate-verification bypass, redirects or production-TLS claim.

## Upload

1. Open `arduino/sketch_nov19a/sketch_nov19a.ino` in Arduino IDE.
2. Select the ESP32 board and USB port; install the libraries above.
3. Create `scanner_config.local.h` (above). Use normal upload with
   **Erase All Flash Before Sketch Upload: Disabled** so the sequence counter survives.
4. Upload and open Serial Monitor at **115200** baud.
5. Expected serial output (each line printed once per change, not repeatedly):

   ```text
   IoT Inventory
   RC522 version: 0x92
   Scanning disabled
   Connecting to Wi-Fi
   Wi-Fi connected
   ESP32 IP Address: 192.168.1.57
   Checking backend
   Backend connected
   Scanner authenticated
   Scanning enabled
   ```

6. The dashboard Scanners page shows the scanner **Online**. Scan a registered
   sticker: it appears on **Live scanning** within 2 seconds.

## Connection state machine

```
boot → Scanning disabled → Connecting to Wi-Fi → Wi-Fi connected
     → Checking backend:  GET /health/ready   (API + database + scanner routines)
     → Backend connected: POST /device-heartbeat (credential valid, not revoked)
     → Scanner authenticated → Scanning enabled
     → heartbeat every 15 s while enabled
any failure → Scanning disabled
     backend/network failure → "Backend disconnected", "Reconnecting";
                               retry after 5 s, 10 s, 20 s, then every 30 s
     credential rejected (401/403) → "Scanner auth failed"; retry every 60 s
     Wi-Fi lost → "Wi-Fi disconnected", reconnect every 10 s
```

A plain TCP/HTTP connection is not treated as ready: `/health/ready` runs a real
database query and checks the scanner routines exist, and the heartbeat proves the
credential. While scanning is disabled the RC522 is not polled at all, so cards are
never accepted offline. A scan submission that fails with a network error or
502/503/504 disables scanning immediately.

Request load: one heartbeat every 15 s when healthy (4/min), at most one check
every 30 s when the backend is down. The backend limit is 60 requests/minute per
scanner.

## Protocol, persistence and bounds

```text
Authorization: Scanner <scanner_uuid>.<device_secret>
POST /device-heartbeat      (empty body)
POST /device-scans          {"scan_id":"<random v4 uuid>","sequence":1,"uid":"04A1B2C3"}
```

Only 4-, 7- or 10-byte UIDs are submitted, as uppercase hex with leading zeroes.
One scan is pending at a time; no offline queue. The same tag is ignored locally
for 2 s and by the backend for 3 s, so a held tag gives one record.

**Sequence numbers.** NVS namespace `equip-scan` stores the scanner UUID and the
highest sequence used. The next number is written and read back **before** the
request is sent. Reboots, Wi-Fi loss and HTTP failures never decrease or reuse it.
Each heartbeat returns the server's `last_sequence`; if it is higher (for example
after flash was erased) the device moves forward to it, never backward. If the
backend reports a sequence conflict the device re-checks immediately and resyncs.
When the configured `SCANNER_UUID` changes (new registration), the counter for the
new identity starts at 0, which is safe because the server tracks each scanner
separately.

**Retries.** Every retry sends the identical body (same scan ID, sequence, UID);
the backend answers retries idempotently. A pending scan survives a backend outage
and is resent after recovery, for up to 90 s and three attempts. After that the
outcome is reported as uncertain; check Live scanning before scanning again.

## OLED / serial messages

| Message | Meaning |
|---|---|
| Scanning enabled / Ready to Scan | Backend verified; present a tag |
| Scanning disabled / Backend unavailable | Backend or database not ready; retrying automatically |
| Scanner auth failed / Check dashboard | Wrong, replaced or revoked secret |
| Scan Accepted / Equipment found | Backend matched the tag to an asset |
| Scan Accepted / Already received | Idempotent retry of an accepted scan |
| Tag not registered | Register the sticker in NFC assets (Live scanning offers a shortcut) |
| Already scanned | Same tag within 3 s; ignored |
| Sequence conflict / Resyncing | Counter behind server; fixed automatically by the next heartbeat |
| Tag conflict | Sticker linked to more than one asset; fix in NFC assets |
| Network Error / Outcome uncertain | Retry budget expired |
| Sequence Error / Configuration Error / RFID ERROR | Local problem; check flash, config header or wiring |

## Troubleshooting

- **Stays at "Checking backend":** open `http://<laptop-ip>:8000/health/ready` from a
  phone on the same Wi-Fi. Check firewall, `--host 0.0.0.0`, and the IP in the header.
- **Health OK but "Scanner auth failed":** the secret was replaced or the scanner was
  revoked. Check the Scanners page (Authentication column).
- **Online but scans rejected "Tag not registered":** register the UID on NFC assets.
- **Configuration Error:** placeholders left, secret not 43 characters, URL not a
  private IPv4, or `ALLOW_TRUSTED_LAN_HTTP` still `false`.

## Verification status

`backend/tests/test_esp32_firmware_contract.py` checks the source against the
backend contracts (payload fields, receipt and heartbeat fields, readiness order,
gating of card reads, back-off constants, required serial messages, sequence
persistence order). The protocol was exercised end to end with a simulated device
against a live backend. The sketch was syntax/type-checked with g++ against stub
headers, but **not compiled with the ESP32 toolchain and not run on hardware**
during this update. Compile in Arduino IDE and test on the board.
