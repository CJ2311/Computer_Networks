<<<<<<< HEAD
"""Persistent scanner authentication against real PostgreSQL (revision a1f3c5e7b902).

Only the opt-in disposable PostgreSQL harness may execute these tests.
"""
import base64
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
import time
=======
"""Only the opt-in disposable PostgreSQL harness may execute these tests."""
import base64
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from types import SimpleNamespace
from uuid import uuid4

from alembic import command
from alembic.config import Config
from fastapi import HTTPException
import pytest
<<<<<<< HEAD
from sqlalchemy import text
=======
from sqlalchemy import func, select, text, update
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from backend.alembic.application_safety import HEAD, apply_application, verify_application
from backend.app.auth.scanners import ScannerCredential, token_digest
from backend.app.models.equipment import Equipment, EquipmentAsset
<<<<<<< HEAD
from backend.app.models.user import User
from backend.app.services import scanners as service
=======
from backend.app.models.scanners import EquipmentScanner, ScannerScanEvent
from backend.app.models.user import User
from backend.app.schemas.scanners import ScanSubmit, ScanQuery
from backend.app.services.scanners import ingest_scan, read_scans
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from infra.nfc_postgres.harness import ADMIN
from scripts import deploy_nfc_demo as baseline

KEY = base64.urlsafe_b64encode(b"device-synthetic-key-material-123"[:32]).rstrip(b"=").decode()
<<<<<<< HEAD
OTHER_KEY = base64.urlsafe_b64encode(b"o" * 32).rstrip(b"=").decode()


def seed_case(database, admin):
    """Users, equipment and assets only, so it works at any revision (also used by
    test_handover/test_student_nfc). ``owner``/``other`` are kept as aliases."""
    faculty = User(id=uuid4(), college_id="SCAN-F", full_name="Faculty", email="scan-f@college.invalid", role="FACULTY", is_active=True)
    assistant = User(id=uuid4(), college_id="SCAN-L", full_name="Assistant", email="scan-l@college.invalid", role="LAB_ASSISTANT", is_active=True)
    student = User(id=uuid4(), college_id="SCAN-S", full_name="Student", role="STUDENT", is_active=True)
    equipment = Equipment(id=uuid4(), name="RFID Equipment", category="Lab", tracking_type="INDIVIDUAL", default_location="Lab")
    asset = EquipmentAsset(id=uuid4(), equipment_id=equipment.id, asset_code="SCAN-ONE", nfc_tag_id="04a1b2c3", location="Lab")
    second = EquipmentAsset(id=uuid4(), equipment_id=equipment.id, asset_code="SCAN-TWO", nfc_tag_id="11223344", location="Lab")
    with Session(admin, expire_on_commit=False) as db:
        db.add_all([faculty, assistant, student, equipment]); db.commit()
        db.add_all([asset, second]); db.commit()
    return SimpleNamespace(h=database, admin=admin, runtime=database.engine("inventory_app"), faculty=faculty,
                           assistant=assistant, owner=faculty, other=assistant, student=student,
                           equipment=equipment, asset=asset, second=second)


def seed(database, admin):
    case = seed_case(database, admin)
    with Session(case.runtime) as db:
        registered = service.register_scanner(db, {"name": "Bench reader", "location": "Lab"}, case.faculty, uuid4(), token_digest(KEY))
    case.scanner = registered["data"]
    case.credential = ScannerCredential(case.scanner.id, token_digest(KEY))
    return case
=======
CAP = base64.urlsafe_b64encode(b"capture-synthetic-key-material-12"[:32]).rstrip(b"=").decode()
OTHER_KEY = base64.urlsafe_b64encode(b"o" * 32).rstrip(b"=").decode()
OTHER_CAP = base64.urlsafe_b64encode(b"c" * 32).rstrip(b"=").decode()


