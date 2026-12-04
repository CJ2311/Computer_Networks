<<<<<<< HEAD
"""Database-free scanner authentication, management contracts and migration checks (a1f3c5e7b902)."""
import base64
from contextlib import nullcontext
from datetime import datetime, timezone
=======
"""Database-free scanner authentication, staging contracts and migration checks."""
import base64
from contextlib import nullcontext
from datetime import datetime, timedelta, timezone
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from importlib import import_module
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

from fastapi import HTTPException
from pydantic import ValidationError
import pytest
<<<<<<< HEAD
from sqlalchemy import Identity
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session
from starlette.requests import Request
from starlette.responses import JSONResponse

from backend.app.auth.scanners import require_scanner, token_digest, ScannerCredential
from backend.app.auth.dependencies import get_current_user
from backend.app.database import get_db, get_inventory_write_db
from backend.app.main import app
from backend.app.models.user import User
from backend.app.request_limits import RequestSizeLimitMiddleware
<<<<<<< HEAD
from backend.app.schemas.scanners import ScanSubmit
=======
from backend.app.schemas.scanners import ScanSubmit, ScanQuery
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from backend.app.services import scanners
from backend.app.routers import scanners as routes
from backend.tests.inventory_session_stub import configure_session
from backend.tests.test_request_limits import request

KEY = base64.urlsafe_b64encode(b"k" * 32).rstrip(b"=").decode()
<<<<<<< HEAD
migration = import_module("backend.alembic.application_versions.a1f3c5e7b902_persistent_scanner_auth")
NOW = datetime.now(timezone.utc).isoformat()


def payload(**changes):
    return {"scan_id": str(uuid4()), "sequence": 1, "uid": "04a1b2c3", **changes}
=======
CAPTURE_KEY = base64.urlsafe_b64encode(b"s" * 32).rstrip(b"=").decode()
migration = import_module("backend.alembic.application_versions.c3a7e9b120df_scanner_ingestion")


def payload(**changes):
    return {"scan_id": str(uuid4()), "capture_session_id": str(uuid4()), "sequence": 1, "uid": "04a1b2c3", **changes}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def credential_headers(scanner_id=None):
    return [(b"authorization", f"Scanner {scanner_id or uuid4()}.{KEY}".encode())]


<<<<<<< HEAD
def call(path, body=b"", method="POST", headers=()):
    """(status, parsed body, headers with str keys) using the shared ASGI helper."""
    status, parsed, raw_headers, _ = request(app, [body], path=path, method=method, headers=headers)
    return status, parsed, {k.decode().lower(): v.decode() for k, v in raw_headers.items()}


def scanner_row(**changes):
    return {"id": str(uuid4()), "name": "Desk", "location": None, "notes": None, "enabled": True, "created_at": NOW,
            "created_by": None, "revoked_at": None, "revoked_by": None, "last_seen_at": None, "last_scan_at": None,
            "last_sequence": 0, "last_error": None, "last_error_at": None, "online": False, **changes}


# ------------------------------------------------------------------ payloads
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
@pytest.mark.parametrize("uid", ["04a1b2c3", "04112233445566", "00112233445566778899", " 04a1b2c3 "])
def test_uid_normalization_preserves_leading_zeroes(uid):
    assert ScanSubmit.model_validate(payload(uid=uid)).uid == uid.strip().upper()


@pytest.mark.parametrize("changes", [
    {"uid": "04:A1:B2:C3"}, {"uid": "04-A1-B2-C3"}, {"uid": "0x04A1B2C3"}, {"uid": "GG112233"},
    {"uid": "123456"}, {"uid": "A" * 21}, {"uid": "04A1\nB2C3"}, {"sequence": True}, {"sequence": 0},
<<<<<<< HEAD
    {"sequence": 2**63}, {"sequence": "1"}, {"scan_id": "bad"},
    # The old capture-session field is no longer accepted.
    {"capture_session_id": str(uuid4())},
=======
    {"sequence": 2**63}, {"sequence": "1"}, {"scan_id": "bad"}, {"capture_session_id": "bad"},
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    {"student_id": str(uuid4())}, {"role": "FACULTY"}, {"staff_user_id": str(uuid4())}, {"timestamp": "2099-01-01"},
])
def test_invalid_or_privilege_bearing_payloads_rejected(changes):
    with pytest.raises(ValidationError):
        ScanSubmit.model_validate(payload(**changes))


