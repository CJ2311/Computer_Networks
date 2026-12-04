from datetime import datetime
<<<<<<< HEAD
from typing import Literal
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


<<<<<<< HEAD
# ---------------------------------------------------------------- device API
class ScanSubmit(BaseModel):
    """Body sent by the ESP32. No capture session: the device credential is enough."""
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    scan_id: UUID
=======
class ScanSubmit(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    scan_id: UUID
    capture_session_id: UUID
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    sequence: int = Field(strict=True, ge=1, le=2**63 - 1)
    uid: str = Field(pattern=r"^(?:[0-9A-Fa-f]{8}|[0-9A-Fa-f]{14}|[0-9A-Fa-f]{20})$", max_length=20)

    @field_validator("uid")
    @classmethod
    def uppercase_uid(cls, value):
        return value.upper()


<<<<<<< HEAD
class ScanReceipt(BaseModel):
=======
class ScanQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")
    after_sequence: int = Field(default=0, strict=True, ge=0, le=2**63 - 1)
    limit: int = Field(default=25, strict=True, ge=1, le=50)


class ScanEvent(BaseModel):
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    model_config = ConfigDict(extra="forbid")
    scan_id: UUID
    sequence: int
    uid: str
    asset_id: UUID
    received_at: datetime
<<<<<<< HEAD
    duplicate: bool


class HeartbeatResponse(BaseModel):
    """Proof for the ESP32 that API, database, scanner service and credential all work."""
    model_config = ConfigDict(extra="forbid")
    status: Literal["ready"] = "ready"
    scanner_id: UUID
    name: str
    last_sequence: int
    server_time: datetime


class ReadinessResponse(BaseModel):
    status: Literal["ready"]
    database: Literal["ok"]
    scanner_service: Literal["ok"]


# ------------------------------------------------------------- staff API
ScannerName = Field(min_length=1, max_length=100)


class ScannerDetails(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = ScannerName
    location: str | None = Field(default=None, max_length=150)
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("location", "notes")
    @classmethod
    def blank_to_none(cls, value):
        return value or None


class ScannerResponse(BaseModel):
    """Never contains the secret or its digest."""
    model_config = ConfigDict(extra="forbid")
    id: UUID
    name: str
    location: str | None
    notes: str | None
    enabled: bool
    created_at: datetime
    created_by: UUID | None
    revoked_at: datetime | None
    revoked_by: UUID | None
    last_seen_at: datetime | None
    last_scan_at: datetime | None
    last_sequence: int
    last_error: Literal["invalid_credentials", "revoked", "rate_limited"] | None
    last_error_at: datetime | None
    online: bool


class ScannerListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[ScannerResponse]
    server_time: datetime
    online_seconds: int


class ScannerCredentialResponse(BaseModel):
    """Returned once, when a scanner is registered or its secret is rotated."""
    scanner: ScannerResponse
    device_secret: str
    authorization_header: str
    firmware_config: str


class ScanLogItem(BaseModel):
    id: int
    scanner_id: UUID
    scanner_name: str
    scan_id: UUID
    sequence: int
    uid: str
    asset_id: UUID | None
    outcome: Literal["ACCEPTED", "REJECTED"]
    reason: Literal["unknown_uid", "ambiguous_uid"] | None
    received_at: datetime
    # Added by the API from inventory tables (not part of the private log).
    asset_code: str | None = None
    equipment_id: UUID | None = None
    equipment_name: str | None = None
    availability_status: str | None = None


class ScanLogPage(BaseModel):
    items: list[ScanLogItem]
    has_more: bool
    limit: int
=======
    expires_at: datetime


class ScanReceipt(ScanEvent):
    duplicate: bool


class ScanPage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[ScanEvent]
    after_sequence: int
    limit: int
    has_more: bool
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
