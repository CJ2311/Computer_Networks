<<<<<<< HEAD
"""Scanner ingestion and management through protected PostgreSQL routines.

The API never reads or writes the scanner tables directly. Every call goes
through a SECURITY DEFINER routine that checks either the device credential
(ESP32) or the staff user's role (dashboard).
"""
import re
import secrets
from uuid import uuid4

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, select, text

from backend.app.auth.scanners import token_digest
from backend.app.schemas.scanners import (
    HeartbeatResponse, ScanLogPage, ScanReceipt, ScanSubmit, ScannerDetails, ScannerListResponse, ScannerResponse,
)
from backend.app.services.inventory_transactions import transaction
from backend.app.services.maintenance import _authorize

STAFF_ROLES = {"FACULTY", "LAB_ASSISTANT"}
# Revoking a scanner or replacing its secret is restricted to faculty.
SCANNER_ADMIN_ROLES = {"FACULTY"}

ERRORS = {
    "invalid_scanner": (401, "Invalid scanner credentials"),
    "invalid_input": (422, "Invalid scanner request"),
    "rate_limited": (429, "Scanner request limit exceeded"),
=======
"""Only protected PostgreSQL staging routines may write scanner state."""
import re

from fastapi import HTTPException
from sqlalchemy import func, select, text

from pydantic import ValidationError
from backend.app.schemas.scanners import ScanSubmit, ScanQuery, ScanReceipt, ScanPage
from backend.app.services.inventory_transactions import transaction
from backend.app.services.maintenance import _authorize


ERRORS = {
    "invalid_scanner": (401, "Invalid scanner credentials"),
    "invalid_input": (422, "Invalid scan request"),
    "rate_limited": (429, "Scanner request limit exceeded"),
    "capture_unavailable": (409, "Scanner has no active capture session"),
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    "scan_conflict": (409, "Scan identifier or sequence conflicts with prior scans"),
    "duplicate_uid": (409, "RFID UID was scanned too recently"),
    "unknown_uid": (404, "Registered equipment asset not found"),
    "ambiguous_uid": (409, "RFID UID matches multiple registered assets"),
<<<<<<< HEAD
    "forbidden": (403, "You do not have permission to perform this action"),
    "scanner_not_found": (404, "Scanner not found"),
    "scanner_revoked": (409, "Scanner has been revoked"),
    "duplicate_scanner": (409, "Scanner identifier or credential already exists"),
=======
    "capture_not_found": (404, "Scan capture session not found"),
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
}


def _call(db, routine, parameters, response_model):
    schema = db.scalar(select(func.current_schema()))
    if not isinstance(schema, str) or not re.fullmatch(r"[a-z_][a-z_0-9]*", schema) or schema.startswith("pg_"):
        raise HTTPException(503, "Scanner service is unavailable")
    q = db.get_bind().dialect.identifier_preparer.quote_schema(schema)
<<<<<<< HEAD
    arguments = ",".join(
        f"CAST(:{key} AS jsonb)" if key == "input" else ":" + key for key in parameters)
=======
    arguments = ",".join(":" + key for key in parameters)
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    result = db.scalar(text(f"SELECT {q}.{routine}({arguments})"), parameters)
    if not isinstance(result, dict):
        raise HTTPException(503, "Scanner service returned an invalid result")
    if result.get("status") == 200:
        try:
            return {"status": 200, "data": response_model.model_validate(result.get("data"))}
        except ValidationError:
            raise HTTPException(503, "Scanner service returned an invalid result") from None
    code = result.get("error")
    if not isinstance(code, str) or code not in ERRORS or result.get("status") != ERRORS[code][0]:
        raise HTTPException(503, "Scanner service returned an invalid result")
    # Return errors to the router AFTER the owned transaction commits rate/sequence
    # bookkeeping. Raising here would roll it back and permit unknown-tag flooding.
    return {"status": ERRORS[code][0], "error": code}


<<<<<<< HEAD
# ----------------------------------------------------------------- device
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
@transaction(uncertain_commit_detail="Scan outcome is uncertain; retry the same scan ID, sequence and UID")
def ingest_scan(db, data, credential):
    data = ScanSubmit.model_validate(data)
    return _call(db, "scanner_ingest", {"scanner": credential.scanner_id, "digest": credential.digest,
<<<<<<< HEAD
                 "scan": data.scan_id, "sequence": data.sequence, "uid": data.uid}, ScanReceipt)


@transaction
def heartbeat(db, credential):
    return _call(db, "scanner_heartbeat", {"scanner": credential.scanner_id, "digest": credential.digest},
                 HeartbeatResponse)


# ------------------------------------------------------------------ staff
def new_device_secret():
    """32 random bytes, URL-safe Base64 without padding (43 characters)."""
    secret = secrets.token_urlsafe(32)
    return secret, token_digest(secret)


def credential_bundle(scanner, secret):
    """One-time credential display. Never stored and never returned again."""
    return {
        "scanner": scanner,
        "device_secret": secret,
        "authorization_header": f"Scanner {scanner.id}.{secret}",
        "firmware_config": (f'static const char SCANNER_UUID[] = "{scanner.id}";\n'
                            f'static const char SCANNER_DEVICE_SECRET[] = "{secret}";'),
    }


@transaction
def list_scanners(db, actor):
    user = _authorize(db, actor, STAFF_ROLES)
    return _call(db, "scanner_list", {"staff": user.id}, ScannerListResponse)


@transaction(uncertain_commit_detail="Scanner registration outcome is uncertain; refresh the scanner list before retrying")
def register_scanner(db, data, actor, scanner_id=None, digest=None):
    data = ScannerDetails.model_validate(data)
    user = _authorize(db, actor, STAFF_ROLES)
    payload = {**data.model_dump(), "digest": digest}
    return _call(db, "scanner_admin", {"staff": user.id, "action": "register", "scanner": scanner_id or uuid4(),
                 "input": _json(payload)}, ScannerResponse)


@transaction
def update_scanner(db, scanner_id, data, actor):
    data = ScannerDetails.model_validate(data)
    user = _authorize(db, actor, STAFF_ROLES)
    return _call(db, "scanner_admin", {"staff": user.id, "action": "update", "scanner": scanner_id,
                 "input": _json(data.model_dump())}, ScannerResponse)


@transaction
def revoke_scanner(db, scanner_id, actor):
    user = _authorize(db, actor, SCANNER_ADMIN_ROLES)
    return _call(db, "scanner_admin", {"staff": user.id, "action": "revoke", "scanner": scanner_id,
                 "input": "{}"}, ScannerResponse)


@transaction(uncertain_commit_detail="Secret rotation outcome is uncertain; rotate again to obtain a usable secret")
def rotate_scanner_secret(db, scanner_id, actor, digest):
    user = _authorize(db, actor, SCANNER_ADMIN_ROLES)
    return _call(db, "scanner_admin", {"staff": user.id, "action": "rotate", "scanner": scanner_id,
                 "input": _json({"digest": digest})}, ScannerResponse)


@transaction
def read_scans(db, actor, scanner_id=None, after=None, before=None, limit=25):
    user = _authorize(db, actor, STAFF_ROLES)
    return _call(db, "scanner_read_events", {"staff": user.id, "scanner": scanner_id, "after": after,
                 "before": before, "limit": limit}, ScanLogPage)


def _json(value):
    import json
    return json.dumps(value)
=======
                 "session": data.capture_session_id, "scan": data.scan_id, "sequence": data.sequence, "uid": data.uid}, ScanReceipt)


@transaction
def read_scans(db, session_id, data, actor, session_digest):
    data = ScanQuery.model_validate(data)
    user = _authorize(db, actor, {"FACULTY", "LAB_ASSISTANT"})
    return _call(db, "scanner_read_events", {"staff": user.id, "session": session_id,
                 "digest": session_digest, "after": data.after_sequence, "limit": data.limit}, ScanPage)
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
