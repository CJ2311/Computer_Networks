# System update: dashboard-only operation and 24/7 scanner authentication

Migration head: **`a1f3c5e7b902`** (parent `d7e2f9a410bc`).

## What changed

1. **No more capture sessions.** ESP32 scanners authenticate with a persistent device
   credential only. Nothing expires; nothing needs renewing. Staff authentication is
   completely separate from scanner authentication.
2. **Backend-gated scanning.** The ESP32 enables card reading only after
   `GET /health/ready` (API + PostgreSQL + scanner service) and
   `POST /device-heartbeat` (credential valid) both succeed. It re-checks every 15 s,
   disables scanning immediately on any failure, and recovers automatically with
   back-off (5 → 10 → 20 → 30 s).
3. **Scanner management in the dashboard.** Register (secret shown once), edit, replace
   secret, revoke; online/offline, authentication status, last communication, last
   scan, last error. The Python CLI was removed.
4. **Live scanning page.** Every scan appears within 2 s with equipment, asset code,
   accepted/rejected and reason, plus one-click Issue / Return / Register tag.
5. **Complete dashboard.** Overview, Equipment, NFC assets, Students, Borrowing,
   Returns, Maintenance, Inventory audits, Reports (CSV export) and Scanners all call
   real endpoints. Swagger (`/docs`) stays available but is not needed.
6. **Persistent scan log** replaces the 120-second staging table, so scan history is
   kept and shown in Reports.

## Files

New
- `backend/alembic/application_versions/a1f3c5e7b902_persistent_scanner_auth.py` – migration
- `backend/alembic/scanner_safety_legacy.py` – frozen verifier for historical step `c3a7e9b120df`
- `.env.example`
- `SYSTEM_UPDATE_NOTES.md` (this file)

Removed (replaced by the dashboard)
- `scripts/provision_equipment_scanner.py`
- `backend/tests/test_scanner_provisioning.py`, `infra/nfc_postgres/tests/test_scanner_provisioning.py`

Backend
- `backend/app/main.py` – `/health/ready`, dashboard served at `/dashboard/`, CORS header list
- `backend/app/models/scanners.py`, `models/__init__.py` – new scanner columns, `ScannerScanLog`
- `backend/app/schemas/scanners.py`, `services/scanners.py`, `routers/scanners.py` – device heartbeat, scan without session, scanner management, scan feed
- `backend/app/auth/scanners.py` – capture-secret dependency removed
- `backend/app/routers/operations.py`, `schemas/operations.py` – `GET /students` (search / id lookup), `GET /staff`
- `backend/app/routers/equipment.py` – `search`, `category`, `tracking_type` filters on `GET /equipment`
- `backend/alembic/application_safety.py`, `scanner_safety.py` – verify the new objects
- `backend/alembic/application_versions/c3a7e9b120df_scanner_ingestion.py` – imports the frozen legacy verifier (behaviour unchanged)

Firmware
- `arduino/sketch_nov19a/sketch_nov19a.ino`, `scanner_config.example.h`

Frontend
- `frontend/index.html`, `frontend/script.js`, `frontend/style.css`, `frontend/README.md`, `frontend/INTEGRATION.md`

Tests and infrastructure
- `backend/tests/test_scanner_ingestion.py` (rewritten), `test_esp32_firmware_contract.py` (rewritten for the new protocol),
  `test_alembic_environment.py`, `test_backend_api_foundation.py`, `test_backend_foundation.py`,
  `test_backend_handover_docs.py`, `test_history_protection.py`, `test_nfc_disposable_infrastructure.py`,
  `test_staff_only_auth.py`, `test_student_nfc.py`, `test_student_nfc_timing.py`
- `infra/nfc_postgres/tests/test_scanner_ingestion.py` (rewritten), `diagnostics.py`, `worker.Dockerfile`, `worker.Dockerfile.dockerignore`

Docs
- `docs/backend/SCANNER_PROVISIONING.md` (rewritten), `docs/hardware/ESP32_FASTAPI_INTEGRATION.md` (rewritten),
  `docs/backend/API.md`, `BACKEND_HANDOVER.md`, `DEPLOYMENT.md`, `STUDENT_NFC.md`, `docs/openapi.json`,
  `backend/alembic_nfc_demo/README.md`, `infra/nfc_postgres/README.md`, `README.md`

