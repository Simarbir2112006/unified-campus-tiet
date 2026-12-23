from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlmodel import Session, or_, select

from app.db.session import get_session
from app.models.professor import Professor
from app.models.user import User
from app.routers.auth import get_current_user, require_admin
from app.schemas.professor import (
    LinkUserRequest,
    ProfessorCreate,
    ProfessorPage,
    ProfessorRead,
    ProfessorUpdate,
)

router = APIRouter(prefix="/professors", tags=["professors"])


@router.get("", response_model=ProfessorPage)
def list_professors(
    search: str | None = None,
    department: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    query = select(Professor)

    if department and department != "All":
        query = query.where(Professor.department == department)

    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(
                Professor.name.ilike(pattern),
                Professor.department.ilike(pattern),
                Professor.subjects.ilike(pattern),
            )
        )

    try:
        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        items = session.exec(query.order_by(Professor.name).offset(offset).limit(limit)).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve professors")

    return ProfessorPage(items=items, total=total, limit=limit, offset=offset)


@router.get("/departments", response_model=list[str])
def list_departments(
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    try:
        departments = session.exec(
            select(Professor.department).distinct().order_by(Professor.department)
        ).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve departments")

    return departments


@router.get("/me", response_model=ProfessorRead)
def get_my_professor(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    professor = session.exec(
        select(Professor).where(Professor.linked_user_id == current_user.id)
    ).first()
    if professor is None:
        raise HTTPException(status_code=403, detail="No professor record is linked to your account")
    return professor


@router.get("/{professor_id}", response_model=ProfessorRead)
def get_professor(
    professor_id: int,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    try:
        professor = session.get(Professor, professor_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve professor")

    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    return professor


@router.post("", response_model=ProfessorRead, status_code=201)
def create_professor(
    payload: ProfessorCreate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    if payload.official_email:
        existing = session.exec(
            select(Professor).where(Professor.official_email == payload.official_email)
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="A professor with this email already exists.")

    professor = Professor(**payload.model_dump())
    try:
        session.add(professor)
        session.commit()
        session.refresh(professor)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not create professor")

    return professor


@router.patch("/{professor_id}", response_model=ProfessorRead)
def update_professor(
    professor_id: int,
    payload: ProfessorUpdate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(professor, field, value)

    try:
        session.add(professor)
        session.commit()
        session.refresh(professor)
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=400, detail="That email is already used by another professor, or a required field is empty.")
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not update professor")

    return professor


@router.delete("/{professor_id}")
def delete_professor(
    professor_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")
    if professor.linked_user_id is not None:
        raise HTTPException(status_code=400, detail="Unlink this professor's account before deleting them.")

    try:
        session.delete(professor)
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(
            status_code=400, detail="This professor has availability or appointments, so they can't be deleted."
        )
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not delete professor")

    return {"message": "Professor deleted successfully", "id": professor_id}


@router.post("/reimport")
def reimport_professors(
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    from seed.import_profs import import_professors, load_curated_emails, load_dataset_rows

    try:
        rows = load_dataset_rows()
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="Professor dataset file not found on the server")

    curated_emails = load_curated_emails()
    return import_professors(session, rows, curated_emails, dry_run=False)


@router.post("/{professor_id}/link-user", response_model=ProfessorRead)
def link_professor_to_user(
    professor_id: int,
    payload: LinkUserRequest,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Admin-only: link a professor record to an existing user account and
    grant that user the faculty role. Replaces the old email-invite idea -
    keyed on user_id so a future verified-email auto-link can reuse this
    column without a rewrite."""
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    user = session.get(User, payload.user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == "guest":
        raise HTTPException(status_code=400, detail="The guest account cannot be linked to a professor.")

    if professor.linked_user_id not in (None, user.id):
        raise HTTPException(status_code=400, detail="This professor is already linked to another account. Unlink it first.")

    already_linked = session.exec(
        select(Professor).where(Professor.linked_user_id == payload.user_id)
    ).first()
    if already_linked and already_linked.id != professor_id:
        raise HTTPException(
            status_code=400, detail="That user is already linked to a different professor"
        )

    professor.linked_user_id = user.id
    if user.role != "admin":  # linking must never take away admin rights
        user.role = "faculty"
    session.add(professor)
    session.add(user)
    session.commit()
    session.refresh(professor)
    return professor


@router.delete("/{professor_id}/link-user", response_model=ProfessorRead)
def unlink_professor_from_user(
    professor_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    if professor.linked_user_id:
        user = session.get(User, professor.linked_user_id)
        if user and user.role == "faculty":
            user.role = "student"
            session.add(user)

    professor.linked_user_id = None
    session.add(professor)
    session.commit()
    session.refresh(professor)
    return professor


def get_own_professor(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Professor:
    """Restricts an endpoint to the faculty user managing their own linked
    professor record - not just 'any faculty', and not admin (admin manages
    on a professor's behalf via separate admin-only routes)."""
    professor = session.exec(
        select(Professor).where(Professor.linked_user_id == current_user.id)
    ).first()
    if professor is None:
        raise HTTPException(
            status_code=403, detail="No professor record is linked to your account"
        )
    return professor
