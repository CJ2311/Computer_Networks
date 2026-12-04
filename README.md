<<<<<<< HEAD
# Computer_Networks — IoT Laboratory Inventory

ESP32 + RC522 NFC scanners, FastAPI backend, PostgreSQL, and a browser dashboard
for laboratory staff.

**Start here: [SYSTEM_UPDATE_NOTES.md](SYSTEM_UPDATE_NOTES.md)** – installation,
migration, startup commands (Windows PowerShell), firmware upload, configuration,
test results and limitations.

- Dashboard: `http://127.0.0.1:8000/dashboard/` (served by the backend)
- API reference: `http://127.0.0.1:8000/docs` and [docs/backend/API.md](docs/backend/API.md)
- Scanner setup: [docs/backend/SCANNER_PROVISIONING.md](docs/backend/SCANNER_PROVISIONING.md)
- ESP32 firmware: [docs/hardware/ESP32_FASTAPI_INTEGRATION.md](docs/hardware/ESP32_FASTAPI_INTEGRATION.md)
- Backend architecture and safety: [docs/backend/BACKEND_HANDOVER.md](docs/backend/BACKEND_HANDOVER.md),
  [deployment](docs/backend/DEPLOYMENT.md)

Current application migration head: `a1f3c5e7b902` (persistent scanner authentication).
Earlier owner-supplied isolated PostgreSQL verification (at head `f6c1a8d420be`):
312 passed, 0 failed. Protected host databases must never be used for destructive tests;
integration runs use the reviewed disposable harness.
=======
# Computer_Networks

Laboratory inventory backend built with FastAPI and PostgreSQL. Start with the
[backend handover guide](docs/backend/BACKEND_HANDOVER.md) for setup, architecture,
configuration, workflows and safety boundaries. See the [API contract](docs/backend/API.md)
and [deployment guide](docs/backend/DEPLOYMENT.md).

Current application migration head: `f6c1a8d420be`. Final isolated PostgreSQL
verification supplied by the project owner: **312 passed, 0 failed, 0 skipped,
exit code 0**; fresh/populated upgrades and cleanup succeeded. Protected host
databases were untouched. Integration runs require separate authorization and the
reviewed disposable harness; do not run recursive pytest against host databases.
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