## Database migration

What `a1f3c5e7b902` does, in one transaction (all or nothing):

- Keeps every scanner identity: UUID, secret digest, enabled flag and sequence
  high-water mark. Already-provisioned devices keep working with their existing
  `SCANNER_UUID` / `SCANNER_DEVICE_SECRET`. Existing scanners get the name
  `Scanner <first 8 chars of id>`; rename them on the Scanners page.
- Drops the five capture-session columns and the old capture routines.
- Adds name, location, notes, created/revoked by/at, last seen, last scan, last error.
- Creates `scanner_scan_log`, copies any staged scans into it, drops `scanner_scan_events`.
- Installs five guarded routines; `inventory_app` still has no direct table access.
- Does not touch equipment, assets, students, loans, returns, maintenance or audits.

Steps (Windows PowerShell, from the project folder):

```powershell
# 1. Stop the backend (Ctrl+C in its window).

# 2. Back up the database (adjust the PostgreSQL path/version if different).
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h 127.0.0.1 -p 5432 -U postgres -d inventory_nfc_demo -F c -f "backup_before_a1f3c5e7b902.dump"

# 3. Apply the migration with the existing guarded runner.
#    Type EXTEND inventory_nfc_demo when asked, then the postgres password.
.\.venv\Scripts\python.exe scripts\deploy_nfc_application.py --database inventory_nfc_demo --server-address 127.0.0.1 --port 5432 --administrator postgres --schema public
```

Expected: `Application extension revision and protections verified.`
The runner accepts a database at `d7e2f9a410bc` (or any earlier approved revision)
and upgrades it to `a1f3c5e7b902`, then runs the full ownership/privilege/routine
verifier before committing. If anything fails, nothing is changed.
The migration is forward-only. To go back, recreate the database from the backup.
This discards everything recorded after the backup was taken:

```powershell
$pg = "C:\Program Files\PostgreSQL\18\bin"
& "$pg\dropdb.exe"     -h 127.0.0.1 -p 5432 -U postgres inventory_nfc_demo
& "$pg\createdb.exe"   -h 127.0.0.1 -p 5432 -U postgres -O postgres inventory_nfc_demo
& "$pg\pg_restore.exe" -h 127.0.0.1 -p 5432 -U postgres -d inventory_nfc_demo "backup_before_a1f3c5e7b902.dump"
```

## Installation and startup (Windows PowerShell)

```powershell
cd C:\path\to\Computer_Networks_project_updated

# First time only
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env          # set INVENTORY_APP_PASSWORD; keep APP_ENV=development, DEV_AUTH_ENABLED=true

# Allow the ESP32 to reach the API (private networks only)
New-NetFirewallRule -DisplayName "LabOps API 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private

# Find this computer's Wi-Fi IPv4 address for the ESP32 config
ipconfig

# Start the backend (listens on the LAN so the ESP32 can connect)
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --no-proxy-headers
```

Check: open `http://127.0.0.1:8000/health/ready` → `{"status":"ready",...}`.

## Dashboard

**http://127.0.0.1:8000/dashboard/**

Open it on the same computer as the backend (development sign-in is accepted only
from this computer; opening it via the LAN IP will be refused). Sign in with your
development staff ID: one of `DEV-FACULTY`, `DEV-ASSISTANT` or `20181605`, which
must exist as an active FACULTY or LAB_ASSISTANT user. Revoking scanners and replacing
secrets need a FACULTY account. New staff accounts: `scripts/provision_staff_user.py`.

## ESP32 firmware

1. Dashboard → **Scanners → Register a new ESP32 scanner**. Copy the two lines shown.
2. In `arduino\sketch_nov19a\`, copy `scanner_config.example.h` to
   `scanner_config.local.h` and fill in:
   `WIFI_SSID`, `WIFI_PASSWORD`, `FASTAPI_BASE_URL` (e.g. `http://192.168.1.100:8000`
   from `ipconfig`), the two pasted lines, and `ALLOW_TRUSTED_LAN_HTTP = true`.
   An existing device keeps its current `SCANNER_UUID`/`SCANNER_DEVICE_SECRET`;
   just delete the `CAPTURE_SESSION_UUID` line.