def seed_case(database, admin):
    at = datetime.now(timezone.utc)
    owner = User(id=uuid4(), college_id="SCAN-F", full_name="Faculty", email="scan-f@college.invalid", role="FACULTY", is_active=True)
    other = User(id=uuid4(), college_id="SCAN-L", full_name="Assistant", email="scan-l@college.invalid", role="LAB_ASSISTANT", is_active=True)
    equipment = Equipment(id=uuid4(), name="RFID Equipment", category="Lab", tracking_type="INDIVIDUAL", default_location="Lab")
    asset = EquipmentAsset(id=uuid4(), equipment_id=equipment.id, asset_code="SCAN-ONE", nfc_tag_id="04a1b2c3", location="Lab")
    second = EquipmentAsset(id=uuid4(), equipment_id=equipment.id, asset_code="SCAN-TWO", nfc_tag_id="11223344", location="Lab")
    scanner = EquipmentScanner(id=uuid4(), secret_sha256=token_digest(KEY), capture_session_id=uuid4(),
        capture_user_id=owner.id, capture_secret_sha256=token_digest(CAP),
        capture_started_at=at, capture_expires_at=at + timedelta(minutes=14))
    with Session(admin, expire_on_commit=False) as db:
        db.add_all([owner, other, equipment]); db.commit()
        db.add_all([asset, second, scanner]); db.commit()
    return SimpleNamespace(h=database, admin=admin, runtime=database.engine("inventory_app"), owner=owner, other=other,
                           equipment=equipment, asset=asset, second=second, scanner=scanner,
                           credential=ScannerCredential(scanner.id, token_digest(KEY)))


@pytest.fixture
def case(database):
    database.deploy()
    admin = database.engine(ADMIN)
    with admin.connect() as c:
        database.verify_engine_identity(c); c.rollback(); apply_application(c, database.settings)
    return seed_case(database, admin)


def data(case, sequence=1, uid="04A1B2C3", scan_id=None, session_id=None):
    return ScanSubmit(scan_id=scan_id or uuid4(), capture_session_id=session_id or case.scanner.capture_session_id,
                      sequence=sequence, uid=uid)


def send(case, payload, credential=None):
    with Session(case.runtime) as db:
        return ingest_scan(db, payload, credential or case.credential)


def read(case, actor=None, session_id=None, secret=CAP, after=0, limit=25):
    with Session(case.runtime) as db:
        return read_scans(db, session_id or case.scanner.capture_session_id,
                          ScanQuery(after_sequence=after, limit=limit), actor or case.owner, token_digest(secret))
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def inventory_snapshot(case):
    tables = ("users", "equipment", "equipment_assets", "equipment_stock", "equipment_checkouts", "quantity_loans",
              "stock_ledger", "metadata_audit_events", "maintenance_requests", "maintenance_events",
              "missing_equipment_incidents", "missing_equipment_events")
    with case.admin.connect() as c:
        return {name: c.execute(text(f"SELECT to_jsonb(r)::text FROM {name} r ORDER BY to_jsonb(r)::text")).scalars().all() for name in tables}


<<<<<<< HEAD
@pytest.fixture
def case(database):
    database.deploy()
    admin = database.engine(ADMIN)
    with admin.connect() as c:
        database.verify_engine_identity(c); c.rollback(); apply_application(c, database.settings)
    return seed(database, admin)


def scan(case, sequence, uid="04A1B2C3", scan_id=None, credential=None):
    with Session(case.runtime) as db:
        return service.ingest_scan(db, {"scan_id": scan_id or uuid4(), "sequence": sequence, "uid": uid}, credential or case.credential)


def beat(case, credential=None):
    with Session(case.runtime) as db:
        return service.heartbeat(db, credential or case.credential)


def rows(case, sql, **params):
    with case.admin.connect() as c:
        return c.execute(text(sql), params).mappings().all()


def test_deployment_verifies_at_head_and_keeps_tables_private(case):
    with case.admin.connect() as c:
        assert c.scalar(text("SELECT version_num FROM alembic_version")) == HEAD
        verify_application(c, case.h.settings)
        assert c.scalar(text("SELECT to_regprocedure('scanner_ingest(uuid,text,uuid,uuid,bigint,text)')")) is None
        assert c.scalar(text("SELECT to_regclass('scanner_scan_events')")) is None
    for statement in ("SELECT * FROM equipment_scanners", "SELECT * FROM scanner_scan_log",
                      "UPDATE equipment_scanners SET last_sequence=0", "DELETE FROM scanner_scan_log",
                      "SELECT nextval('scanner_scan_log_id_seq')"):
        with case.runtime.connect() as c:
            with pytest.raises(DBAPIError) as error:
                c.execute(text(statement))
            assert getattr(error.value.orig, "sqlstate", None) == "42501"