<<<<<<< HEAD
# ------------------------------------------------------------ authentication
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
@pytest.mark.parametrize("value", ["DEV-FACULTY", "DEV-LAB_ASSISTANT", "DEV-STUDENT", "DEV-ADMIN", "Bearer " + KEY,
                                   "Scanner bad." + KEY, "Scanner " + str(uuid4()) + ".short"])
def test_human_credentials_cannot_authenticate_scanner(value):
    with pytest.raises(HTTPException) as error:
        require_scanner(Request({"type": "http", "headers": [(b"authorization", value.encode())]}))
    assert error.value.status_code == 401 and KEY not in error.value.detail


def test_scanner_credential_is_distinct_and_repr_hides_digest():
    scanner_id = uuid4()
    cred = require_scanner(Request({"type": "http", "headers": credential_headers(scanner_id) + [
        (b"x-forwarded-for", b"DEV-FACULTY"), (b"forwarded", b"for=DEV-ADMIN")]}))
    assert cred.scanner_id == scanner_id and cred.digest == token_digest(KEY)
    assert KEY not in repr(cred) and cred.digest not in repr(cred)
    for headers in (credential_headers(scanner_id) * 2, credential_headers(scanner_id) + [(b"x-dev-user", b"DEV-FACULTY")]):
        with pytest.raises(HTTPException) as error:
            require_scanner(Request({"type": "http", "headers": headers}))
        assert error.value.status_code == 401
    with pytest.raises(HTTPException):
        token_digest("A" * 42 + "B")  # Noncanonical Base64 padding bits.


@pytest.fixture
def case(monkeypatch):
    db = Mock(spec=Session)
    db.info = {}
    db.new, db.dirty, db.deleted = set(), set(), set()
    db.in_nested_transaction.return_value = False
    db.no_autoflush = nullcontext()
    configure_session(db, monkeypatch)
    db.get_bind.return_value.dialect = postgresql.dialect()
    actor = User(id=uuid4(), role="FACULTY", is_active=True)
    db.get.return_value = actor
<<<<<<< HEAD
    data = ScanSubmit.model_validate(payload())
    receipt = {"scan_id": str(data.scan_id), "sequence": data.sequence, "uid": data.uid, "asset_id": str(uuid4()),
               "received_at": NOW, "duplicate": False}
=======
    received = datetime.now(timezone.utc)
    data = ScanSubmit.model_validate(payload())
    receipt = {"scan_id": str(data.scan_id), "sequence": data.sequence, "uid": data.uid, "asset_id": str(uuid4()),
               "received_at": received.isoformat(), "expires_at": (received + timedelta(seconds=120)).isoformat(), "duplicate": False}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    return SimpleNamespace(db=db, actor=actor, data=data, receipt=receipt,
                           credential=ScannerCredential(uuid4(), token_digest(KEY)))


<<<<<<< HEAD
# ----------------------------------------------------------------- ingestion
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
def test_ingestion_uses_only_protected_routine_and_hashed_credentials(case):
    case.db.scalar.side_effect = ["public", {"status": 200, "data": case.receipt}]
    outcome = scanners.ingest_scan(case.db, case.data, case.credential)
    assert str(outcome["data"].asset_id) == case.receipt["asset_id"]
    sql, values = case.db.scalar.call_args.args
    assert "public.scanner_ingest" in str(sql)
<<<<<<< HEAD
    assert set(values) == {"scanner", "digest", "scan", "sequence", "uid"}  # no session, no staff
    assert values["uid"] == "04A1B2C3" and values["digest"] == token_digest(KEY) and KEY not in repr(values)
    case.db.get.assert_not_called()  # Device route does not resolve a staff/student identity.
