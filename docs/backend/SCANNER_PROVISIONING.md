<<<<<<< HEAD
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
=======
# Secure scanner provisioning (Step 12C.2A)

This is an explicitly invoked operator tool, separate from FastAPI. It provisions
the scanner schema introduced at `c3a7e9b120df`, verified at current application
head `f6c1a8d420be`; it never runs
migrations, creates staff accounts, grants privileges, or changes inventory.
Only the already deployed `inventory_nfc_demo` database is supported.

## Commands

From the repository root, in a private interactive terminal:

```powershell
python scripts/provision_equipment_scanner.py register --database inventory_nfc_demo --server-address 127.0.0.1 --port 5432 --administrator postgres --schema public

python scripts/provision_equipment_scanner.py start-session --database inventory_nfc_demo --server-address 127.0.0.1 --port 5432 --administrator postgres --schema public --scanner-id <SCANNER_UUID> --staff-user-id <STAFF_UUID> --minutes 15

python scripts/provision_equipment_scanner.py renew-session --database inventory_nfc_demo --server-address 127.0.0.1 --port 5432 --administrator postgres --schema public --scanner-id <SCANNER_UUID> --staff-user-id <STAFF_UUID> --expected-session-id <CURRENT_SESSION_UUID> --minutes 15

python scripts/provision_equipment_scanner.py revoke --database inventory_nfc_demo --server-address 127.0.0.1 --port 5432 --administrator postgres --schema public --scanner-id <SCANNER_UUID>
```

Replace angle-bracket placeholders with UUIDs and `postgres` with the independent
trusted deployment superuser actually used for this installation. The operator
must already know the authorized staff UUID; this tool does not enumerate users.
Only existing active FACULTY and LAB_ASSISTANT users can own a session. STUDENT,
ADMIN, inactive and nonexistent identities are rejected.

All operations require typing the exact operation/target confirmation printed by
the tool, followed by a hidden administrator password prompt. No password, device
key, or capture key argument or environment fallback exists. The tool verifies
the database, session/current role, superuser status, server IP/port, schema and
search path, READ COMMITTED isolation, PostgreSQL 18.4+ within major 18, complete
application revision and existing ownership/privilege/history protections.
It accepts explicit loopback IPs only, never a hostname or remote address.

Add `--dry-run` to validate identity, deployment and operation state within a
read-only transaction. Dry runs still require confirmation/password but generate
no UUIDs or secrets and perform no persistent writes. They cannot reserve a future
binding; a subsequent real invocation rechecks everything under locks.

## Credentials and handoff

Registration produces a random UUID and independent 32-byte CSPRNG device secret
encoded as canonical, unpadded URL-safe Base64 (43 characters). Only its SHA-256
digest is stored. After commit the terminal displays exactly one credential:

```text
Authorization: Scanner <scanner_uuid>.<device_secret>
```

Securely provision that device credential onto the intended ESP32 using the
hardware team's trusted setup process. Firmware changes are outside this step;
existing Serial-only firmware does not automatically receive credentials or send
HTTP. Never place a real credential in a source file, command line, Git, screenshot,
ticket, terminal transcript, or shared log. Keep database administrator credentials
off the ESP32. Terminal redirection/pipes are refused, but the operator must also
disable terminal recording, PowerShell transcription and screen capture. Python
cannot guarantee erasure of secrets from process memory; restrict debugging/core
dumps and operator-host access.

Session creation/renewal displays a new session UUID, owner UUID, expiry, and one
`X-Scan-Session-Token` value after commit. Supply **only the session UUID**, along
with the persistent device credential, to the ESP32 via a trusted setup channel.
Deliver the capture secret and session UUID privately to the selected staff
member's authenticated dashboard session. Do not give the capture secret to the
device or other users. There is no automatic browser pairing or delivery API yet;
these handoffs are manual and must not be treated as an implemented UI feature.

The existing contracts are unchanged:

- ESP32: `POST /device-scans`, device Authorization header, JSON
  `{"scan_id":"<new UUID>","capture_session_id":"<session UUID>","sequence":1,"uid":"04A1B2C3"}`.
  Sequence numbers increase across sessions, renewals and device restarts. Persist
  the high-water mark on the device; after a rejected scan do not reuse its sequence
  for a different payload. Retry an uncertain request with the original payload.
- Staff: `POST /scan-sessions/<session UUID>/events`, normal staff bearer
  authentication plus `X-Scan-Session-Token`, JSON
  `{"after_sequence":0,"limit":25}`. Existing owner/role/secret checks still apply;
  the token alone cannot grant access and there is no global latest-scan endpoint.
- Scans resolve existing equipment only. Staff separately resolves the borrower
  and explicitly confirms checkout through existing APIs.

## Lifecycle and failure handling

Sessions last 1–15 minutes (default 15), measured using the database clock. Starting
over an unexpired binding is refused. Renew using the current session UUID; this
replaces the binding and capture secret, including when transferring ownership to
another authorized staff member. Old secrets and delayed old-session device
payloads immediately cease to authorize access. Update the device session UUID and
staff capture credential after renewal. Retained events are unchanged but old
session events cannot be read using the replacement session. Existing 120-second
TTL and bounded lazy cleanup remain in force.

Revocation is idempotent: it disables the scanner and clears all five capture
fields. No reactivation/key-recovery command is provided. Replacing a revoked or
lost device requires a new registration and secure provisioning. No operation
resets sequence/rate counters, deletes scan events, modifies borrowers, equipment
or checkout history, or changes runtime role grants.

Provisioning uses the existing transaction-scoped deployment advisory lock and a
scanner row lock; staff eligibility is locked during binding. Concurrent deployment
or provisioning fails safely; renewal additionally compares the expected current
session UUID so stale commands cannot overwrite a new binding. The global lock is
intentional for this low-volume operator workflow. Driver connection, statement and
lock timeouts are inherited from the deployment runner (10s, 120s, 10s).

No credential is printed on failure or before a commit acknowledgement. Errors are
generic and omit driver text/parameters. **Do not automatically retry**: a lost
commit acknowledgement can mean the write succeeded but the credential was never
displayed. Have the trusted administrator reconcile registry state, revoke an
unrecoverable scanner or renew an unrecoverable binding before continuing. There
is no plaintext secret recovery. Keep the terminal available until output is shown;
a terminal failure after commit has the same recovery requirement.

## Deployment boundary

PostgreSQL remains localhost-only. ESP32 devices communicate with FastAPI over
Wi-Fi/LAN and never with PostgreSQL. Restrict the API listening interface/firewall
to the intended network. Plain HTTP is only suitable for a trusted local-network
demonstration; production requires TLS, including correct device certificate
validation. Proxies and infrastructure must redact authorization/session headers
and avoid body/credential capture. This CLI makes no firewall, database-listener,
TLS or firmware configuration changes.

## Verification

Database-free tests: `backend/tests/test_scanner_provisioning.py`. They mock all
connections and cover validation, digests, roles, locks, dry runs, renewal,
revocation, rollback/commit errors and terminal credential output.
Run with the project's Python environment and an external timeout, for example:

```text
python -m pytest backend/tests/test_scanner_provisioning.py backend/tests/test_scanner_ingestion.py backend/tests/test_nfc_deployment_runner.py
```

The new PostgreSQL tests are
`infra/nfc_postgres/tests/test_scanner_provisioning.py`. They are discovered by the
existing disposable integration harness and exercise the real routine/privilege
contracts, renewal, revocation, competing transactions and preservation. Run them
only through `scripts/run_disposable_docker_tests.ps1` after its isolation checks,
with an external process timeout. Never run the integration file directly against
a host database.

The project owner reports final isolated verification: **312 passed, 0 failed,
0 skipped, exit code 0**, including scanner security and fresh/populated upgrades
through `f6c1a8d420be`. Cleanup succeeded; protected host databases were untouched.
No PostgreSQL verification was rerun during handover. See [handover](BACKEND_HANDOVER.md).
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