def test_heartbeat_and_scan_without_any_session(case):
    before = inventory_snapshot(case)
    assert beat(case)["data"].last_sequence == 0
    first = scan(case, 1)
    assert first["status"] == 200 and first["data"].asset_id == case.asset.id and not first["data"].duplicate
    stored = rows(case, "SELECT * FROM equipment_scanners WHERE id=:i", i=case.scanner.id)[0]
    assert stored["last_sequence"] == 1 and stored["last_scan_at"] and stored["last_seen_at"]
    assert stored["secret_sha256"] == token_digest(KEY)
    assert inventory_snapshot(case) == before  # scanning never mutates inventory or borrowers


def test_idempotency_sequences_duplicates_and_unknown_tags(case):
    scan_id = uuid4()
    assert scan(case, 5, scan_id=scan_id)["status"] == 200
    assert scan(case, 5, scan_id=scan_id)["data"].duplicate is True
    assert scan(case, 5, uid="11223344", scan_id=scan_id)["error"] == "scan_conflict"
    assert scan(case, 4, uid="11223344")["error"] == "scan_conflict"        # older sequence
    assert scan(case, 6)["error"] == "duplicate_uid"                         # same tag held on reader
    assert scan(case, 6, uid="11223344")["error"] == "scan_conflict"         # 6 was consumed above
    unknown = uuid4()
    assert scan(case, 7, uid="DEADBEEF", scan_id=unknown)["error"] == "unknown_uid"
    assert scan(case, 7, uid="DEADBEEF", scan_id=unknown)["error"] == "unknown_uid"   # retry keeps outcome
    log = rows(case, "SELECT sequence,outcome,reason FROM scanner_scan_log ORDER BY sequence")
    assert [(r["sequence"], r["outcome"], r["reason"]) for r in log] == [(5, "ACCEPTED", None), (7, "REJECTED", "unknown_uid")]


def test_concurrent_submissions_cannot_share_a_sequence(case):
    barrier = Barrier(2)
    def submit(uid):
        barrier.wait()
        return scan(case, 9, uid=uid)
    with ThreadPoolExecutor(2) as pool:
        outcomes = list(pool.map(submit, ["04A1B2C3", "11223344"]))
    assert sorted(o["status"] for o in outcomes) == [200, 409]
    assert rows(case, "SELECT count(*) AS n FROM scanner_scan_log")[0]["n"] == 1


def test_wrong_secret_revoked_and_rotated_credentials(case):
    wrong = ScannerCredential(case.scanner.id, token_digest(OTHER_KEY))
    assert beat(case, wrong)["error"] == "invalid_scanner"
    assert rows(case, "SELECT last_error FROM equipment_scanners WHERE id=:i", i=case.scanner.id)[0]["last_error"] == "invalid_credentials"
    with Session(case.runtime) as db:
        with pytest.raises(HTTPException) as error:
            service.rotate_scanner_secret(db, case.scanner.id, case.assistant, token_digest(OTHER_KEY))
        assert error.value.status_code == 403
    with Session(case.runtime) as db:
        assert service.rotate_scanner_secret(db, case.scanner.id, case.faculty, token_digest(OTHER_KEY))["status"] == 200
    assert beat(case)["error"] == "invalid_scanner" and beat(case, wrong)["status"] == 200
    with Session(case.runtime) as db:
        revoked = service.revoke_scanner(db, case.scanner.id, case.faculty)["data"]
    assert not revoked.enabled and revoked.revoked_by == case.faculty.id
    assert beat(case, wrong)["error"] == "invalid_scanner"
    assert rows(case, "SELECT last_error FROM equipment_scanners WHERE id=:i", i=case.scanner.id)[0]["last_error"] == "revoked"