=======
    assert values["uid"] == "04A1B2C3" and values["session"] == case.data.capture_session_id
    assert values["digest"] == token_digest(KEY) and KEY not in repr(values)
    case.db.get.assert_not_called()  # Device route does not resolve a faculty/student identity.
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    case.db.add.assert_not_called()
    case.db.flush.assert_not_called()
    case.db.commit.assert_called_once()


<<<<<<< HEAD
def test_heartbeat_uses_protected_routine(case):
    case.db.scalar.side_effect = ["public", {"status": 200, "data": {"scanner_id": str(case.credential.scanner_id),
                                  "name": "Desk", "last_sequence": 7, "server_time": NOW}}]
    outcome = scanners.heartbeat(case.db, case.credential)
    assert outcome["data"].status == "ready" and outcome["data"].last_sequence == 7
    sql, values = case.db.scalar.call_args.args
    assert "public.scanner_heartbeat" in str(sql) and values == {"scanner": case.credential.scanner_id,
                                                                  "digest": token_digest(KEY)}


@pytest.mark.parametrize("code", ["unknown_uid", "ambiguous_uid", "rate_limited", "scan_conflict", "duplicate_uid", "invalid_scanner"])
=======
@pytest.mark.parametrize("code", ["unknown_uid", "ambiguous_uid", "rate_limited", "scan_conflict", "capture_unavailable"])
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
def test_error_bookkeeping_commits_before_http_error(case, code):
    status, _ = scanners.ERRORS[code]
    case.db.scalar.side_effect = ["public", {"status": status, "error": code}]
    outcome = scanners.ingest_scan(case.db, case.data, case.credential)
    case.db.commit.assert_called_once()
    case.db.rollback.assert_not_called()
    with pytest.raises(HTTPException) as error:
        routes._response(outcome)
    assert error.value.status_code == status
    if status == 429:
        assert error.value.headers == {"Retry-After": "60"}


<<<<<<< HEAD
@pytest.mark.parametrize("result", [None, {"status": 200, "data": {}}, {"status": 404, "error": []},
                                    {"status": 409, "error": "capture_unavailable"}])
def test_unexpected_database_results_fail_closed_without_raw_diagnostics(case, result):
    case.db.scalar.side_effect = ["public", result]
    with pytest.raises(HTTPException) as error:
        scanners.ingest_scan(case.db, case.data, case.credential)
    assert error.value.status_code == 503
    case.db.rollback.assert_called_once()


# ---------------------------------------------------------------- management
@pytest.mark.parametrize("role", ["STUDENT", "ADMIN"])
def test_staff_services_recheck_persisted_role(case, role):
    case.db.get.return_value = User(id=case.actor.id, role=role, is_active=True)
    for call in (lambda: scanners.read_scans(case.db, case.actor), lambda: scanners.list_scanners(case.db, case.actor)):
        with pytest.raises(HTTPException) as error:
            call()
        assert error.value.status_code == 403
    case.db.scalar.assert_not_called()


def test_lab_assistant_cannot_revoke_or_rotate(case):
    case.db.get.return_value = User(id=case.actor.id, role="LAB_ASSISTANT", is_active=True)
    for call in (lambda: scanners.revoke_scanner(case.db, uuid4(), case.actor),
                 lambda: scanners.rotate_scanner_secret(case.db, uuid4(), case.actor, "a" * 64)):
        with pytest.raises(HTTPException) as error:
            call()
        assert error.value.status_code == 403
    case.db.scalar.assert_not_called()


def test_registration_sends_only_digest_to_database(case):
    secret, digest = scanners.new_device_secret()
    assert len(secret) == 43 and digest == token_digest(secret)
    case.db.scalar.side_effect = ["public", {"status": 200, "data": scanner_row()}]
    scanners.register_scanner(case.db, {"name": " Desk ", "location": ""}, case.actor, uuid4(), digest)
    sql, values = case.db.scalar.call_args.args
    assert "public.scanner_admin" in str(sql) and values["action"] == "register"
    sent = json.loads(values["input"])
    assert sent == {"name": "Desk", "location": None, "notes": None, "digest": digest}
    assert secret not in repr(values)


