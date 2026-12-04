"""Database-free source/protocol contracts, not ESP32 compilation or hardware tests."""
import base64
import json
from pathlib import Path
import re
from uuid import UUID

import pytest
from pydantic import ValidationError

from backend.app.auth.scanners import token_digest
from backend.app.schemas.scanners import ScanSubmit, ScanReceipt

ROOT = Path(__file__).resolve().parents[2]
SKETCH = ROOT / "arduino/sketch_nov19a/sketch_nov19a.ino"
SOURCE = SKETCH.read_text(encoding="utf-8-sig")
ID = "4b587bc0-978c-4c87-b9b2-d0ffda13e32d"
<<<<<<< HEAD
ASSET = "dc57d770-d39c-416a-a471-0c62b8958e44"
=======
SESSION = "dc57d770-d39c-416a-a471-0c62b8958e44"
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def function(name, next_name):
    return SOURCE.split(name, 1)[1].split(next_name, 1)[0]


def test_hardware_pins_preserved():
<<<<<<< HEAD
    # RST moved to GPIO 0 to match the confirmed RC522 wiring.
    expected = {"SS_PIN": 5, "RST_PIN": 0, "SCK_PIN": 18, "MISO_PIN": 19, "MOSI_PIN": 23,
=======
    expected = {"SS_PIN": 5, "RST_PIN": 4, "SCK_PIN": 18, "MISO_PIN": 19, "MOSI_PIN": 23,
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
                "GREEN_LED": 25, "RED_LED": 26, "BUZZER": 27}
    actual = {name: int(value) for name, value in re.findall(r"#define (\w+) (\d+)", SOURCE)}
    assert expected.items() <= actual.items()
    assert "Wire.begin(21, 22)" in SOURCE


@pytest.mark.parametrize("uid", ["04A1B2C3", "04A1B2C3D4E5F6", "04A1B2C3D4E5F6070809"])
@pytest.mark.parametrize("sequence", [1, 2**53 + 1, 2**63 - 1])
def test_firmware_json_fields_and_integer_range_match_backend(uid, sequence):
    fields = set(re.findall(r'request\["(\w+)"\] =', SOURCE))
<<<<<<< HEAD
    payload = {"scan_id": ID, "sequence": sequence, "uid": uid}
=======
    payload = {"scan_id": ID, "capture_session_id": SESSION, "sequence": sequence, "uid": uid}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    assert fields == set(payload) == set(ScanSubmit.model_fields)
    submitted = ScanSubmit.model_validate_json(json.dumps(payload))
    assert submitted.sequence == sequence and submitted.uid == uid
    assert '0x7fffffffffffffffULL' in SOURCE
    assert 'request["sequence"] = pending.sequence' in SOURCE


@pytest.mark.parametrize("sequence", [0, 2**63, "1", 1.5])
def test_backend_rejects_invalid_sequence_contract(sequence):
    with pytest.raises(ValidationError):
<<<<<<< HEAD
        ScanSubmit(scan_id=ID, sequence=sequence, uid="04A1B2C3")
=======
        ScanSubmit(scan_id=ID, capture_session_id=SESSION, sequence=sequence, uid="04A1B2C3")
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def test_canonical_device_secret_tail_matches_backend():
    permitted = set("AEIMQUYcgkosw048")
    tails = set()
    for byte in range(256):
        secret = base64.urlsafe_b64encode(bytes(31) + bytes([byte])).rstrip(b"=").decode()
        tails.add(secret[-1])
        assert len(token_digest(secret)) == 64
    assert tails == permitted and 'strchr("AEIMQUYcgkosw048", s[42])' in SOURCE


@pytest.mark.parametrize("duplicate", [False, True])
def test_backend_receipt_contract_supports_initial_and_idempotent_success(duplicate):
<<<<<<< HEAD
    receipt = ScanReceipt(scan_id=UUID(ID), sequence=1, uid="04A1B2C3", asset_id=UUID(ASSET),
                          received_at="2026-11-20T12:00:00Z", duplicate=duplicate)
=======
    receipt = ScanReceipt(scan_id=UUID(ID), sequence=1, uid="04A1B2C3", asset_id=UUID(SESSION),
                          received_at="2026-11-20T12:00:00Z", expires_at="2026-11-20T12:02:00Z", duplicate=duplicate)
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    validated_fields = set(re.findall(r'receipt\["(\w+)"\]', SOURCE))
    assert validated_fields <= set(ScanReceipt.model_fields)
    assert receipt.duplicate is duplicate
    assert {"scan_id", "sequence", "uid", "asset_id", "duplicate"} <= validated_fields


def test_sequence_is_reserved_durably_before_pending_event_and_no_runtime_reset():
<<<<<<< HEAD
    reserve = function("bool reserveSequence(", "bool syncHighWater(")
    assert reserve.index("persistHighWater(next)") < reserve.index("reserved = next")
    persist = function("bool persistHighWater(", "bool reserveSequence(")
    assert persist.index("putULong64") < persist.index("getULong64") < persist.index("highWater = value")
=======
    reserve = function("bool reserveSequence(", "class BoundedResponse")
    assert reserve.index("putULong64") < reserve.index("reserved = next")
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    loop = SOURCE.split("void loop()", 1)[1]
    assert loop.index("reserveSequence(pending.sequence)") < loop.index("pending.active = true")
    assert "sequenceStore.clear(" not in SOURCE and "sequenceStore.remove(" not in SOURCE
    assert "highWater >= MAX_SEQUENCE" in reserve
<<<<<<< HEAD
    # The server high-water mark may only move the counter forward.
    sync = function("bool syncHighWater(", "// ----")
    assert "if (serverValue <= highWater) return true;" in sync
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def test_retry_sends_frozen_body_and_never_generates_new_event_identity():
    submit = function("void submitPending()", "void maintainWifi()")
<<<<<<< HEAD
    assert 'backendRequest("POST", "/device-scans", pending.body, true' in submit
    assert "newScanUuid()" not in submit and "reserveSequence(" not in submit
    assert "MAX_ATTEMPTS = 3" in SOURCE and "MAX_PENDING_MS = 90000" in SOURCE
    http = function("int backendRequest(", "// ----")
    assert 'http.collectHeaders(headers, 1)' in http and '"Retry-After"' in http
    assert "HTTPC_DISABLE_FOLLOW_REDIRECTS" in http
    assert "setConnectTimeout(HTTP_CONNECT_MS)" in http and "setTimeout(HTTP_READ_MS)" in http
=======
    assert "http.POST(pending.body)" in submit
    assert "newScanUuid()" not in submit and "reserveSequence(" not in submit
    assert "MAX_ATTEMPTS = 3" in SOURCE and "MAX_PENDING_MS = 90000" in SOURCE
    assert 'http.collectHeaders(headers, 1)' in submit and '"Retry-After"' in submit
    assert "HTTPC_DISABLE_FOLLOW_REDIRECTS" in submit
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def test_only_validated_200_response_calls_success_signal():
    submit = function("void submitPending()", "void maintainWifi()")
<<<<<<< HEAD
    success = submit.split("if (status == 200)", 1)[1].split("const char *detail", 1)[0]
    assert "acceptedReceipt(" in success and "transientFailure(retryAfter); return;" in success
=======
    success = submit.split("if (status == 200)", 1)[1].split("bool expiredSession", 1)[0]
    assert "acceptedReceipt(" in success and "if (!valid)" in success
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    assert SOURCE.count("successSignal();") == 1
    assert "successSignal();" in success


def test_local_config_is_ignored_and_example_is_opt_in_only():
    ignore = (ROOT / ".gitignore").read_text()
    example = (SKETCH.parent / "scanner_config.example.h").read_text()
    assert "/arduino/sketch_nov19a/scanner_config.local.h" in ignore
<<<<<<< HEAD
    assert "CAPTURE_SESSION_UUID" not in example and "CAPTURE_SESSION_UUID" not in SOURCE
    for name in ("WIFI_SSID", "WIFI_PASSWORD", "SCANNER_UUID", "SCANNER_DEVICE_SECRET"):
=======
    for name in ("WIFI_SSID", "WIFI_PASSWORD", "SCANNER_UUID", "SCANNER_DEVICE_SECRET", "CAPTURE_SESSION_UUID"):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
        assert re.search(rf'{name}\[\] = "REPLACE_[A-Z_]+"', example)
    assert "ALLOW_TRUSTED_LAN_HTTP = false" in example
    assert "https://" not in example


def test_serial_calls_do_not_emit_runtime_credentials_or_payloads():
    statements = re.findall(r"Serial\.(?:print|println)\((.*?)\);", SOURCE)
<<<<<<< HEAD
    assert set(statements) == {"line1", '"RC522 version: 0x"', "version, HEX", '"Wi-Fi connected"',
                               '"ESP32 IP Address: "', "WiFi.localIP()"}
    assert not any(value in " ".join(statements) for value in ("SECRET", "PASSWORD", "pending", "response"))


# ------------------------------------------------- backend-gated scanning (a1f3c5e7b902)
def test_cards_are_read_only_when_backend_is_verified():
    loop = function("void loop()", "\n}\n")
    gate = loop.index("if (!scanningEnabled || !wifiUp")
    assert gate < loop.index("rfid.PICC_IsNewCardPresent()")
    assert "bool scanningEnabled = false;" in SOURCE
    check = function("void checkBackend()", "// ----")
    # Readiness (API + database + scanner service) BEFORE the credential check, and
    # scanning is enabled only at the end of a fully successful check.
    assert check.index('"/health/ready"') < check.index('"/device-heartbeat"') < check.index("enableScanning();")
    assert 'strcmp(readyDoc["status"] | "", "ready")' in check
    assert "strcasecmp(beatDoc[\"scanner_id\"]" in check


def test_failures_disable_scanning_immediately_and_back_off():
    lost = function("void backendLost()", "void authenticationFailed()")
    assert 'disableScanning("Backend unavailable")' in lost and "RECHECK_MAX_MS" in lost
    assert "recheckDelay * 2" in lost
    submit = function("void submitPending()", "void maintainWifi()")
    assert "backendLost(); transientFailure(retryAfter);" in submit
    wifi = function("void maintainWifi()", "String getUID()")
    assert 'disableScanning("Wi-Fi lost")' in wifi
    assert "HEARTBEAT_MS = 15000" in SOURCE and "RECHECK_MAX_MS = 30000" in SOURCE


def test_required_serial_status_messages_present():
    for message in ("Connecting to Wi-Fi", "Checking backend", "Backend connected", "Scanner authenticated",
                    "Scanning enabled", "Backend disconnected", "Scanning disabled", "Reconnecting"):
        assert f'"{message}"' in SOURCE, message


def test_heartbeat_contract_matches_backend():
    from backend.app.schemas.scanners import HeartbeatResponse
    fields = set(re.findall(r'beatDoc\["(\w+)"\]', SOURCE))
    assert fields <= set(HeartbeatResponse.model_fields) and {"status", "scanner_id", "last_sequence"} <= fields
=======
    assert set(statements) == {"line1", '"RC522 version: 0x"', "version, HEX"}
    assert not any(value in " ".join(statements) for value in ("SECRET", "PASSWORD", "pending", "response"))
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
