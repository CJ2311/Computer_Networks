
"""Interactive administrator-only provisioning of staff accounts."""

import argparse
import re
import sys
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from backend.alembic.application_safety import verify_application
from scripts import deploy_nfc_demo as baseline


class ProvisioningError(RuntimeError):
    pass


STAFF_ROLES = ("ADMIN", "FACULTY", "LAB_ASSISTANT")


def validate_input(college_id, full_name, email, role):
    college_id = college_id.strip()
    full_name = full_name.strip()
    email = email.strip()

    if not college_id or len(college_id) > 50:
        raise ProvisioningError("College ID must contain 1–50 characters.")

    if not full_name or len(full_name) > 150:
        raise ProvisioningError("Name must contain 1–150 characters.")

    if not email or len(email) > 255 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        raise ProvisioningError("Enter a valid staff email address.")

    if role not in STAFF_ROLES:
        raise ProvisioningError("Invalid staff role.")

    return college_id, full_name, email


def create_staff_user(settings, college_id, full_name, email, role):
    settings.validate()
    college_id, full_name, email = validate_input(
        college_id, full_name, email, role
    )

    confirmation = f"CREATE STAFF {college_id} {role}"
    if input(f"Type '{confirmation}' to confirm: ") != confirmation:
        raise ProvisioningError("Provisioning not confirmed.")

    password = baseline.secure_password(
        "Database administrator password (hidden): "
    )
    if not password:
        raise ProvisioningError("An administrator password is required.")

    engine = None

    try:
        engine = baseline.make_engine(
            settings, settings.administrator, password
        )
        password = None

        user_id = uuid4()
        table = f'"{settings.schema}".users'

        with engine.connect() as connection:
            with connection.begin():
                baseline.check_connection(
                    connection, settings, settings.administrator
                )
                baseline.acquire_stage_lock(connection)
                verify_application(connection, settings)

                existing = connection.execute(
                    text(f"""
                        SELECT EXISTS (
                            SELECT 1 FROM {table}
                            WHERE upper(btrim(college_id)) =
                                  upper(btrim(:college_id))
                               OR email = :email
                        )
                    """),
                    {"college_id": college_id, "email": email},
                ).scalar_one()

                if existing:
                    raise ProvisioningError(
                        "A user with this college ID or email already exists."
                    )

                connection.execute(
                    text(f"""
                        INSERT INTO {table}
                            (id, college_id, full_name, email, role, is_active)
                        VALUES
                            (:id, :college_id, :full_name, :email, :role, TRUE)
                    """),
                    {
                        "id": user_id,
                        "college_id": college_id,
                        "full_name": full_name,
                        "email": email,
                        "role": role,
                    },
                )

                verify_application(connection, settings)
                baseline.check_connection(
                    connection, settings, settings.administrator
                )

        return user_id

    except ProvisioningError:
        raise
    except IntegrityError:
        raise ProvisioningError(
            "A database uniqueness or integrity rule rejected this account. "
            "Check whether the account already exists before retrying."
        ) from None
    except Exception:
        raise ProvisioningError(
            "Provisioning stopped. Check the database state before retrying."
        ) from None
    finally:
        if engine is not None:
            engine.dispose()


def main():
    parser = argparse.ArgumentParser(
        description="Create an administrator, faculty, or lab assistant."
    )
    parser.add_argument("--database", required=True,
                        choices=[baseline.DATABASE])
    parser.add_argument("--server-address", required=True)
    parser.add_argument("--port", required=True, type=int)
    parser.add_argument("--administrator", required=True)
    parser.add_argument("--schema", default="public")
    parser.add_argument("--college-id", required=True)
    parser.add_argument("--full-name", required=True)
    parser.add_argument("--email", required=True)
    parser.add_argument("--role", required=True, choices=STAFF_ROLES)

    args = parser.parse_args()

    try:
        if not all(stream.isatty() for stream in
                   (sys.stdin, sys.stdout, sys.stderr)):
            raise ProvisioningError("An interactive terminal is required.")

        settings = baseline.Settings(
            args.database,
            args.server_address,
            args.port,
            args.administrator,
            args.schema,
        )

        user_id = create_staff_user(
            settings,
            args.college_id,
            args.full_name,
            args.email,
            args.role,
        )

        print("\nStaff account created successfully.")
        print(f"College ID: {args.college_id}")
        print(f"Role: {args.role}")
        print(f"UUID: {user_id}")

    except ProvisioningError as error:
        print(f"\nProvisioning failed: {error}", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