def test_registration_route_returns_secret_once_with_no_store(monkeypatch):
    actor = User(id=uuid4(), role="LAB_ASSISTANT", is_active=True)
    row = scanner_row()
    service = Mock(return_value={"status": 200, "data": scanners.ScannerResponse.model_validate(row)})
    monkeypatch.setattr(routes, "register_scanner", service)
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_current_user: lambda: actor,
                        get_inventory_write_db: lambda: Mock()})
    status, data, headers = call("/scanners", json.dumps({"name": "Desk"}).encode())
    assert status == 201 and headers.get("cache-control") == "no-store"
    digest = service.call_args.args[-1]
    assert token_digest(data["device_secret"]) == digest
    assert data["authorization_header"] == f"Scanner {row['id']}.{data['device_secret']}"
    assert "secret_sha256" not in data["scanner"] and digest not in json.dumps(data)


@pytest.mark.parametrize("role,expected", [("FACULTY", 200), ("LAB_ASSISTANT", 200), ("ADMIN", 403), ("STUDENT", 403)])
def test_scan_feed_is_staff_only(monkeypatch, role, expected):
    actor = User(id=uuid4(), role=role, is_active=True)
    service = Mock(return_value={"status": 200, "data": scanners.ScanLogPage(items=[], has_more=False, limit=25)})
    monkeypatch.setattr(routes, "read_scans", service)
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_current_user: lambda: actor,
                        get_inventory_write_db: lambda: Mock(), get_db: lambda: Mock()})
    assert call("/scans", method="GET")[0] == expected
    if expected != 200:
        service.assert_not_called()


# ------------------------------------------------------------ HTTP boundary
=======
@pytest.mark.parametrize("role", ["STUDENT", "ADMIN"])
def test_staff_read_service_rechecks_persisted_role(case, role):
    case.db.get.return_value = User(id=case.actor.id, role=role, is_active=True)
    with pytest.raises(HTTPException) as error:
        scanners.read_scans(case.db, uuid4(), ScanQuery(), case.actor, token_digest(CAPTURE_KEY))
    assert error.value.status_code == 403
    case.db.scalar.assert_not_called()
    case.db.rollback.assert_called_once()


>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
@pytest.mark.parametrize("headers", [[], [(b"transfer-encoding", b"chunked")], [(b"content-length", b"1")]])
@pytest.mark.parametrize("path", ["/device-scans", "/device-scans/"])
def test_scanner_size_limit_precedes_any_authentication_or_sql(monkeypatch, headers, path):
    service = Mock()
    monkeypatch.setattr(routes, "ingest_scan", service)
    assert request(app, [b"x" * 1024, b"y" * 1025], path=path, headers=headers)[0] == 413
    service.assert_not_called()


def test_scanner_limit_counts_exact_bytes_and_handles_proxy_root_path():
    async def echo(scope, receive, send):
        await JSONResponse({"ok": True})(scope, receive, send)
    inner = AsyncMock(side_effect=echo)
    target = RequestSizeLimitMiddleware(inner, 4096, path_limits={"/device-scans": 2048})
    assert request(target, [b"x" * 2048], path="/device-scans")[0] == 200
    async def rooted(scope, receive, send):
        await target({**scope, "path": "/api/device-scans", "root_path": "/api"}, receive, send)
    assert request(rooted, [b"x" * 2049])[0] == 413


<<<<<<< HEAD
=======
@pytest.mark.parametrize("role,expected", [("FACULTY", 200), ("LAB_ASSISTANT", 200), ("ADMIN", 403), ("STUDENT", 403)])
def test_scoped_staff_read_contract(monkeypatch, role, expected):
    actor = User(id=uuid4(), role=role, is_active=True)
    service = Mock(return_value={"status": 200, "data": {"items": [], "after_sequence": 0, "limit": 25, "has_more": False}})
    monkeypatch.setattr(routes, "read_scans", service)
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_current_user: lambda: actor,
                        get_inventory_write_db: lambda: Mock()})
    assert request(app, [b"{}"], path=f"/scan-sessions/{uuid4()}/events",
                   headers=[(b"x-scan-session-token", CAPTURE_KEY.encode())])[0] == expected
    if expected == 200:
        assert service.call_args.args[-1] == token_digest(CAPTURE_KEY)
    else:
        service.assert_not_called()