3. Arduino IDE: board = your ESP32 module, libraries MFRC522, Adafruit GFX,
   Adafruit SSD1306, ArduinoJson 7.x. **Erase All Flash Before Sketch Upload: Disabled.**
4. Upload, open Serial Monitor at 115200. Expect: `Connecting to Wi-Fi` →
   `Checking backend` → `Backend connected` → `Scanner authenticated` → `Scanning enabled`.
5. The scanner shows **Online** on the Scanners page. Scan a sticker; it appears on
   **Live scanning**.

Wiring is unchanged: RC522 SS 5, RST 0, SCK 18, MISO 19, MOSI 23; OLED 21/22;
LEDs 25/26; buzzer 27. Details: `docs/hardware/ESP32_FASTAPI_INTEGRATION.md`.

## Configuration

| Where | Setting |
|---|---|
| `.env` | `INVENTORY_APP_PASSWORD`, `INVENTORY_DB_HOST`, `INVENTORY_DB_PORT`, `INVENTORY_DATABASE_NAME=inventory_nfc_demo`, `APP_ENV=development`, `DEV_AUTH_ENABLED=true`; `CORS_ALLOWED_ORIGINS` only if the dashboard is served elsewhere |
| `scanner_config.local.h` | Wi-Fi, backend URL, scanner UUID and secret, HTTP opt-in |
| Dashboard | Scanner names/locations, secrets, revocation |

No password, database credential, scanner secret or API credential is in source code.
`.env` and `scanner_config.local.h` are Git-ignored.

## Testing results

Performed in this update:

| Check | Result |
|---|---|
| Backend unit tests (`backend/tests`, excluding legacy host integration) | **1707 passed, 0 failed**, 1 skipped (before: 8 failing tests caused by the earlier `d7e2f9a410bc` / RST pin changes, now fixed) |
| PostgreSQL integration tests: new scanner suite + existing handover and student-NFC suites, run against a scratch PostgreSQL **16** database | **24 passed** |
| Migration: fresh install to `a1f3c5e7b902` with the project's own deploy runners and full verifier | Passed |
| Migration: populated upgrade from `d7e2f9a410bc` (active capture session, revoked scanner, staged scan) | Passed; identities, digests, sequences and revoked state preserved |
| API end-to-end workflow with a simulated ESP32 (register equipment → NFC asset → scanner → readiness/auth → scan → dashboard → backend stopped → scanning disabled → restart → re-enabled → unknown UID → duplicates → issue → return → statistics, plus maintenance, audits, reports, rotate, revoke) | **56 / 56 checks passed** |
| Dashboard in headless Chrome (all pages, forms, confirmations, CSV export, secret never stored, lab-assistant restrictions, mobile width) | **42 / 42 checks passed**, no console errors |
| Firmware | g++ syntax/type check with stub Arduino headers passed; contract tests passed |
| Python `compileall`, JavaScript `node --check` | Passed |

**Not performed:**
- **No hardware test.** The firmware was not compiled with the ESP32 toolchain (download
  was blocked in this environment) and was not run on an ESP32, RC522 or real NFC sticker.
- The project's Docker harness on PostgreSQL **18.4** was not run (no Docker here). The
  PostgreSQL tests above ran on PostgreSQL 16 with only the runner's version-range check
  relaxed in the local test setup; your runner still requires 18.4.

Please run on your hardware: the section 11 workflow (power-on, Serial messages,
scan, unplug/stop backend, recovery) and compile in Arduino IDE.

## Remaining limitations

- Plain HTTP on the LAN: the device secret is visible to anyone sniffing the network.
  Use a trusted network; production needs HTTPS on the ESP32.
- Development sign-in only from the backend computer, with a fixed list of IDs.
  College SSO is still pending IT approval.
- Live views refresh by polling (2 s live page, 5 s scanners, 15 s overview); no push.
- "Online" means a heartbeat within 60 s, so a powered-off scanner shows Offline after up to a minute.
- The scan log is kept indefinitely (no automatic clean-up).
- Not in the dashboard: reporting/reconciling *missing* assets (the report is viewable),
  bulk CSV import, and student NFC card writing (separate approved protocol).
- Quantity items can only be returned complete and working (existing backend rule).
- A scan whose response is lost during an outage is retried for up to 90 s; after that
  the device shows "Outcome uncertain". Check Live scanning before rescanning.
