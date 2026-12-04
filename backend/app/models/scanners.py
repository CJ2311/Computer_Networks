"""Scanner registry and persistent scan log (private tables).

Both tables are owned by the protected NOLOGIN owner role. The runtime role
(inventory_app) has NO direct privileges on them; the API reaches them only
through SECURITY DEFINER routines (see migration a1f3c5e7b902). These models
describe the schema for verification and documentation, not for ORM writes.
"""
from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Identity, Index, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.base import Base


class EquipmentScanner(Base):
    __tablename__ = "equipment_scanners"
    id: Mapped[UUID] = mapped_column(primary_key=True)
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
    )