>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
def test_invalid_json_and_uid_never_reach_ingestion(monkeypatch):
    service = Mock()
    monkeypatch.setattr(routes, "ingest_scan", service)
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_inventory_write_db: lambda: Mock()})
<<<<<<< HEAD
    for body in (b"{", json.dumps(payload(uid="bad")).encode(), json.dumps(payload(capture_session_id=str(uuid4()))).encode()):
=======
    for body in (b"{", json.dumps(payload(uid="bad")).encode()):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
        assert request(app, [body], path="/device-scans", headers=credential_headers())[0] == 422
    service.assert_not_called()


def test_device_submission_does_not_use_oauth_and_logs_no_secrets(case, monkeypatch, caplog):
    from backend.app.auth import college
    monkeypatch.setattr(college, "introspect", Mock(side_effect=AssertionError("No identity provider for device scans")))
    monkeypatch.setattr(routes, "ingest_scan", Mock(return_value={"status": 200, "data": case.receipt}))
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_inventory_write_db: lambda: Mock()})
    caplog.set_level("INFO", logger="uvicorn.error")
    assert request(app, [case.data.model_dump_json().encode()], path="/device-scans", headers=credential_headers())[0] == 200
    assert "route=/device-scans" in caplog.text and "status=200" in caplog.text
    assert KEY not in caplog.text and case.credential.digest not in caplog.text and case.data.uid not in caplog.text
<<<<<<< HEAD


def test_scanner_credential_cannot_use_staff_endpoints(monkeypatch):
=======
    caplog.clear()
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_current_user: lambda: case.actor})
    monkeypatch.setattr(routes, "read_scans", Mock(return_value={"status": 200,
        "data": {"items": [], "after_sequence": 0, "limit": 25, "has_more": False}}))
    assert request(app, [b"{}"], path=f"/scan-sessions/{case.data.capture_session_id}/events", headers=[
        (b"authorization", b"Bearer private-faculty-credential"), (b"x-scan-session-token", CAPTURE_KEY.encode())])[0] == 200
    assert CAPTURE_KEY not in caplog.text and "private-faculty-credential" not in caplog.text
    assert str(case.data.capture_session_id) not in caplog.text


@pytest.mark.parametrize("result", [None, {"status": 200, "data": {}}, {"status": 404, "error": []}])
def test_unexpected_database_results_fail_closed_without_raw_diagnostics(case, result):
    case.db.scalar.side_effect = ["public", result]
    with pytest.raises(HTTPException) as error:
        scanners.ingest_scan(case.db, case.data, case.credential)
    assert error.value.status_code == 503
    case.db.rollback.assert_called_once()


def test_scanner_credential_cannot_create_borrowers_or_mutate_inventory(monkeypatch):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    monkeypatch.setenv("AUTH_MODE", "opaque_token")
    monkeypatch.setenv("AUTH_TOKEN_SHA256_MAP", json.dumps({token_digest(KEY): "FACULTY"}))
    db = Mock()
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_db: lambda: db,
                        get_inventory_write_db: lambda: db})
<<<<<<< HEAD
    for path in ("/students/resolve", "/checkouts", f"/checkouts/{uuid4()}/return", "/equipment", "/scanners"):
=======
    for path in ("/students/resolve", "/checkouts", f"/checkouts/{uuid4()}/return", "/equipment"):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
        assert request(app, [b"{}"], path=path, headers=credential_headers())[0] == 401
    assert db.mock_calls == []


