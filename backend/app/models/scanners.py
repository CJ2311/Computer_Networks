<<<<<<< HEAD
"""Scanner registry and persistent scan log (private tables).

Both tables are owned by the protected NOLOGIN owner role. The runtime role
(inventory_app) has NO direct privileges on them; the API reaches them only
through SECURITY DEFINER routines (see migration a1f3c5e7b902). These models
describe the schema for verification and documentation, not for ORM writes.
"""
from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Identity, Index, Integer, String, UniqueConstraint, func
=======
"""Ephemeral scanner staging is separate from inventory custody and audit history."""
from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, UniqueConstraint, func
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.base import Base


class EquipmentScanner(Base):
    __tablename__ = "equipment_scanners"
    id: Mapped[UUID] = mapped_column(primary_key=True)
<<<<<<< HEAD
    # SHA-256 of the device secret. The plaintext secret is never stored.
    secret_sha256: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # Highest sequence number ever consumed by this scanner (replay protection).
    last_sequence: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default="0")
    window_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    request_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    location: Mapped[str | None] = mapped_column(String(150))
    notes: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    created_by: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_by: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"))
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_scan_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_error: Mapped[str | None] = mapped_column(String(30))
    last_error_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        CheckConstraint("secret_sha256 ~ '^[0-9a-f]{64}$'", name="ck_scanner_digest"),
        CheckConstraint("last_sequence >= 0 AND request_count BETWEEN 0 AND 61", name="ck_scanner_counters"),
        CheckConstraint("char_length(btrim(name)) BETWEEN 1 AND 100", name="ck_scanner_name"),
        CheckConstraint("enabled = (revoked_at IS NULL)", name="ck_scanner_revoked"),
        CheckConstraint("last_error IS NULL OR last_error IN ('invalid_credentials','revoked','rate_limited')",
                        name="ck_scanner_error"),
    )


class ScannerScanLog(Base):
    __tablename__ = "scanner_scan_log"
    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    scanner_id: Mapped[UUID] = mapped_column(ForeignKey("equipment_scanners.id"), nullable=False)
    scan_id: Mapped[UUID] = mapped_column(nullable=False)
    sequence: Mapped[int] = mapped_column(BigInteger, nullable=False)
    uid: Mapped[str] = mapped_column(String(20), nullable=False)
    asset_id: Mapped[UUID | None] = mapped_column(ForeignKey("equipment_assets.id"))
    outcome: Mapped[str] = mapped_column(String(10), nullable=False)
    reason: Mapped[str | None] = mapped_column(String(30))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    __table_args__ = (
        UniqueConstraint("scanner_id", "scan_id", name="uq_scan_log_scan"),
        UniqueConstraint("scanner_id", "sequence", name="uq_scan_log_sequence"),
        CheckConstraint("sequence > 0", name="ck_scan_log_sequence"),
        CheckConstraint("uid ~ '^([0-9A-F]{8}|[0-9A-F]{14}|[0-9A-F]{20})$'", name="ck_scan_log_uid"),
        CheckConstraint("""(outcome='ACCEPTED' AND reason IS NULL AND asset_id IS NOT NULL) OR
            (outcome='REJECTED' AND reason IN ('unknown_uid','ambiguous_uid') AND asset_id IS NULL)""",
                        name="ck_scan_log_outcome"),
        Index("ix_scan_log_received", "received_at"),
=======
    secret_sha256: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    last_sequence: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default="0")
    window_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    request_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    capture_session_id: Mapped[UUID | None] = mapped_column(unique=True)
    capture_user_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"))
    capture_secret_sha256: Mapped[str | None] = mapped_column(String(64), unique=True)
    capture_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    capture_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        CheckConstraint("secret_sha256 ~ '^[0-9a-f]{64}$'", name="ck_scanner_digest"),
        CheckConstraint("last_sequence >= 0 AND request_count BETWEEN 0 AND 61", name="ck_scanner_counters"),
        CheckConstraint("""(capture_session_id IS NULL AND capture_user_id IS NULL AND capture_secret_sha256 IS NULL
            AND capture_started_at IS NULL AND capture_expires_at IS NULL) OR
            (capture_session_id IS NOT NULL AND capture_user_id IS NOT NULL AND capture_secret_sha256 IS NOT NULL
             AND capture_secret_sha256 ~ '^[0-9a-f]{64}$' AND capture_started_at IS NOT NULL
             AND capture_secret_sha256 <> secret_sha256
             AND capture_expires_at IS NOT NULL AND capture_expires_at > capture_started_at
             AND capture_expires_at <= capture_started_at + interval '15 minutes')""", name="ck_scanner_capture"),
    )


class ScannerScanEvent(Base):
    __tablename__ = "scanner_scan_events"
    scanner_id: Mapped[UUID] = mapped_column(ForeignKey("equipment_scanners.id"), primary_key=True)
    scan_id: Mapped[UUID] = mapped_column(primary_key=True)
    sequence: Mapped[int] = mapped_column(BigInteger, nullable=False)
    session_id: Mapped[UUID] = mapped_column(nullable=False)
    staff_user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    asset_id: Mapped[UUID] = mapped_column(ForeignKey("equipment_assets.id"), nullable=False)
    uid: Mapped[str] = mapped_column(String(20), nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    __table_args__ = (
        UniqueConstraint("scanner_id", "sequence", name="uq_scanner_event_sequence"),
        CheckConstraint("sequence > 0", name="ck_scanner_event_sequence"),
        CheckConstraint("uid ~ '^([0-9A-F]{8}|[0-9A-F]{14}|[0-9A-F]{20})$'", name="ck_scanner_event_uid"),
        CheckConstraint("expires_at = received_at + interval '120 seconds'", name="ck_scanner_event_expiry"),
        Index("ix_scanner_events_expiry", "expires_at"),
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    )