def test_routines_enforce_staff_roles_even_when_called_directly(case):
    with case.runtime.connect() as c:
        for staff in (case.student.id, uuid4()):
            assert c.scalar(text("SELECT scanner_list(:s)"), {"s": staff})["error"] == "forbidden"
        assert c.scalar(text("SELECT scanner_admin(:s,'revoke',:x,'{}')"), {"s": case.assistant.id, "x": case.scanner.id})["error"] == "forbidden"
        assert c.scalar(text("SELECT scanner_admin(:s,'update',:x,CAST(:i AS jsonb))"),
                        {"s": case.assistant.id, "x": case.scanner.id, "i": '{"name":"Renamed"}'})["status"] == 200
        listed = c.scalar(text("SELECT scanner_list(:s)"), {"s": case.assistant.id})["data"]["items"]
        assert listed[0]["name"] == "Renamed" and "secret_sha256" not in listed[0]
        c.commit()


def test_rate_limit_shared_by_heartbeats_and_scans(case):
    for _ in range(60):
        assert beat(case)["status"] == 200
    assert beat(case)["error"] == "rate_limited"
    assert scan(case, 1)["error"] == "rate_limited"
    assert rows(case, "SELECT last_sequence FROM equipment_scanners WHERE id=:i", i=case.scanner.id)[0]["last_sequence"] == 0


def test_scan_feed_paging_and_filters(case):
    for sequence, uid in ((1, "04A1B2C3"), (2, "11223344"), (3, "DEADBEEF")):
        scan(case, sequence, uid=uid)
    with Session(case.runtime) as db:
        page = service.read_scans(db, case.assistant, limit=2)["data"]
    assert [i.sequence for i in page.items] == [3, 2] and page.has_more
    with Session(case.runtime) as db:
        older = service.read_scans(db, case.assistant, before=page.items[-1].id, limit=10)["data"]
    assert [i.sequence for i in older.items] == [1]
    with Session(case.runtime) as db:
        newer = service.read_scans(db, case.assistant, after=page.items[0].id)["data"]
    assert newer.items == []
    with Session(case.runtime) as db:
        assert service.read_scans(db, case.assistant, scanner_id=uuid4())["data"].items == []


def test_tampered_privileges_fail_verification(case):
    with case.admin.begin() as c:
        c.execute(text("GRANT SELECT ON equipment_scanners TO inventory_app"))
        with pytest.raises(RuntimeError):
            verify_application(c, case.h.settings)
        c.rollback()


def test_upgrade_from_capture_session_revision_preserves_identities(database):
=======
def test_registered_scanner_resolves_case_and_preserves_all_inventory(case):
    before = inventory_snapshot(case)
    result = send(case, data(case, uid="04a1b2c3"))
    assert result["status"] == 200 and result["data"].asset_id == case.asset.id
    assert result["data"].uid == "04A1B2C3" and not result["data"].duplicate
    assert result["data"].expires_at - result["data"].received_at == timedelta(seconds=120)
    assert inventory_snapshot(case) == before
    page = read(case)
    assert page["status"] == 200 and page["data"].items[0].asset_id == case.asset.id
    with case.admin.connect() as c:
        verify_application(c, case.h.settings)


@pytest.mark.parametrize("problem", ["unknown", "wrong_secret", "disabled"])
def test_invalid_device_credentials_never_stage_events(case, problem):
    credential = ScannerCredential(uuid4() if problem == "unknown" else case.scanner.id,
                                   token_digest(OTHER_KEY) if problem == "wrong_secret" else token_digest(KEY))
    if problem == "disabled":
        with case.admin.begin() as c:
            c.execute(update(EquipmentScanner).where(EquipmentScanner.id == case.scanner.id).values(enabled=False))
    assert send(case, data(case), credential)["status"] == 401
    with Session(case.admin) as db:
        assert db.scalar(select(func.count()).select_from(ScannerScanEvent)) == 0


def test_unknown_and_case_ambiguous_tags_never_mutate_inventory(case):
    before = inventory_snapshot(case)
    assert send(case, data(case, uid="CAFEBABE"))["status"] == 404
    assert inventory_snapshot(case) == before
    with Session(case.admin) as db:
        db.add(EquipmentAsset(id=uuid4(), equipment_id=case.equipment.id, asset_code="AMBIGUOUS",
                              nfc_tag_id="04A1B2C3", location="Lab")); db.commit()
    before = inventory_snapshot(case)
    assert send(case, data(case, sequence=2))["status"] == 409
    assert inventory_snapshot(case) == before
    assert read(case)["data"].items == []


