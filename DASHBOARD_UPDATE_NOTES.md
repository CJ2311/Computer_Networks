> **Superseded.** See [SYSTEM_UPDATE_NOTES.md](SYSTEM_UPDATE_NOTES.md) for the current system (persistent scanner authentication, complete dashboard). Kept for history.

# Dashboard update notes

This update expands the existing static frontend so staff can perform common inventory actions from the dashboard instead of manually submitting those requests in Swagger UI.

## Added dashboard actions

- Register equipment definitions (`POST /equipment`).
- Register NFC assets and associate their tag UIDs with equipment (`POST /assets`).
- Resolve or create student records (`POST /students/resolve`).
- Issue an individual asset: resolve the student, then create a checkout (`POST /checkouts`).
- Record returns (`POST /checkouts/{checkout_id}/return`).
- Report maintenance issues (`POST /maintenance`).
- Start inventory audits (`POST /inventory-audits`).
- View existing equipment, NFC assets, borrowing, maintenance and audit records.

The frontend uses the project's existing development authentication header (`X-Dev-User`). This is suitable only for the existing local development setup; it is not production authentication.

## Important work not yet included

This frontend update does not remove capture sessions from the scanner ingestion contract. The current backend SQL routine requires an active capture session, and the ESP32 firmware sends `capture_session_id`. Removing that requirement safely needs a coordinated database migration, backend scanner API changes, firmware changes, and tests. It must not be achieved by simply omitting the session ID in the frontend or firmware.

Scanner provisioning is also currently performed by `scripts/provision_equipment_scanner.py` using a trusted database administrator connection. The ordinary application database role does not have direct access to the protected scanner tables. A dashboard scanner-management API therefore needs dedicated, narrowly scoped database routines before it can safely replace that provisioning workflow.

## Setup

1. Extract this project update over a copy of the current project, or replace only the `frontend` directory after backing up the original.
2. Keep your existing local `.env` and `arduino/sketch_nov19a/scanner_config.local.h` files separately; they are intentionally excluded from this archive.
3. Start the backend and frontend using the project's existing instructions.
4. Connect the dashboard to the local FastAPI URL and development staff ID.

Do not use the development authentication mode on an exposed/public network. Rotate any credentials that were included in an earlier archive or shared in chat.