<<<<<<< HEAD
def test_readiness_fails_closed_without_details(monkeypatch):
    db = Mock()
    db.execute.side_effect = RuntimeError("password=hunter2 host=db")
    monkeypatch.setattr(app, "dependency_overrides", {**app.dependency_overrides, get_db: lambda: db})
    status, body, _ = call("/health/ready", method="GET")
    assert status == 503 and "hunter2" not in json.dumps(body) and body["status"] == "unavailable"
    db.execute.side_effect = None
    db.execute.return_value.scalar.return_value = True
    status, body, _ = call("/health/ready", method="GET")
    assert status == 200 and body["status"] == "ready"


# --------------------------------------------------------------- migration
def test_forward_migration_keeps_tables_private_and_preserves_identities(monkeypatch):
=======
def test_forward_migration_does_not_grant_raw_table_access_or_inventory_writes(monkeypatch):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    c, operations = Mock(), Mock()
    c.dialect = postgresql.dialect()
    c.scalar.side_effect = [True, "public", False]
    operations.get_bind.return_value = c
    monkeypatch.setattr(migration, "op", operations)
    monkeypatch.setattr("backend.alembic.scanner_safety.verify_scanner_staging", Mock())
    migration.upgrade()
    statements = [str(call.args[0]) for call in operations.execute.call_args_list]
    assert not any(sql.startswith("GRANT SELECT ON") or sql.startswith("GRANT INSERT") or sql.startswith("GRANT UPDATE") for sql in statements)
<<<<<<< HEAD
    assert sum(sql.startswith("GRANT EXECUTE") and "TO inventory_app" in sql for sql in statements) == 5
    joined = "\n".join(statements)
    # Identities, digests and sequence high-water marks are never dropped or reset.
    for column in ("secret_sha256", "last_sequence", "enabled"):
        assert f"DROP COLUMN {column}" not in joined
    assert "DELETE FROM public.equipment_scanners" not in joined
    assert "INSERT INTO public.scanner_scan_log" in joined  # staged events are carried over
    for body in migration.routine_bodies("public").values():
        assert "INSERT INTO public.users" not in body and "UPDATE public.equipment_assets" not in body
        assert "equipment_checkouts" not in body and "quantity_loans" not in body
        assert "capture_" not in body
    assert migration.down_revision == "d7e2f9a410bc"
=======
    assert sum(sql.startswith("GRANT EXECUTE") and "TO inventory_app" in sql for sql in statements) == 2
    for body in migration.routine_bodies("public").values():
        assert "INSERT INTO public.users" not in body and "UPDATE public.equipment_assets" not in body
        assert "equipment_checkouts" not in body and "quantity_loans" not in body
    assert migration.down_revision == "b2d4e6f810ac"
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    with pytest.raises(RuntimeError, match="forward"):
        migration.downgrade()


<<<<<<< HEAD
def test_migration_requires_trusted_administrator(monkeypatch):
    c, operations = Mock(), Mock()
    c.dialect = postgresql.dialect()
    c.scalar.side_effect = [False]
    operations.get_bind.return_value = c
    monkeypatch.setattr(migration, "op", operations)
    with pytest.raises(RuntimeError, match="administrator"):
        migration.upgrade()
    operations.execute.assert_not_called()


def test_sequence_and_duplicate_rules_are_in_ingest_routine():
    body = migration.routine_bodies("public")["scanner_ingest"]
    assert "p_sequence<=s.last_sequence" in body and "scan_conflict" in body
    assert body.index("UPDATE public.equipment_scanners SET last_sequence=p_sequence") < body.index("INSERT INTO public.scanner_scan_log")
    assert "duplicate_uid" in body and "interval '3 seconds'" in body


@pytest.fixture
def catalog(monkeypatch):
    from backend.alembic import scanner_safety
    from backend.app.models.scanners import EquipmentScanner, ScannerScanLog
    tables = {model.__tablename__: model.__table__ for model in (EquipmentScanner, ScannerScanLog)}

    def column(col):
        if isinstance(col.server_default, Identity):
            return {"name": col.name, "type": col.type, "nullable": col.nullable, "default": None, "identity": {"always": True}}
        return {"name": col.name, "type": col.type, "nullable": col.nullable,
                "default": str(col.server_default.arg) if col.server_default is not None else None}
