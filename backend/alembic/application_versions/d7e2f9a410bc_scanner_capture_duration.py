
"""Extend scanner capture sessions to eight hours."""

import re

from alembic import op
from sqlalchemy import text


revision = "d7e2f9a410bc"
down_revision = "f6c1a8d420be"
branch_labels = None
depends_on = None


def upgrade():
    c = op.get_bind()

    if (
        c.dialect.name != "postgresql"
        or c.scalar(text(
            "SELECT rolsuper FROM pg_roles WHERE rolname=current_user"
        )) is not True
    ):
        raise RuntimeError(
            "Scanner duration migration requires a trusted deployment administrator"
        )

    schema = c.scalar(text("SELECT current_schema()"))

    if (
        not schema
        or not re.fullmatch(r"[a-z_][a-z_0-9]*", schema)
        or schema.startswith("pg_")
    ):
        raise RuntimeError("Trusted application schema required")

    q = c.dialect.identifier_preparer.quote_schema(schema)

    op.execute(
        f"LOCK TABLE {q}.equipment_scanners IN ACCESS EXCLUSIVE MODE"
    )

    old_definition = c.execute(
        text("""
            SELECT pg_get_constraintdef(con.oid)
            FROM pg_constraint con
            JOIN pg_class tbl ON tbl.oid = con.conrelid
            JOIN pg_namespace ns ON ns.oid = tbl.relnamespace
            WHERE ns.nspname = :schema
              AND tbl.relname = 'equipment_scanners'
              AND con.conname = 'ck_scanner_capture'
              AND con.contype = 'c'
              AND con.convalidated
        """),
        {"schema": schema},
    ).scalar_one_or_none()

    if (
        old_definition is None
        or "'00:15:00'::interval" not in old_definition.lower()
    ):
        raise RuntimeError(
            "Expected original 15-minute scanner constraint was not found"
        )

    op.execute(
        f"""
        ALTER TABLE {q}.equipment_scanners
        DROP CONSTRAINT ck_scanner_capture
        """
    )

    op.execute(
        f"""
        ALTER TABLE {q}.equipment_scanners
        ADD CONSTRAINT ck_scanner_capture CHECK (
            (
                capture_session_id IS NULL
                AND capture_user_id IS NULL
                AND capture_secret_sha256 IS NULL
                AND capture_started_at IS NULL
                AND capture_expires_at IS NULL
            )
            OR
            (
                capture_session_id IS NOT NULL
                AND capture_user_id IS NOT NULL
                AND capture_secret_sha256 IS NOT NULL
                AND capture_secret_sha256 ~ '^[0-9a-f]{{64}}$'
                AND capture_started_at IS NOT NULL
                AND capture_secret_sha256 <> secret_sha256
                AND capture_expires_at IS NOT NULL
                AND capture_expires_at > capture_started_at
                AND capture_expires_at <=
                    capture_started_at + interval '480 minutes'
            )
        )
        """
    )

    new_definition = c.execute(
        text("""
            SELECT pg_get_constraintdef(con.oid)
            FROM pg_constraint con
            JOIN pg_class tbl ON tbl.oid = con.conrelid
            JOIN pg_namespace ns ON ns.oid = tbl.relnamespace
            WHERE ns.nspname = :schema
              AND tbl.relname = 'equipment_scanners'
              AND con.conname = 'ck_scanner_capture'
              AND con.contype = 'c'
              AND con.convalidated
        """),
        {"schema": schema},
    ).scalar_one_or_none()

    if (
        new_definition is None
        or "'08:00:00'::interval" not in new_definition.lower()
    ):
        raise RuntimeError(
            "The new scanner duration constraint could not be verified"
        )


def downgrade():
    raise RuntimeError(
        "Scanner duration protection requires a separately reviewed forward migration"
    )
