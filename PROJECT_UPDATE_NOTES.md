> **Superseded.** See [SYSTEM_UPDATE_NOTES.md](SYSTEM_UPDATE_NOTES.md) for the current system (persistent scanner authentication, complete dashboard). Kept for history.

# Project integration notes

- Updated `arduino/sketch_nov19a/sketch_nov19a.ino`: `RST_PIN` now uses GPIO 0 to match the user's confirmed RC522 wiring. SS/SCK/MISO/MOSI remain 5/18/19/23.
- Updated `docs/hardware/ESP32_FASTAPI_INTEGRATION.md` to document the confirmed RC522 RST pin.
- Added a responsive frontend prototype under `frontend/` using plain HTML/CSS/JavaScript.
- The UI starts with clearly labelled demo data. It can connect to verified read endpoints using a staff bearer token entered at runtime; the token is memory-only.
- The frontend does not implement OAuth/PKCE, equipment registration, borrowing mutations, maintenance transitions or audit finalization. These require approved auth integration and explicit API workflows.
- No backend code, database configuration, scanner credentials or device secrets were changed or added.
- Firmware compile/upload and live API integration have not been performed in this environment.