def test_exact_retries_deduplicate_and_changed_or_stale_payloads_fail(case):
    original = data(case)
    first = send(case, original)
    retry = send(case, original)
    assert first["status"] == retry["status"] == 200
    assert not first["data"].duplicate and retry["data"].duplicate
    assert first["data"].received_at == retry["data"].received_at
    assert first["data"].expires_at == retry["data"].expires_at
    assert send(case, data(case, sequence=2, uid="11223344", scan_id=original.scan_id))["status"] == 409
    assert send(case, data(case, sequence=1, uid="11223344"))["status"] == 409
    assert send(case, data(case, sequence=2))["error"] == "duplicate_uid"
    assert len(read(case)["data"].items) == 1


def test_concurrent_exact_retries_create_one_event(case):
    barrier = Barrier(4)
    payload = data(case)
    def submit():
        barrier.wait(timeout=10)
        return send(case, payload)
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = [pool.submit(submit) for _ in range(4)]
        receipts = [future.result(timeout=30) for future in results]
    assert all(result["status"] == 200 for result in receipts)
    assert sum(not result["data"].duplicate for result in receipts) == 1
    assert len(read(case)["data"].items) == 1


def test_unknown_tags_still_consume_database_rate_and_sequence_budget(case):
    for sequence in range(1, 61):
        assert send(case, data(case, sequence=sequence, uid="CAFEBABE"))["status"] == 404
    assert send(case, data(case, sequence=61, uid="CAFEBABE"))["status"] == 429
    with Session(case.admin) as db:
        scanner = db.get(EquipmentScanner, case.scanner.id)
        assert scanner.request_count == 61 and scanner.last_sequence == 60
        assert db.scalar(select(func.count()).select_from(ScannerScanEvent)) == 0
    with case.admin.begin() as c:
        c.execute(update(EquipmentScanner).where(EquipmentScanner.id == case.scanner.id).values(
            window_started_at=datetime.now(timezone.utc) - timedelta(seconds=61)))
    assert send(case, data(case, sequence=61))["status"] == 200


def test_capture_proof_owner_and_expiry_are_required(case):
    send(case, data(case))
    assert read(case, actor=case.other)["status"] == 404
    assert read(case, secret=OTHER_CAP)["status"] == 404
    assert read(case, session_id=uuid4())["status"] == 404
    with case.admin.begin() as c:
        at = datetime.now(timezone.utc) - timedelta(minutes=2)
        c.execute(update(EquipmentScanner).where(EquipmentScanner.id == case.scanner.id).values(
            capture_started_at=at, capture_expires_at=at + timedelta(minutes=1)))
    assert read(case)["status"] == 404
    assert send(case, data(case, sequence=2, uid="11223344"))["status"] == 409


def test_rebinding_same_user_does_not_reveal_old_browser_session_or_delayed_scans(case):
    old_payload = data(case)
    assert send(case, old_payload)["status"] == 200
    new_session = uuid4()
    with case.admin.begin() as c:
        at = datetime.now(timezone.utc)
        c.execute(update(EquipmentScanner).where(EquipmentScanner.id == case.scanner.id).values(
            capture_session_id=new_session, capture_secret_sha256=token_digest(OTHER_CAP),
            capture_started_at=at, capture_expires_at=at + timedelta(minutes=14)))
    assert read(case)["status"] == 404
    assert read(case, session_id=new_session, secret=CAP)["status"] == 404
    assert send(case, old_payload)["status"] == 409
    assert send(case, data(case, sequence=2, uid="11223344"))["status"] == 409  # Delayed old-context scan.
    fresh = data(case, sequence=3, uid="11223344", session_id=new_session)
    assert send(case, fresh)["status"] == 200
    page = read(case, session_id=new_session, secret=OTHER_CAP)["data"]
    assert [row.scan_id for row in page.items] == [fresh.scan_id]


