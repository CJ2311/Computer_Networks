# Scanner provisioning and authentication

Current application head: `a1f3c5e7b902` (persistent scanner authentication).

Scanners are registered and managed **from the dashboard** (Scanners page). The
former interactive CLI (`scripts/provision_equipment_scanner.py`) and expiring staff
capture sessions were removed in `a1f3c5e7b902`. See
[deployment](DEPLOYMENT.md) for applying the migration and
[hardware integration](../hardware/ESP32_FASTAPI_INTEGRATION.md) for the ESP32 side.

## Model

| | Scanner (ESP32) | Staff (dashboard) |
|---|---|---|
| Credential | `Authorization: Scanner <scanner-uuid>.<device-secret>` | `X-Dev-User` (local development) or bearer token |
| Lifetime | Persistent until rotated or revoked | Per configured auth mode |
| May call | `POST /device-heartbeat`, `POST /device-scans` | Every staff endpoint, never device endpoints |

The two credential types are completely separate. A device secret is rejected by
staff endpoints, and staff headers are rejected by device endpoints. No staff
session is needed for a scanner to work, and nothing needs renewing.

The device secret is 32 random bytes encoded as 43 characters of unpadded URL-safe
Base64. Only its SHA-256 digest is stored in PostgreSQL. The plaintext is returned
**once** in the HTTP response to registration or rotation (`Cache-Control: no-store`),
shown once in the dashboard dialog, and never stored by the API or the browser.

## Roles

| Action | FACULTY | LAB_ASSISTANT |
|---|---|---|
| View scanners, status and scan log | yes | yes |
| Register scanner, edit name/location/notes | yes | yes |
| Revoke scanner | yes | no |
| Replace (rotate) secret | yes | no |

Roles are checked twice: by the API, and again inside the database routine
against the persisted, active user record.

## Dashboard workflow

1. **Scanners → Register a new ESP32 scanner.** Enter a name and location.
2. Copy the two lines shown (`SCANNER_UUID`, `SCANNER_DEVICE_SECRET`) into the
   ESP32's private `scanner_config.local.h`. Close the dialog; the secret cannot be
   shown again.
3. Upload the firmware. Within seconds the scanner shows **Online** and
   **Authenticated**.

**Lost secret:** a faculty member uses **Replace secret**; the old secret stops
working immediately. Update the device with the new lines.
**Lost/retired device:** **Revoke**. Revocation is permanent; scan history is kept.
To reuse the hardware, register it as a new scanner.

## Status shown in the dashboard

- **Connection**: *Online* if the scanner authenticated in the last 60 seconds
  (firmware heartbeat every 15 s), *Offline*, *Never connected* or *Revoked*.
- **Authentication**: *Authenticated*, *Waiting for first login*, or the most recent
  error when it is newer than the last success: *Authentication failed*
  (wrong/old secret), *Rate limited*, *Revoked*.
- **Last communication / last scan / sequence**: from the database.

## Device protocol

```
GET  /health/ready        -> 200 {"status":"ready","database":"ok","scanner_service":"ok"}  (else 503)
POST /device-heartbeat    -> 200 {"status":"ready","scanner_id","name","last_sequence","server_time"}
POST /device-scans  {"scan_id":"<new UUID>","sequence":<n>,"uid":"04A1B2C3"}
                          -> 200 {"scan_id","sequence","uid","asset_id","received_at","duplicate"}
```

Errors: 401 invalid/revoked credential · 404 tag not registered · 409 sequence/scan
conflict, same tag within 3 s, or tag linked to several assets · 422 invalid input ·
429 rate limited (60 requests/minute per scanner, scans and heartbeats combined;
`Retry-After: 60`).

Sequence rules (enforced in the database under a row lock):

- A sequence number is consumed the first time it is seen and never accepted again.
  Older or reused numbers return 409.
- Retrying with the **same** `scan_id`, sequence and UID returns the original
  outcome (`duplicate: true` for accepted scans). Changing any of them returns 409.
- The device saves its high-water mark in flash before sending. The heartbeat
  returns the server's `last_sequence`; the device only ever moves its counter
  forward to it (for example after a flash erase).
- A scan of the same tag within 3 seconds is answered 409 and not logged, so a
  tag held on the reader produces one record.

Every accepted scan and every unknown/ambiguous tag is stored in
`scanner_scan_log` (persistent). Scans only identify equipment; they never issue
or return a loan by themselves.

## Database objects

`equipment_scanners` and `scanner_scan_log` are owned by the protected NOLOGIN role
`inventory_metadata_audit_owner`. `inventory_app` has **no** table privileges; it can
only execute five SECURITY DEFINER routines: `scanner_ingest`, `scanner_heartbeat`,
`scanner_admin`, `scanner_list`, `scanner_read_events`. The deployment verifier
(`backend/alembic/scanner_safety.py`) checks ownership, ACLs, columns, constraints,
the scan-log index and the exact routine bodies.

## Verification

Database-free tests: `backend/tests/test_scanner_ingestion.py` and
`backend/tests/test_esp32_firmware_contract.py`.
PostgreSQL tests (disposable harness only): `infra/nfc_postgres/tests/test_scanner_ingestion.py`
covering privileges, idempotency, concurrent sequences, rate limits, rotation,
revocation, role enforcement inside routines, tamper detection and a populated
upgrade from `d7e2f9a410bc` that preserves scanner identities.
