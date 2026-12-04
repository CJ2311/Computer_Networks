<<<<<<< HEAD
"""ESP32 scanner endpoints and dashboard scanner management.

Device endpoints (Authorization: Scanner <uuid>.<secret>):
    POST /device-heartbeat   readiness + credential check, no body
    POST /device-scans       submit one NFC scan

Staff endpoints (normal staff authentication):
    GET   /scanners                     list scanners with status
    POST  /scanners                     register; returns the secret ONCE
    PATCH /scanners/{id}                edit name / location / notes
    POST  /scanners/{id}/revoke         faculty only
    POST  /scanners/{id}/rotate-secret  faculty only; returns the new secret ONCE
    GET   /scans                        live scan feed and scan history
"""
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select

from backend.app.auth.dependencies import require_roles
from backend.app.auth.scanners import require_scanner
from backend.app.database import get_db, get_inventory_write_db
from backend.app.models.equipment import Equipment, EquipmentAsset
from backend.app.models.user import UserRole
from backend.app.schemas.scanners import (
    HeartbeatResponse, ScanLogPage, ScanReceipt, ScanSubmit, ScannerCredentialResponse, ScannerDetails,
    ScannerListResponse, ScannerResponse,
)
from backend.app.services.scanners import (
    ERRORS, credential_bundle, heartbeat, ingest_scan, list_scanners, new_device_secret, read_scans,
    register_scanner, revoke_scanner, rotate_scanner_secret, update_scanner,
)

router = APIRouter(tags=["Equipment scanners"])
staff = require_roles(UserRole.FACULTY, UserRole.LAB_ASSISTANT)
faculty = require_roles(UserRole.FACULTY)
NO_STORE = {"Cache-Control": "no-store", "Pragma": "no-cache"}
=======
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from backend.app.auth.dependencies import require_roles
from backend.app.auth.scanners import require_scanner, require_capture_secret
from backend.app.database import get_inventory_write_db
from backend.app.models.user import UserRole
from backend.app.schemas.scanners import ScanSubmit, ScanQuery, ScanReceipt, ScanPage
from backend.app.services.scanners import ingest_scan, read_scans, ERRORS

router = APIRouter(tags=["Equipment scanners"])
staff = require_roles(UserRole.FACULTY, UserRole.LAB_ASSISTANT)
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10


def _response(outcome):
    if outcome["status"] != 200:
<<<<<<< HEAD
        status_code, detail = ERRORS[outcome["error"]]
        raise HTTPException(status_code, detail, headers={"Retry-After": "60"} if status_code == 429 else None)
    return outcome["data"]


# ------------------------------------------------------------------ device
@router.post("/device-heartbeat", response_model=HeartbeatResponse)
def device_heartbeat(credential=Depends(require_scanner), db=Depends(get_inventory_write_db)):
    """Called by the ESP32 every few seconds. Success means scanning may be enabled."""
    return _response(heartbeat(db, credential))


=======
        status, detail = ERRORS[outcome["error"]]
        raise HTTPException(status, detail, headers={"Retry-After": "60"} if status == 429 else None)
    return outcome["data"]


>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
@router.post("/device-scans", response_model=ScanReceipt)
def submit_scan(data: ScanSubmit, credential=Depends(require_scanner), db=Depends(get_inventory_write_db)):
    return _response(ingest_scan(db, data, credential))


<<<<<<< HEAD
# ------------------------------------------------------------------- staff
@router.get("/scanners", response_model=ScannerListResponse)
def scanners(actor=Depends(staff), db=Depends(get_inventory_write_db)):
    return _response(list_scanners(db, actor))


@router.post("/scanners", response_model=ScannerCredentialResponse, status_code=status.HTTP_201_CREATED)
def create_scanner(data: ScannerDetails, response: Response, actor=Depends(staff),
                   db=Depends(get_inventory_write_db)):
    secret, digest = new_device_secret()
    scanner = _response(register_scanner(db, data, actor, uuid4(), digest))
    response.headers.update(NO_STORE)
    return credential_bundle(scanner, secret)


@router.patch("/scanners/{scanner_id}", response_model=ScannerResponse)
def edit_scanner(scanner_id: UUID, data: ScannerDetails, actor=Depends(staff), db=Depends(get_inventory_write_db)):
    return _response(update_scanner(db, scanner_id, data, actor))


@router.post("/scanners/{scanner_id}/revoke", response_model=ScannerResponse)
def revoke(scanner_id: UUID, actor=Depends(faculty), db=Depends(get_inventory_write_db)):
    return _response(revoke_scanner(db, scanner_id, actor))


@router.post("/scanners/{scanner_id}/rotate-secret", response_model=ScannerCredentialResponse)
def rotate_secret(scanner_id: UUID, response: Response, actor=Depends(faculty), db=Depends(get_inventory_write_db)):
    secret, digest = new_device_secret()
    scanner = _response(rotate_scanner_secret(db, scanner_id, actor, digest))
    response.headers.update(NO_STORE)
    return credential_bundle(scanner, secret)


@router.get("/scans", response_model=ScanLogPage)
def scans(
    scanner_id: UUID | None = Query(default=None),
    after: int | None = Query(default=None, ge=0, lt=2**63, description="Only scans newer than this log id"),
    before: int | None = Query(default=None, ge=1, lt=2**63, description="Only scans older than this log id"),
    limit: int = Query(default=25, ge=1, le=100),
    actor=Depends(staff),
    db=Depends(get_inventory_write_db),
    read_db=Depends(get_db),
):
    page = _response(read_scans(db, actor, scanner_id, after, before, limit))
    # Add asset/equipment names from the normal inventory tables.
    asset_ids = {item.asset_id for item in page.items if item.asset_id}
    if asset_ids:
        rows = read_db.execute(select(EquipmentAsset.id, EquipmentAsset.asset_code, EquipmentAsset.availability_status,
                                      Equipment.id, Equipment.name)
                               .join(Equipment, Equipment.id == EquipmentAsset.equipment_id)
                               .where(EquipmentAsset.id.in_(asset_ids))).all()
        found = {row[0]: row for row in rows}
        for item in page.items:
            row = found.get(item.asset_id)
            if row:
                item.asset_code, item.availability_status, item.equipment_id, item.equipment_name = row[1], row[2], row[3], row[4]
    return page
=======
@router.post("/scan-sessions/{session_id}/events", response_model=ScanPage)
def query_scans(session_id: UUID, data: ScanQuery, actor=Depends(staff),
                digest=Depends(require_capture_secret), db=Depends(get_inventory_write_db)):
    return _response(read_scans(db, session_id, data, actor, digest))
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