@pytest.mark.parametrize("role", ["STUDENT", "ADMIN"])
def test_nonstaff_cannot_read_with_valid_capture_secret(case, role):
    with case.admin.begin() as c:
        c.execute(update(User).where(User.id == case.owner.id).values(role=role))
    with pytest.raises(HTTPException) as error:
        read(case)
    assert error.value.status_code == 403
    with case.runtime.begin() as c:
        result = c.scalar(text("SELECT scanner_read_events(:staff,:session,:digest,0,25)"),
            {"staff": case.owner.id, "session": case.scanner.capture_session_id, "digest": token_digest(CAP)})
        assert result["status"] == 404


def test_expired_events_are_invisible_and_cannot_be_replayed(case):
    payload = data(case)
    assert send(case, payload)["status"] == 200
    old = datetime.now(timezone.utc) - timedelta(seconds=121)
    with case.admin.begin() as c:
        c.execute(update(ScannerScanEvent).values(received_at=old, expires_at=old + timedelta(seconds=120)))
    assert read(case)["data"].items == []
    assert send(case, payload)["status"] == 409
    with Session(case.admin) as db:
        assert db.scalar(select(func.count()).select_from(ScannerScanEvent)) == 0


def test_event_count_and_page_size_are_bounded(case):
    at = datetime.now(timezone.utc)
    with Session(case.admin) as db:
        db.add_all([ScannerScanEvent(scanner_id=case.scanner.id, scan_id=uuid4(), sequence=index,
            session_id=case.scanner.capture_session_id, staff_user_id=case.owner.id, asset_id=case.asset.id,
            uid="04A1B2C3", received_at=at, expires_at=at + timedelta(seconds=120)) for index in range(1, 106)])
        db.execute(update(EquipmentScanner).where(EquipmentScanner.id == case.scanner.id).values(last_sequence=105))
        db.commit()
    assert send(case, data(case, sequence=106, uid="11223344"))["status"] == 200
    with Session(case.admin) as db:
        assert db.scalar(select(func.count()).select_from(ScannerScanEvent)) == 100
    page = read(case, limit=50)["data"]
    assert len(page.items) == 50 and page.has_more
    next_page = read(case, after=page.items[-1].sequence, limit=50)["data"]
    assert len(next_page.items) == 50 and not next_page.has_more
    assert not {row.scan_id for row in page.items} & {row.scan_id for row in next_page.items}


@pytest.mark.parametrize("statement", [
    "SELECT * FROM equipment_scanners", "SELECT secret_sha256 FROM equipment_scanners", "SELECT * FROM scanner_scan_events",
    "UPDATE equipment_scanners SET last_sequence=0", "DELETE FROM scanner_scan_events", "TRUNCATE scanner_scan_events",
    "SET ROLE inventory_metadata_audit_owner",
])
def test_runtime_cannot_bypass_staging_routines(case, statement):
    with pytest.raises(DBAPIError):
        with case.runtime.begin() as c:
            c.exec_driver_sql(statement)


@pytest.mark.parametrize("tamper", [
    "GRANT SELECT ON equipment_scanners TO inventory_app",
    "GRANT INSERT ON scanner_scan_events TO inventory_app",
    "ALTER TABLE scanner_scan_events DROP CONSTRAINT ck_scanner_event_expiry",
    "DROP INDEX ix_scanner_events_expiry",
    "ALTER FUNCTION scanner_ingest(uuid,text,uuid,uuid,bigint,text) SECURITY INVOKER",
    "ALTER FUNCTION scanner_read_events(uuid,uuid,text,bigint,integer) SET search_path=public",
    "GRANT EXECUTE ON FUNCTION scanner_ingest(uuid,text,uuid,uuid,bigint,text) TO PUBLIC",
])
def test_deployment_detects_altered_scanner_boundary(case, tamper):
    with case.admin.begin() as c:
        c.exec_driver_sql(tamper)
    with case.admin.connect() as c:
        with pytest.raises(RuntimeError):
            verify_application(c, case.h.settings)


def test_populated_step_12b_upgrade_preserves_source_data(database):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    database.deploy()
    admin = database.engine(ADMIN)
    with admin.connect() as c:
        database.verify_engine_identity(c); c.rollback()
