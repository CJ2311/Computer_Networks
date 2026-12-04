"""Quantity custody, stock history and explicit equipment lending policy."""
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from backend.app.auth.dependencies import require_roles
from backend.app.database import get_db, get_inventory_write_db
from backend.app.models.user import UserRole
from backend.app.models.operations import StockLedger, EquipmentLoanPolicy, LoanDestination
from backend.app.models.equipment import Equipment
from backend.app.schemas.operations import QuantityLoanCreate, QuantityReturnCreate, QuantityLoanResponse, QuantityLoanPage, LoanPolicyInput, LedgerResponse
<<<<<<< HEAD
from backend.app.schemas.operations import LoanPolicyResponse, CheckoutDestinationResponse, StudentLookupResponse, StaffSummaryResponse
from backend.app.models.user import User
from sqlalchemy import or_
=======
from backend.app.schemas.operations import LoanPolicyResponse, CheckoutDestinationResponse, StudentLookupResponse
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from backend.app.services.quantity_loans import issue_quantity, return_quantity, list_quantity, set_policy
from backend.app.services.borrowing_history import get_borrowing_history
from fastapi import HTTPException
from backend.app.schemas.borrowers import BorrowerResolve, BorrowerResolveResponse
from backend.app.services.borrowers import resolve_borrower, lookup_borrower

router=APIRouter(tags=["Inventory operations"])
staff=require_roles(UserRole.ADMIN,UserRole.FACULTY,UserRole.LAB_ASSISTANT)
readers=require_roles(UserRole.FACULTY,UserRole.LAB_ASSISTANT)


@router.post("/students/resolve", response_model=BorrowerResolveResponse)
def resolve_student(data: BorrowerResolve, db=Depends(get_inventory_write_db), actor=Depends(readers)):
    return resolve_borrower(db, data, actor)


@router.post("/quantity-loans",response_model=QuantityLoanResponse,status_code=201)
def issue(data: QuantityLoanCreate,db=Depends(get_inventory_write_db),actor=Depends(staff)):
    return issue_quantity(db,data,actor)


@router.post("/quantity-loans/{loan_id}/return",response_model=QuantityLoanResponse)
def receive(loan_id: UUID,data: QuantityReturnCreate,db=Depends(get_inventory_write_db),actor=Depends(require_roles(UserRole.FACULTY,UserRole.LAB_ASSISTANT))):
    return return_quantity(db,loan_id,data,actor)


@router.get("/quantity-loans", response_model=QuantityLoanPage)
def history(
    student_id: UUID | None = Query(default=None),
    equipment_id: UUID | None = Query(default=None),
    status: Literal["BORROWED", "RETURNED"] | None = Query(default=None),
    overdue: bool | None = Query(default=None),
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0, lt=2**63),
    db=Depends(get_db),
    actor=Depends(readers),
):
    return list_quantity(
        db,
        actor,
        limit,
        offset,
        overdue=overdue,
        student_id=student_id,
        equipment_id=equipment_id,
        status=status,
    )


@router.get("/quantity-loans/{loan_id}",response_model=QuantityLoanResponse)
def detail(loan_id: UUID,db=Depends(get_db),actor=Depends(readers)):
    return list_quantity(db,actor,loan_id=loan_id)


@router.get("/equipment/{equipment_id}/ledger",response_model=list[LedgerResponse])
def ledger(equipment_id: UUID,db=Depends(get_db),actor=Depends(staff),limit: int=Query(25,ge=1,le=100),offset: int=Query(0,ge=0,lt=2**63)):
    return db.scalars(select(StockLedger).where(StockLedger.equipment_id==equipment_id).order_by(StockLedger.revision).limit(limit).offset(offset)).all()


@router.post("/equipment/{equipment_id}/loan-policy", response_model=LoanPolicyResponse)
def policy(equipment_id: UUID,data: LoanPolicyInput,db=Depends(get_inventory_write_db),actor=Depends(require_roles(UserRole.ADMIN,UserRole.FACULTY))):
    return set_policy(db,equipment_id,data,actor)


@router.get("/equipment/{equipment_id}/loan-policy", response_model=LoanPolicyResponse)
def get_policy(equipment_id: UUID,db=Depends(get_db),actor=Depends(readers)):
    if db.get(Equipment,equipment_id) is None:
        raise HTTPException(404,"Equipment not found")
    record=db.get(EquipmentLoanPolicy,equipment_id)
    return dict(equipment_id=equipment_id,allow_offsite=record.allow_offsite if record else False)


@router.get("/checkouts/{checkout_id}/destination", response_model=CheckoutDestinationResponse)
def destination(checkout_id: UUID,db=Depends(get_db),actor=Depends(readers)):
    get_borrowing_history(db,actor,checkout_id)  # same staff-only history authorization
    row=db.get(LoanDestination,checkout_id)
    return dict(checkout_id=checkout_id,destination=row.destination if row else None)


@router.get("/students/lookup", response_model=StudentLookupResponse)
def student_lookup(college_id: str=Query(min_length=1,max_length=50,pattern=r"^[^\x00]+$"),db=Depends(get_db),actor=Depends(staff)):
    user=lookup_borrower(db,college_id)
    return dict(id=user.id,college_id=user.college_id,full_name=user.full_name)
<<<<<<< HEAD


def _like(value: str) -> str:
    """Escape LIKE wildcards so user text is matched literally."""
    return "%" + value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


@router.get("/students", response_model=list[StudentLookupResponse])
def search_students(search: str | None = Query(default=None, max_length=100, pattern=r"^[^\x00]*$"),
                    id: list[UUID] = Query(default=[], max_length=100, description="Fetch these student IDs"),
                    limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0, lt=2**63),
                    db=Depends(get_db), actor=Depends(readers)):
    """Search students by name or registration number, or fetch names for known IDs."""
    if id:
        # Name lookup for history tables: includes inactive students so old records stay readable.
        statement = select(User).where(User.role == "STUDENT", User.id.in_(id))
    else:
        statement = select(User).where(User.role == "STUDENT", User.is_active.is_(True))
    if search and search.strip():
        pattern = _like(search.strip())
        statement = statement.where(or_(User.full_name.ilike(pattern, escape="\\"),
                                        User.college_id.ilike(pattern, escape="\\")))
    rows = db.scalars(statement.order_by(User.full_name, User.id).limit(limit).offset(offset)).all()
    return [dict(id=u.id, college_id=u.college_id, full_name=u.full_name) for u in rows]


@router.get("/staff", response_model=list[StaffSummaryResponse])
def list_staff(db=Depends(get_db), actor=Depends(readers)):
    """Active faculty and lab assistants (for maintenance assignment)."""
    rows = db.scalars(select(User).where(User.role.in_(("FACULTY", "LAB_ASSISTANT")), User.is_active.is_(True))
                      .order_by(User.full_name, User.id).limit(200)).all()
    return [dict(id=u.id, college_id=u.college_id, full_name=u.full_name, role=u.role) for u in rows]
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