=======
@pytest.fixture
def catalog(monkeypatch):
    from backend.alembic import scanner_safety
    from backend.app.models.scanners import EquipmentScanner, ScannerScanEvent
    tables = {model.__tablename__: model.__table__ for model in (EquipmentScanner, ScannerScanEvent)}
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    c = Mock()
    c.dialect = postgresql.dialect()
    c.scalar.side_effect = lambda sql, *args: "public" if str(sql) == "SELECT current_schema()" else False
    inspector = Mock()
<<<<<<< HEAD
    inspector.get_columns.side_effect = lambda name, **kwargs: [column(col) for col in tables[name].c]
=======
    inspector.get_columns.side_effect = lambda name, **kwargs: [
        {"name": col.name, "type": col.type, "nullable": col.nullable,
         "default": str(col.server_default.arg) if col.server_default is not None else None} for col in tables[name].c]
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    inspector.get_pk_constraint.side_effect = lambda name, **kwargs: {"constrained_columns": [col.name for col in tables[name].primary_key]}
    inspector.get_check_constraints.side_effect = lambda name, **kwargs: [
        {"name": item.name} for item in tables[name].constraints if item.__class__.__name__ == "CheckConstraint"]
    inspector.get_unique_constraints.side_effect = lambda name, **kwargs: [
        {"column_names": [col.name for col in item.columns]} for item in tables[name].constraints
        if item.__class__.__name__ == "UniqueConstraint"]
    inspector.get_foreign_keys.side_effect = lambda name, **kwargs: [
        {"constrained_columns": [col.name for col in item.columns], "referred_table": item.elements[0].column.table.name,
         "referred_columns": [element.column.name for element in item.elements], "options": {}, "referred_schema": "public"}
        for item in tables[name].foreign_key_constraints]
    monkeypatch.setattr(scanner_safety, "inspect", lambda connection: inspector)
    return c, inspector, scanner_safety


def test_verifier_binds_exact_routine_bodies_and_signatures(catalog):
    c, _, safety = catalog
    safety.verify_scanner_staging(c, "public")
    calls = [call for call in c.scalar.call_args_list if len(call.args) == 2 and "body" in call.args[1]]
<<<<<<< HEAD
    assert len(calls) == 5
=======
    assert len(calls) == 2
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    for call, (name, body) in zip(calls, migration.routine_bodies("public").items()):
        values = call.args[1]
        assert values["body"] == body and values["name"] == "public." + name + migration.SIGNATURES[name]
        assert values["argument_count"] == len(values["arguments"])
        assert "has_function_privilege" in str(call.args[0]) and "is_grantable" in str(call.args[0])


@pytest.mark.parametrize("marker", ["has_any_column_privilege", "FROM pg_index", "FROM pg_proc"])
def test_verifier_rejects_unsafe_privileges_index_or_routine(catalog, marker):
    c, _, safety = catalog
    def answer(sql, *args):
        return "public" if str(sql) == "SELECT current_schema()" else marker in str(sql)
    c.scalar.side_effect = answer
    with pytest.raises(RuntimeError):
        safety.verify_scanner_staging(c, "public")


def test_verifier_rejects_missing_columns(catalog):
    c, inspector, safety = catalog
    inspector.get_columns.side_effect = lambda *args, **kwargs: []
    with pytest.raises(RuntimeError, match="columns"):
        safety.verify_scanner_staging(c, "public")
<<<<<<< HEAD


def test_verifier_rejects_scan_log_without_identity(catalog):
    c, inspector, safety = catalog
    original = inspector.get_columns.side_effect
    def strip_identity(name, **kwargs):
        return [{**col, "identity": None} for col in original(name, **kwargs)]
    inspector.get_columns.side_effect = strip_identity
    with pytest.raises(RuntimeError, match="default"):
        safety.verify_scanner_staging(c, "public")
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