<<<<<<< HEAD
        with c.begin():
            baseline.checkpoint(c, database.settings)
            config = Config(str(baseline.ROOT / "alembic_nfc_application.ini"))
            config.attributes.update(connection=c, nfc_demo_identity=baseline.identity(database.settings, ADMIN))
            command.upgrade(config, "d7e2f9a410bc")
    active, revoked, staff = uuid4(), uuid4(), uuid4()
    with admin.begin() as c:
        c.execute(text("INSERT INTO users(id,college_id,full_name,email,role) VALUES(:i,'UP-F','F','up@college.invalid','FACULTY')"), {"i": staff})
        c.execute(text("""INSERT INTO equipment_scanners(id,secret_sha256,last_sequence,capture_session_id,capture_user_id,
            capture_secret_sha256,capture_started_at,capture_expires_at) VALUES(:i,:d,41,:s,:u,:c,now(),now()+interval '1 hour')"""),
            {"i": active, "d": token_digest(KEY), "s": uuid4(), "u": staff, "c": token_digest(OTHER_KEY)})
        c.execute(text("INSERT INTO equipment_scanners(id,secret_sha256,enabled,last_sequence) VALUES(:i,:d,false,3)"),
                  {"i": revoked, "d": token_digest(base64.urlsafe_b64encode(b"r" * 32).rstrip(b"=").decode())})
    with admin.connect() as c:
        apply_application(c, database.settings)
    after = {r["id"]: r for r in rows(SimpleNamespace(admin=admin), "SELECT * FROM equipment_scanners")}
    assert after[active]["secret_sha256"] == token_digest(KEY) and after[active]["last_sequence"] == 41 and after[active]["enabled"]
    assert not after[revoked]["enabled"] and after[revoked]["revoked_at"] is not None
    runtime = database.engine("inventory_app")
    with Session(runtime) as db:
        assert service.heartbeat(db, ScannerCredential(active, token_digest(KEY)))["data"].last_sequence == 41
=======
        config = Config("alembic_nfc_application.ini")
        config.attributes.update(connection=c, nfc_demo_identity=baseline.identity(database.settings, ADMIN))
        command.upgrade(config, "b2d4e6f810ac"); c.commit()
    at = datetime.now(timezone.utc)
    borrower_id = uuid4()
    with admin.begin() as c:
        c.execute(text("""INSERT INTO users(id,college_id,full_name,email,role,is_active)
            VALUES(:id,'PRE-SCAN-BORROWER','Existing Borrower',NULL,'STUDENT',true)"""), {"id": borrower_id})
    # Seed normal checkout/custody through the existing services at the predecessor.
    from backend.app.services.checkout import create_checkout, record_return
    from backend.app.schemas.checkout import ReturnCreate
    owner = User(id=uuid4(), college_id="PRE-SCAN-F", full_name="Faculty", email="pre-scan@college.invalid", role="FACULTY", is_active=True)
    equipment = Equipment(id=uuid4(), name="Existing Item", category="Lab", tracking_type="INDIVIDUAL", default_location="Lab")
    asset = EquipmentAsset(id=uuid4(), equipment_id=equipment.id, asset_code="PRE-SCAN-ASSET", location="Lab")
    with Session(admin, expire_on_commit=False) as db:
        db.add_all([owner, equipment]); db.commit(); db.add(asset); db.commit()
    runtime = database.engine("inventory_app")
    with Session(runtime) as db:
        checkout = create_checkout(db, asset.id, borrower_id, owner, at + timedelta(days=1))
    snapshot_case = SimpleNamespace(admin=admin)
    before = inventory_snapshot(snapshot_case)
    with admin.connect() as c:
        apply_application(c, database.settings)
    assert inventory_snapshot(snapshot_case) == before
    with admin.connect() as c:
        verify_application(c, database.settings)
        assert c.scalar(text("SELECT version_num FROM alembic_version")) == HEAD
    with pytest.raises(DBAPIError):
        with runtime.begin() as c:
            c.execute(text("UPDATE equipment_checkouts SET student_id=:id WHERE id=:checkout"), {"id": owner.id, "checkout": checkout.id})
    with Session(runtime) as db:
        assert record_return(db, checkout.id, owner, ReturnCreate(condition_status="WORKING")).status == "RETURNED"
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
